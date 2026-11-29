// Copyright 2019-2023 Tauri Programme within The Commons Conservancy
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GetFileDescriptorPayload {
    pub uri: String,
    pub mode: String,
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GetFileDescriptorResponse {
    pub fd: Option<i32>,
    /// Byte offset of the asset inside the returned fd. Always present for
    /// APK asset responses (`apk-asset` and `apk-asset-cache`); absent for
    /// generic `content://` responses, which keep the legacy fd-only contract.
    pub offset: Option<u64>,
    /// Declared byte length of the asset. Same presence contract as `offset`.
    pub size: Option<u64>,
    /// Explicit source discriminator from the Kotlin side (`apk-asset` or
    /// `apk-asset-cache`). Same presence contract as `offset`.
    pub source: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn apk_asset_response_carries_fd_range_and_source() {
        let response: GetFileDescriptorResponse = serde_json::from_str(
            r#"{"fd":42,"offset":1024,"size":1092,"source":"apk-asset"}"#,
        )
        .unwrap();
        assert_eq!(response.fd, Some(42));
        assert_eq!(response.offset, Some(1024));
        assert_eq!(response.size, Some(1092));
        assert_eq!(response.source.as_deref(), Some("apk-asset"));
    }

    #[test]
    fn content_response_keeps_the_legacy_fd_only_shape() {
        let response: GetFileDescriptorResponse = serde_json::from_str(r#"{"fd":7}"#).unwrap();
        assert_eq!(response.fd, Some(7));
        assert_eq!(response.offset, None);
        assert_eq!(response.size, None);
        assert_eq!(response.source, None);
    }

    #[test]
    fn negative_range_metadata_fails_closed_at_deserialization() {
        // A negative offset or size can never become a u64 range: serde
        // rejects it before any fd is adopted.
        assert!(serde_json::from_str::<GetFileDescriptorResponse>(
            r#"{"fd":3,"offset":-1,"size":8,"source":"apk-asset"}"#
        )
        .is_err());
        assert!(serde_json::from_str::<GetFileDescriptorResponse>(
            r#"{"fd":3,"offset":0,"size":-8,"source":"apk-asset"}"#
        )
        .is_err());
    }
}
