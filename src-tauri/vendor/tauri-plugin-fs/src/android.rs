// Copyright 2019-2023 Tauri Programme within The Commons Conservancy
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::{
    file_segment::{classify_response, read_file_bounded, FileOrSegment, FileSegment},
    models::*,
    FilePath, OpenOptions,
};

const PLUGIN_IDENTIFIER: &str = "com.plugin.fs";

pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<Fs<R>> {
    let handle = api
        .register_android_plugin(PLUGIN_IDENTIFIER, "FsPlugin")
        .unwrap();
    Ok(Fs(handle))
}

pub struct Fs<R: Runtime>(tauri::plugin::PluginHandle<R>);

impl<R: Runtime> Fs<R> {
    /// Open a file.
    ///
    /// APK assets cannot be opened this way: their descriptor covers the whole
    /// APK and returning it bare would read the wrong bytes. Use
    /// [`Fs::read`], [`Fs::read_to_string`], or [`Fs::read_bounded`] for
    /// assets, which honor the asset's offset/size range.
    ///
    /// # Platform-specific
    ///
    /// - **iOS**: This method will automatically start accessing a security-scoped resource if the path is a file URL.
    ///   You must call `stop_accessing_security_scoped_resource` when you're done accessing the file.
    pub fn open<P: Into<FilePath>>(
        &self,
        path: P,
        opts: OpenOptions,
    ) -> std::io::Result<std::fs::File> {
        match self.open_segment(path, opts)? {
            FileOrSegment::File(file) => Ok(file),
            FileOrSegment::Segment(_) => Err(std::io::Error::new(
                std::io::ErrorKind::Unsupported,
                "APK assets cannot be opened as a bare file descriptor; use Fs::read, Fs::read_to_string, or Fs::read_bounded",
            )),
        }
    }

    /// Open a file or, for APK assets, the asset's range inside its shared
    /// descriptor. The segment must be read through [`FileSegment`], which
    /// seeks to the asset offset and takes exactly the declared size.
    pub fn open_segment<P: Into<FilePath>>(
        &self,
        path: P,
        opts: OpenOptions,
    ) -> std::io::Result<FileOrSegment> {
        match path.into() {
            FilePath::Url(u) => self
                .resolve_content_uri(u.to_string(), opts.android_mode())
                .map_err(|e| {
                    std::io::Error::new(
                        std::io::ErrorKind::Other,
                        format!("failed to open file: {e}"),
                    )
                }),
            FilePath::Path(p) => {
                // tauri::utils::platform::resources_dir() returns a PathBuf with the Android asset URI prefix
                // we must resolve that file with the Android API
                if p.strip_prefix(tauri::utils::platform::ANDROID_ASSET_PROTOCOL_URI_PREFIX)
                    .is_ok()
                {
                    self.resolve_content_uri(p.to_string_lossy(), opts.android_mode())
                        .map_err(|e| {
                            std::io::Error::new(
                                std::io::ErrorKind::Other,
                                format!("failed to open file: {e}"),
                            )
                        })
                } else {
                    let file = std::fs::OpenOptions::from(opts).open(p)?;
                    Ok(FileOrSegment::File(file))
                }
            }
        }
    }

    /// Read a file, honoring the APK asset range for bundled assets.
    pub fn read_to_string<P: Into<FilePath>>(&self, path: P) -> std::io::Result<String> {
        match self.open_segment(
            path,
            OpenOptions {
                read: true,
                ..Default::default()
            },
        )? {
            FileOrSegment::File(mut file) => {
                use std::io::Read;
                let mut text = String::new();
                file.read_to_string(&mut text)?;
                Ok(text)
            }
            FileOrSegment::Segment(mut segment) => segment.read_exact_range_to_string(),
        }
    }

    /// Read a file, honoring the APK asset range for bundled assets.
    pub fn read<P: Into<FilePath>>(&self, path: P) -> std::io::Result<Vec<u8>> {
        match self.open_segment(
            path,
            OpenOptions {
                read: true,
                ..Default::default()
            },
        )? {
            FileOrSegment::File(mut file) => {
                use std::io::Read;
                let mut buf = Vec::new();
                file.read_to_end(&mut buf)?;
                Ok(buf)
            }
            FileOrSegment::Segment(mut segment) => segment.read_exact_range(),
        }
    }

    /// Bounded read: refuses sizes over `max_bytes` before buffering, then
    /// reads exactly the asset range (APK assets) or the whole file.
    pub fn read_bounded<P: Into<FilePath>>(
        &self,
        path: P,
        max_bytes: u64,
    ) -> std::io::Result<Vec<u8>> {
        match self.open_segment(
            path,
            OpenOptions {
                read: true,
                ..Default::default()
            },
        )? {
            FileOrSegment::File(mut file) => read_file_bounded(&mut file, max_bytes),
            FileOrSegment::Segment(mut segment) => segment.read_bounded(max_bytes),
        }
    }

    fn resolve_content_uri(
        &self,
        uri: impl Into<String>,
        mode: impl Into<String>,
    ) -> crate::Result<FileOrSegment> {
        let uri = uri.into();
        // The Kotlin side answers from its asset branch exactly for this
        // prefix, always with offset/size/source. Anything else keeps the
        // legacy whole-file contract.
        let is_asset = uri.starts_with(tauri::utils::platform::ANDROID_ASSET_PROTOCOL_URI_PREFIX);
        let result = self.0.run_mobile_plugin::<GetFileDescriptorResponse>(
            "getFileDescriptor",
            GetFileDescriptorPayload {
                uri,
                mode: mode.into(),
            },
        )?;
        let fd = result.fd.filter(|fd| *fd >= 0).ok_or_else(|| {
            std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                "file descriptor response without a valid fd",
            )
        })?;
        let range = classify_response(
            is_asset,
            result.offset,
            result.size,
            result.source.as_deref(),
        )?;
        // The raw fd is adopted exactly once, after validation. Dropping the
        // File closes it; it is never duplicated or closed twice.
        let file = unsafe {
            use std::os::fd::FromRawFd;
            std::fs::File::from_raw_fd(fd)
        };
        match range {
            None => Ok(FileOrSegment::File(file)),
            Some((offset, size, source)) => Ok(FileOrSegment::Segment(FileSegment {
                file,
                offset,
                size,
                source,
            })),
        }
    }
}
