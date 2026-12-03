use std::collections::HashSet;

use crate::format::error::OpenError;
use crate::format::is_reference_name;
use crate::format::{MAX_ENTRY_DEPTH, MAX_ENTRY_NAME_BYTES};

use super::read::{read_u16, read_u32};
use super::{EntryKind, ARTWORK_ENTRY, MANIFEST_ENTRY, PREVIEW_ENTRY, REFERENCES_DIR};

pub(super) fn validate_entry_name(name: &str) -> Result<EntryKind, OpenError> {
    if name.is_empty() {
        return Err(OpenError::invalid_archive("entry name is empty"));
    }
    if name.ends_with('/') {
        if name == REFERENCES_DIR {
            return Ok(EntryKind::ReferencesDirectory);
        }
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is a directory entry outside the canonical layout"
        )));
    }
    if name.as_bytes()[0] == b'/' {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is an absolute path"
        )));
    }
    if name.contains('\\') {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' contains a backslash"
        )));
    }
    if name.contains('\0') {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' contains a NUL byte"
        )));
    }

    let components: Vec<&str> = name.split('/').collect();
    if components.len() > MAX_ENTRY_DEPTH {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' is deeper than {MAX_ENTRY_DEPTH} components"
        )));
    }
    for component in &components {
        if component.is_empty() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' contains an empty path segment"
            )));
        }
        if *component == "." || *component == ".." {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' contains a '{component}' path segment"
            )));
        }
        if component.len() > MAX_ENTRY_NAME_BYTES {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' has a component longer than {MAX_ENTRY_NAME_BYTES} bytes"
            )));
        }
    }

    match name {
        MANIFEST_ENTRY => Ok(EntryKind::Manifest),
        ARTWORK_ENTRY => Ok(EntryKind::Artwork),
        PREVIEW_ENTRY => Ok(EntryKind::Preview),
        REFERENCES_DIR => Ok(EntryKind::ReferencesDirectory),
        _ => {
            if let Some(rest) = name.strip_prefix(REFERENCES_DIR) {
                if rest.contains('/') {
                    return Err(OpenError::invalid_archive(format!(
                        "entry '{name}' nests below the single-level references area"
                    )));
                }
                if !is_reference_name(rest) {
                    return Err(OpenError::invalid_archive(format!(
                        "entry '{name}' has an invalid reference name \
                         (expected lowercase [a-z0-9][a-z0-9._-]{{0,63}})"
                    )));
                }
                Ok(EntryKind::Reference)
            } else {
                Err(OpenError::invalid_archive(format!(
                    "entry '{name}' is outside the canonical container layout"
                )))
            }
        }
    }
}

// Validate names before the ZIP crate parses: it deduplicates exact duplicate names, hiding the second record from `by_index`.
pub(super) fn preflight_entry_names(
    bytes: &[u8],
    central_offset: usize,
    central_size: usize,
) -> Result<(), OpenError> {
    const CENTRAL_HEADER_SIGNATURE: u32 = 0x0201_4b50;
    const CENTRAL_HEADER_SIZE: usize = 46;

    let central_end = central_offset + central_size;
    let mut offset = central_offset;
    let mut seen: HashSet<String> = HashSet::new();

    while offset + CENTRAL_HEADER_SIZE <= central_end {
        if read_u32(bytes, offset) != Some(CENTRAL_HEADER_SIGNATURE) {
            return Ok(());
        }
        let Some(name_len) = read_u16(bytes, offset + 28).map(usize::from) else {
            return Ok(());
        };
        let Some(extra_len) = read_u16(bytes, offset + 30).map(usize::from) else {
            return Ok(());
        };
        let Some(comment_len) = read_u16(bytes, offset + 32).map(usize::from) else {
            return Ok(());
        };
        let name_start = offset + CENTRAL_HEADER_SIZE;
        let Some(name_end) = name_start.checked_add(name_len) else {
            return Err(OpenError::invalid_archive(
                "central directory name length overflows",
            ));
        };
        let Some(record_end) = name_end
            .checked_add(extra_len)
            .and_then(|end| end.checked_add(comment_len))
        else {
            return Err(OpenError::invalid_archive(
                "central directory record size overflows",
            ));
        };
        if record_end > central_end {
            return Ok(());
        }

        let name = std::str::from_utf8(&bytes[name_start..name_end]).map_err(|_| {
            OpenError::invalid_archive("central directory entry name is not valid UTF-8")
        })?;
        validate_entry_name(name)?;
        if !seen.insert(name.to_string()) {
            return Err(OpenError::invalid_archive(format!(
                "duplicate entry name '{name}'"
            )));
        }

        offset = record_end;
    }
    Ok(())
}

pub(super) fn is_symlink_mode(mode: Option<u32>) -> bool {
    matches!(mode, Some(mode) if mode & 0o170000 == 0o120000)
}
