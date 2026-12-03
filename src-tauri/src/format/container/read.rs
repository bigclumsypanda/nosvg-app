use std::collections::{BTreeMap, HashSet};
use std::io::{Cursor, Read};

use zip::read::ZipArchive;

use crate::format::error::OpenError;
use crate::format::{
    MAX_ARCHIVE_BYTES, MAX_ENTRY_COUNT, MAX_INDIVIDUAL_UNCOMPRESSED, MAX_TOTAL_UNCOMPRESSED,
};

use super::names::{is_symlink_mode, preflight_entry_names, validate_entry_name};
use super::{ContainerEntries, EntryKind, ARTWORK_ENTRY, MANIFEST_ENTRY, REFERENCES_DIR};

pub fn read_container(bytes: &[u8]) -> Result<ContainerEntries, OpenError> {
    if bytes.len() > MAX_ARCHIVE_BYTES {
        return Err(OpenError::invalid_archive(format!(
            "container is {} bytes, exceeding the {} byte archive limit",
            bytes.len(),
            MAX_ARCHIVE_BYTES
        )));
    }
    preflight_central_directory(bytes)?;

    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|error| {
        OpenError::invalid_archive(format!("cannot read ZIP container: {error}"))
    })?;

    if archive.len() > MAX_ENTRY_COUNT {
        return Err(OpenError::invalid_archive(format!(
            "container has {} entries, exceeding the {} entry limit",
            archive.len(),
            MAX_ENTRY_COUNT
        )));
    }

    let mut manifest = None;
    let mut artwork = None;
    let mut preview = None;
    let mut references: BTreeMap<String, Vec<u8>> = BTreeMap::new();
    let mut seen: HashSet<String> = HashSet::new();
    let mut total_uncompressed: usize = 0;
    let mut declared_total_uncompressed: u64 = 0;

    for index in 0..archive.len() {
        let file = archive.by_index(index).map_err(|error| {
            OpenError::invalid_archive(format!("cannot read entry {index}: {error}"))
        })?;

        let name = file
            .name()
            .map_err(|error| {
                OpenError::invalid_archive(format!("cannot read entry {index} name: {error}"))
            })?
            .into_owned();
        let kind = validate_entry_name(&name)?;

        if file.is_symlink() || is_symlink_mode(file.unix_mode()) {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is a symlink"
            )));
        }
        if let Some(mode) = file.unix_mode() {
            let file_type = mode & 0o170000;
            if file_type != 0 && file_type != 0o100000 && file_type != 0o040000 {
                return Err(OpenError::invalid_archive(format!(
                    "entry '{name}' has an unsupported file type (mode {mode:#o})"
                )));
            }
        }
        if file.encrypted() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is encrypted"
            )));
        }
        if matches!(kind, EntryKind::ReferencesDirectory) {
            if !seen.insert(name.clone()) {
                return Err(OpenError::invalid_archive(format!(
                    "duplicate entry name '{name}'"
                )));
            }
            continue;
        }
        if file.is_dir() {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' is an unexpected directory entry"
            )));
        }
        if file.size() > MAX_INDIVIDUAL_UNCOMPRESSED as u64 {
            return Err(OpenError::invalid_archive(format!(
                "entry '{name}' declares {} uncompressed bytes, exceeding the {} byte entry limit",
                file.size(),
                MAX_INDIVIDUAL_UNCOMPRESSED
            )));
        }

        // ZIP-bomb guard: bound the sum of declared uncompressed sizes before touching any entry data.
        declared_total_uncompressed = declared_total_uncompressed
            .checked_add(file.size())
            .ok_or_else(|| {
                OpenError::invalid_archive("declared total uncompressed size overflows")
            })?;
        if declared_total_uncompressed > MAX_TOTAL_UNCOMPRESSED as u64 {
            return Err(OpenError::invalid_archive(format!(
                "container declares {} total uncompressed bytes, exceeding the {} byte total limit",
                declared_total_uncompressed, MAX_TOTAL_UNCOMPRESSED
            )));
        }

        if !seen.insert(name.clone()) {
            return Err(OpenError::invalid_archive(format!(
                "duplicate entry name '{name}'"
            )));
        }

        let bytes = read_bounded(file, &name)?;
        total_uncompressed = total_uncompressed
            .checked_add(bytes.len())
            .ok_or_else(|| OpenError::invalid_archive("total uncompressed size overflows"))?;
        if total_uncompressed > MAX_TOTAL_UNCOMPRESSED {
            return Err(OpenError::invalid_archive(format!(
                "container exceeds the {} byte total uncompressed limit",
                MAX_TOTAL_UNCOMPRESSED
            )));
        }

        match kind {
            EntryKind::Manifest => manifest = Some(string_entry(bytes, MANIFEST_ENTRY)?),
            EntryKind::Artwork => artwork = Some(string_entry(bytes, ARTWORK_ENTRY)?),
            EntryKind::Preview => preview = Some(bytes),
            EntryKind::Reference => {
                let reference_name = name
                    .strip_prefix(REFERENCES_DIR)
                    .expect("validated reference entries carry the prefix")
                    .to_string();
                references.insert(reference_name, bytes);
            }
            EntryKind::ReferencesDirectory => unreachable!("handled above"),
        }
    }

    let manifest = manifest.ok_or_else(|| OpenError::missing_resource(MANIFEST_ENTRY))?;
    let artwork = artwork.ok_or_else(|| OpenError::missing_resource(ARTWORK_ENTRY))?;

    Ok(ContainerEntries {
        manifest,
        artwork,
        preview,
        references,
    })
}

fn read_bounded<R: Read>(mut reader: R, name: &str) -> Result<Vec<u8>, OpenError> {
    let limit = MAX_INDIVIDUAL_UNCOMPRESSED as u64;
    let mut bytes = Vec::new();
    reader
        .by_ref()
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .map_err(|error| {
            OpenError::invalid_archive(format!("cannot read entry '{name}': {error}"))
        })?;
    if bytes.len() as u64 > limit {
        return Err(OpenError::invalid_archive(format!(
            "entry '{name}' exceeds the {} byte uncompressed limit",
            MAX_INDIVIDUAL_UNCOMPRESSED
        )));
    }
    Ok(bytes)
}

fn string_entry(bytes: Vec<u8>, name: &str) -> Result<String, OpenError> {
    String::from_utf8(bytes).map_err(|error| {
        OpenError::invalid_archive(format!("entry '{name}' is not valid UTF-8: {error}"))
    })
}

// Bound the EOCD entry count before `ZipArchive::new`: a crafted count would otherwise drive a huge allocation.
fn preflight_central_directory(bytes: &[u8]) -> Result<(), OpenError> {
    const EOCD_SIGNATURE: u32 = 0x0605_4b50;
    const ZIP64_EOCD_SIGNATURE: u32 = 0x0606_4b50;
    const ZIP64_LOCATOR_SIGNATURE: u32 = 0x0706_4b50;
    const EOCD_SIZE: usize = 22;
    const MAX_COMMENT: usize = 65_535;

    if bytes.len() < EOCD_SIZE {
        return Err(OpenError::invalid_archive(
            "container is too small to be a ZIP archive",
        ));
    }
    let search_start = bytes.len().saturating_sub(MAX_COMMENT + EOCD_SIZE);
    let search_end = bytes.len().saturating_sub(EOCD_SIZE);
    let mut eocd_offset = None;
    for offset in (search_start..=search_end).rev() {
        if read_u32(bytes, offset) == Some(EOCD_SIGNATURE) {
            eocd_offset = Some(offset);
            break;
        }
    }
    let eocd_offset = eocd_offset
        .ok_or_else(|| OpenError::invalid_archive("missing end-of-central-directory record"))?;

    let entry_count = read_u16(bytes, eocd_offset + 10)
        .ok_or_else(|| OpenError::invalid_archive("truncated end-of-central-directory record"))?
        as usize;
    let central_size = read_u32(bytes, eocd_offset + 12)
        .ok_or_else(|| OpenError::invalid_archive("truncated end-of-central-directory record"))?
        as usize;
    let central_offset = read_u32(bytes, eocd_offset + 16)
        .ok_or_else(|| OpenError::invalid_archive("truncated end-of-central-directory record"))?
        as usize;

    let count =
        if entry_count == 0xFFFF || central_size == 0xFFFF_FFFF || central_offset == 0xFFFF_FFFF {
            if eocd_offset < 20 {
                return Err(OpenError::invalid_archive("zip64 locator out of bounds"));
            }
            let locator_offset = eocd_offset - 20;
            if read_u32(bytes, locator_offset) != Some(ZIP64_LOCATOR_SIGNATURE) {
                return Err(OpenError::invalid_archive("missing zip64 locator record"));
            }
            let zip64_offset = read_u64(bytes, locator_offset + 8)
                .ok_or_else(|| OpenError::invalid_archive("truncated zip64 locator record"))?
                as usize;
            let Some(end) = zip64_offset.checked_add(56) else {
                return Err(OpenError::invalid_archive("zip64 EOCD out of bounds"));
            };
            if end > bytes.len() || read_u32(bytes, zip64_offset) != Some(ZIP64_EOCD_SIGNATURE) {
                return Err(OpenError::invalid_archive(
                    "missing or truncated zip64 EOCD record",
                ));
            }
            read_u64(bytes, zip64_offset + 32)
                .ok_or_else(|| OpenError::invalid_archive("truncated zip64 EOCD record"))?
                as usize
        } else {
            entry_count
        };

    if count > MAX_ENTRY_COUNT {
        return Err(OpenError::invalid_archive(format!(
            "container declares {count} entries, exceeding the {} entry limit",
            MAX_ENTRY_COUNT
        )));
    }
    let Some(central_end) = central_offset.checked_add(central_size) else {
        return Err(OpenError::invalid_archive(
            "central directory size overflows",
        ));
    };
    if central_end > bytes.len() {
        return Err(OpenError::invalid_archive(
            "central directory exceeds the archive size",
        ));
    }

    preflight_entry_names(bytes, central_offset, central_size)?;
    Ok(())
}

pub(super) fn read_u16(bytes: &[u8], offset: usize) -> Option<u16> {
    let slice = bytes.get(offset..offset.checked_add(2)?)?;
    Some(u16::from_le_bytes([slice[0], slice[1]]))
}

pub(super) fn read_u32(bytes: &[u8], offset: usize) -> Option<u32> {
    let slice = bytes.get(offset..offset.checked_add(4)?)?;
    Some(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

pub(super) fn read_u64(bytes: &[u8], offset: usize) -> Option<u64> {
    let slice = bytes.get(offset..offset.checked_add(8)?)?;
    Some(u64::from_le_bytes([
        slice[0], slice[1], slice[2], slice[3], slice[4], slice[5], slice[6], slice[7],
    ]))
}
