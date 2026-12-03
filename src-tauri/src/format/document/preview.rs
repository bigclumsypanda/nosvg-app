use crate::format::error::{CompatibilityWarning, WarningCode};

pub(super) fn validate_preview(
    bytes: Option<Vec<u8>>,
    warnings: &mut Vec<CompatibilityWarning>,
) -> Option<Vec<u8>> {
    match bytes {
        None => None,
        Some(bytes) if is_png(&bytes) => Some(bytes),
        Some(_) => {
            warnings.push(CompatibilityWarning::new(
                WarningCode::PreviewIgnored,
                "preview.png is not a valid PNG; the regenerable cache was ignored",
            ));
            None
        }
    }
}

fn is_png(bytes: &[u8]) -> bool {
    const PNG_SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
    if !bytes.starts_with(&PNG_SIGNATURE) {
        return false;
    }
    let mut offset = PNG_SIGNATURE.len();
    let mut first = true;
    let mut found_iend = false;
    while offset + 12 <= bytes.len() {
        let length = u32::from_be_bytes([
            bytes[offset],
            bytes[offset + 1],
            bytes[offset + 2],
            bytes[offset + 3],
        ]) as usize;
        let kind = &bytes[offset + 4..offset + 8];
        if !kind.iter().all(|b| b.is_ascii_alphabetic()) {
            return false;
        }
        let Some(data_end) = (offset + 8).checked_add(length) else {
            return false;
        };
        let Some(chunk_end) = data_end.checked_add(4) else {
            return false;
        };
        if chunk_end > bytes.len() {
            return false;
        }
        if first {
            if kind != b"IHDR" || length != 13 {
                return false;
            }
            let width = u32::from_be_bytes([
                bytes[offset + 8],
                bytes[offset + 9],
                bytes[offset + 10],
                bytes[offset + 11],
            ]);
            let height = u32::from_be_bytes([
                bytes[offset + 12],
                bytes[offset + 13],
                bytes[offset + 14],
                bytes[offset + 15],
            ]);
            if width == 0 || height == 0 {
                return false;
            }
            let bit_depth = bytes[offset + 16];
            let color_type = bytes[offset + 17];
            if !matches!(bit_depth, 1 | 2 | 4 | 8 | 16)
                || !matches!(color_type, 0 | 2 | 3 | 4 | 6)
                || bytes[offset + 18] != 0
                || bytes[offset + 19] != 0
                || bytes[offset + 20] > 1
            {
                return false;
            }
            first = false;
        }
        let expected = png_crc32(&bytes[offset + 4..data_end]);
        let stored = u32::from_be_bytes([
            bytes[data_end],
            bytes[data_end + 1],
            bytes[data_end + 2],
            bytes[data_end + 3],
        ]);
        if expected != stored {
            return false;
        }
        offset = chunk_end;
        if kind == b"IEND" {
            if length != 0 || offset != bytes.len() {
                return false;
            }
            found_iend = true;
            break;
        }
        if found_iend {
            return false;
        }
    }
    !first && found_iend
}

fn png_crc32(bytes: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for byte in bytes {
        crc ^= *byte as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 {
                (crc >> 1) ^ 0xEDB8_8320
            } else {
                crc >> 1
            };
        }
    }
    !crc
}
