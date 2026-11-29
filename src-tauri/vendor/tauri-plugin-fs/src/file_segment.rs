// Copyright 2019-2023 Tauri Programme within The Commons Conservancy
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

//! One asset's byte range inside a shared file descriptor.
//!
//! An uncompressed APK asset arrives as a descriptor for the whole APK plus
//! the asset's `[offset, offset + size)` range. Reading from position 0 would
//! return the APK itself, so every Android asset read goes through
//! [`FileSegment`]: the range is validated, the cursor seeks to `offset`, and
//! exactly `size` bytes are taken. Anything else fails closed.
//!
//! This module is platform-independent on purpose: the range validation and
//! bounded reads are pure `std` logic, host-testable without a device. Only
//! the descriptor acquisition lives in the Android backend.

use std::fs::File;
use std::io::{self, Read, Seek, SeekFrom};

/// Explicit source of an Android APK asset's bytes, reported by the Kotlin
/// side. Never inferred from the offset: an offset of 0 does not prove the
/// bytes came from the cache.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AssetSource {
    /// Uncompressed entry read straight from the APK at its stored range.
    ApkDirect,
    /// Compressed entry materialized through the app-private cache.
    ApkCache,
}

impl AssetSource {
    /// Parse the Kotlin `source` discriminator. Anything else fails closed.
    pub fn parse(source: &str) -> io::Result<Self> {
        match source {
            "apk-asset" => Ok(Self::ApkDirect),
            "apk-asset-cache" => Ok(Self::ApkCache),
            _ => Err(io::Error::new(
                io::ErrorKind::InvalidData,
                format!("unknown APK asset source: {source}"),
            )),
        }
    }

    /// Canonical discriminator string, for diagnostics.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::ApkDirect => "apk-asset",
            Self::ApkCache => "apk-asset-cache",
        }
    }
}

/// Split a descriptor response into whole-file vs asset-range reads.
///
/// `is_asset` must be true exactly when the URI was requested from the APK
/// asset branch (the `asset://localhost/` prefix the Kotlin side matches on).
/// Asset responses without a complete range are rejected: falling back to a
/// bare fd would read the whole APK. Non-asset responses keep the legacy
/// whole-file contract and any range fields are ignored.
pub fn classify_response(
    is_asset: bool,
    offset: Option<u64>,
    size: Option<u64>,
    source: Option<&str>,
) -> io::Result<Option<(u64, u64, AssetSource)>> {
    if !is_asset {
        return Ok(None);
    }
    match (offset, size, source) {
        (Some(offset), Some(size), Some(source)) => {
            Ok(Some((offset, size, AssetSource::parse(source)?)))
        }
        _ => Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "APK asset response without a complete offset/size/source range",
        )),
    }
}

/// One asset's byte range. Owns its [`File`] exactly once; dropping the
/// segment closes the descriptor.
pub struct FileSegment {
    pub file: File,
    pub offset: u64,
    pub size: u64,
    pub source: AssetSource,
}

/// Either a standalone file (read whole) or an asset range inside a shared
/// descriptor (read through [`FileSegment`], never from position 0).
pub enum FileOrSegment {
    File(File),
    Segment(FileSegment),
}

impl FileSegment {
    /// Range end without I/O. Fails on `offset + size` overflow.
    pub fn checked_end(&self) -> io::Result<u64> {
        self.offset.checked_add(self.size).ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidData,
                format!(
                    "APK asset range overflows: offset={} size={}",
                    self.offset, self.size
                ),
            )
        })
    }

    /// Verify the declared range fits inside the physical file, then seek to
    /// the range start. Must run before any read.
    pub fn seek_to_start(&mut self) -> io::Result<()> {
        let end = self.checked_end()?;
        let physical = self.file.metadata()?.len();
        if end > physical {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                format!(
                    "APK asset range [{}, {end}) exceeds the {physical}-byte file",
                    self.offset,
                ),
            ));
        }
        self.file.seek(SeekFrom::Start(self.offset))?;
        Ok(())
    }

    /// Read exactly the declared range. Fails if fewer bytes are available.
    pub fn read_exact_range(&mut self) -> io::Result<Vec<u8>> {
        self.seek_to_start()?;
        read_limited_to_end(&mut self.file, self.size)
    }

    /// String variant of [`FileSegment::read_exact_range`].
    pub fn read_exact_range_to_string(&mut self) -> io::Result<String> {
        self.seek_to_start()?;
        read_limited_to_string(&mut self.file, self.size)
    }

    /// Bounded variant: refuses `size > max_bytes` before allocating, then
    /// reads exactly the declared range.
    pub fn read_bounded(&mut self, max_bytes: u64) -> io::Result<Vec<u8>> {
        if self.size > max_bytes {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                format!(
                    "APK asset declares {} bytes, over the {max_bytes}-byte limit",
                    self.size,
                ),
            ));
        }
        self.read_exact_range()
    }
}

/// Take exactly `size` bytes, failing when the stream ends early. Generic so
/// the truncation check is testable without racing a real file.
fn read_limited_to_end<R: Read>(reader: R, size: u64) -> io::Result<Vec<u8>> {
    let mut take = reader.take(size);
    let mut buf = Vec::new();
    take.read_to_end(&mut buf)?;
    if take.limit() != 0 {
        return Err(io::Error::new(
            io::ErrorKind::UnexpectedEof,
            format!(
                "APK asset truncated: declared {size} bytes, read {}",
                buf.len(),
            ),
        ));
    }
    Ok(buf)
}

/// String variant of [`read_limited_to_end`].
fn read_limited_to_string<R: Read>(reader: R, size: u64) -> io::Result<String> {
    let mut take = reader.take(size);
    let mut text = String::new();
    take.read_to_string(&mut text)?;
    if take.limit() != 0 {
        return Err(io::Error::new(
            io::ErrorKind::UnexpectedEof,
            format!(
                "APK asset truncated: declared {size} bytes, read {}",
                text.len(),
            ),
        ));
    }
    Ok(text)
}

/// Bounded whole-file read for descriptors that cover exactly one file:
/// pre-checks the metadata length when available, then reads through
/// `take(max_bytes + 1)` so an oversized stream is rejected without
/// buffering it all.
pub fn read_file_bounded(file: &mut File, max_bytes: u64) -> io::Result<Vec<u8>> {
    if let Ok(physical) = file.metadata().map(|metadata| metadata.len()) {
        if physical > max_bytes {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                format!("file declares {physical} bytes, over the {max_bytes}-byte limit"),
            ));
        }
    }
    let mut take = (&mut *file).take(max_bytes.saturating_add(1));
    let mut buf = Vec::new();
    take.read_to_end(&mut buf)?;
    if buf.len() as u64 > max_bytes {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            format!(
                "file holds more than the {max_bytes}-byte limit (read {})",
                buf.len(),
            ),
        ));
    }
    Ok(buf)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use std::path::PathBuf;

    struct TempFile {
        path: PathBuf,
    }

    impl TempFile {
        fn write(tag: &str, bytes: &[u8]) -> Self {
            let mut path = std::env::temp_dir();
            path.push(format!("yu-fs-segment-{}-{tag}.bin", std::process::id()));
            let mut file = File::create(&path).unwrap();
            file.write_all(bytes).unwrap();
            Self { path }
        }

        fn open(&self) -> File {
            File::open(&self.path).unwrap()
        }
    }

    impl Drop for TempFile {
        fn drop(&mut self) {
            let _ = std::fs::remove_file(&self.path);
        }
    }

    fn segment(file: File, offset: u64, size: u64) -> FileSegment {
        FileSegment {
            file,
            offset,
            size,
            source: AssetSource::ApkDirect,
        }
    }

    #[test]
    fn segment_at_offset_zero_reads_from_the_start() {
        let fixture = TempFile::write("offset-zero", b"0123456789");
        let bytes = segment(fixture.open(), 0, 10).read_exact_range().unwrap();
        assert_eq!(bytes, b"0123456789");
    }

    #[test]
    fn segment_at_positive_offset_extracts_only_the_payload() {
        // Mock APK: garbage prefix + payload + garbage suffix.
        let mut mock = vec![0xAA; 64];
        mock.extend_from_slice(b"PAYLOAD");
        mock.extend_from_slice(&vec![0xBB; 64]);
        let fixture = TempFile::write("positive-offset", &mock);
        let bytes = segment(fixture.open(), 64, 7).read_exact_range().unwrap();
        assert_eq!(bytes, b"PAYLOAD");
    }

    #[test]
    fn json_and_png_payloads_are_byte_exact() {
        let json = br#"{"packs":[{"key":"arc@1.0.0"}]}"#;
        let fixture = TempFile::write("json", json);
        let bytes = segment(fixture.open(), 0, json.len() as u64)
            .read_exact_range()
            .unwrap();
        assert_eq!(bytes, json);

        let png: &[u8] = b"\x89PNG\r\n\x1a\n\0\xffpayload";
        let fixture = TempFile::write("png", png);
        let bytes = segment(fixture.open(), 0, png.len() as u64)
            .read_exact_range()
            .unwrap();
        assert_eq!(bytes, png);

        let fixture = TempFile::write("json-text", json);
        let text = segment(fixture.open(), 0, json.len() as u64)
            .read_exact_range_to_string()
            .unwrap();
        assert_eq!(text.as_bytes(), json);
    }

    #[test]
    fn empty_declared_range_reads_empty() {
        // Faithful empty read at this layer; the bundled-resource layer
        // rejects 0-byte payloads as its own fail-closed policy.
        let fixture = TempFile::write("empty", b"");
        let bytes = segment(fixture.open(), 0, 0).read_exact_range().unwrap();
        assert!(bytes.is_empty());
    }

    #[test]
    fn truncated_range_fails_closed() {
        let fixture = TempFile::write("truncated", b"0123456789");
        let error = segment(fixture.open(), 0, 100).read_exact_range().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains("exceeds"));

        // Mid-read EOF (fewer bytes than declared): the byte-count check
        // fails even when the physical pre-check passed.
        let error = read_limited_to_end(io::Cursor::new(b"short"), 100).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::UnexpectedEof);
        assert!(error.to_string().contains("truncated"));
        let error = read_limited_to_string(io::Cursor::new("short"), 100).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::UnexpectedEof);

        let bytes = read_limited_to_end(io::Cursor::new(b"exact"), 5).unwrap();
        assert_eq!(bytes, b"exact");
    }

    #[test]
    fn range_overflow_is_rejected_without_io() {
        let fixture = TempFile::write("overflow", b"0123456789");
        let error = segment(fixture.open(), u64::MAX, 1).checked_end().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains("overflows"));
        let error = segment(fixture.open(), u64::MAX, u64::MAX)
            .read_exact_range()
            .unwrap_err();
        assert!(error.to_string().contains("overflows"));
    }

    #[test]
    fn range_beyond_physical_length_is_rejected() {
        let fixture = TempFile::write("beyond", b"0123456789");
        let error = segment(fixture.open(), 8, 8).read_exact_range().unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains("exceeds"));
    }

    #[test]
    fn bounded_read_accepts_size_at_max() {
        let fixture = TempFile::write("at-max", b"0123456789");
        let bytes = segment(fixture.open(), 0, 10).read_bounded(10).unwrap();
        assert_eq!(bytes, b"0123456789");
    }

    #[test]
    fn bounded_read_rejects_size_over_max_before_reading() {
        let fixture = TempFile::write("over-max", b"0123456789");
        let error = segment(fixture.open(), 0, 10).read_bounded(9).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains("over the 9-byte limit"));
    }

    #[test]
    fn whole_file_bounded_read_enforces_the_limit() {
        let fixture = TempFile::write("whole-ok", b"0123456789");
        let bytes = read_file_bounded(&mut fixture.open(), 10).unwrap();
        assert_eq!(bytes, b"0123456789");

        let fixture = TempFile::write("whole-over", b"0123456789");
        let error = read_file_bounded(&mut fixture.open(), 9).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains("over the 9-byte limit"));
    }

    #[test]
    fn asset_responses_require_a_complete_range() {
        let range = classify_response(true, Some(64), Some(7), Some("apk-asset")).unwrap();
        assert!(matches!(
            range,
            Some((64, 7, AssetSource::ApkDirect))
        ));
        let range =
            classify_response(true, Some(0), Some(7), Some("apk-asset-cache")).unwrap();
        assert!(matches!(range, Some((0, 7, AssetSource::ApkCache))));

        for (offset, size, source) in [
            (None, Some(7), Some("apk-asset")),
            (Some(64), None, Some("apk-asset")),
            (Some(64), Some(7), None),
            (None, None, None),
        ] {
            assert!(
                classify_response(true, offset, size, source).is_err(),
                "missing range must fail closed"
            );
        }
        assert!(classify_response(true, Some(64), Some(7), Some("apk-whole"))
            .is_err());
    }

    #[test]
    fn non_asset_responses_keep_the_whole_file_contract() {
        assert!(classify_response(false, None, None, None).unwrap().is_none());
        // Stray range fields on a non-asset response are ignored, not trusted.
        assert!(classify_response(false, Some(1), Some(2), Some("apk-asset"))
            .unwrap()
            .is_none());
    }

    #[test]
    fn asset_source_roundtrips_through_its_discriminator() {
        for source in [AssetSource::ApkDirect, AssetSource::ApkCache] {
            assert_eq!(AssetSource::parse(source.as_str()).unwrap(), source);
        }
        assert!(AssetSource::parse("apk").is_err());
        assert!(AssetSource::parse("").is_err());
    }
}
