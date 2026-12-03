use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};

use crate::security::error::CommandError;

pub(crate) fn decode_base64_upload(
    payload: &str,
    max_bytes: usize,
    label: &str,
) -> Result<Vec<u8>, CommandError> {
    if payload.len() > max_bytes.div_ceil(3) * 4 {
        return Err(CommandError::service(format!(
            "{label} export exceeds the native size limit"
        )));
    }

    let bytes = BASE64_STANDARD.decode(payload).map_err(|_| {
        CommandError::service(format!("{label} export payload is not valid base64"))
    })?;

    if bytes.len() > max_bytes {
        return Err(CommandError::service(format!(
            "{label} export exceeds the native size limit"
        )));
    }

    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_payload_decodes() {
        assert_eq!(
            decode_base64_upload("iVBORw0KGgo=", 8, "TEST").expect("valid base64"),
            vec![137, 80, 78, 71, 13, 10, 26, 10]
        );
        assert_eq!(
            decode_base64_upload("", 0, "TEST").expect("empty payload"),
            Vec::<u8>::new()
        );
        assert!(decode_base64_upload("not valid base64 !!!", 1024, "TEST").is_err());
    }

    #[test]
    fn oversized_string_rejects_before_decoding() {
        let error = decode_base64_upload("QUJDREVGRwh", 4, "TEST").expect_err("oversized string");

        assert!(error.to_string().contains("size limit"));
    }

    #[test]
    fn decoded_overrun_rejects_after_decoding() {
        let error = decode_base64_upload("QUJDREVGRw==", 4, "TEST").expect_err("oversized bytes");

        assert!(error.to_string().contains("size limit"));
    }

    #[test]
    fn exact_bound_decodes_without_off_by_one() {
        assert_eq!(
            decode_base64_upload("QUJD", 3, "TEST").expect("bound length"),
            vec![65, 66, 67]
        );
    }
}
