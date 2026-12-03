use std::io::{Cursor, Write};

use zip::write::SimpleFileOptions;

use crate::format::error::OpenError;

use super::{ContainerEntries, ARTWORK_ENTRY, MANIFEST_ENTRY, PREVIEW_ENTRY, REFERENCES_DIR};

pub fn write_container(entries: &ContainerEntries) -> Result<Vec<u8>, OpenError> {
    let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let deflated = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .last_modified_time(zip::DateTime::DEFAULT)
        .unix_permissions(0o644);
    let stored = deflated.compression_method(zip::CompressionMethod::Stored);

    write_entry(
        &mut writer,
        MANIFEST_ENTRY,
        stored,
        entries.manifest.as_bytes(),
    )?;
    write_entry(
        &mut writer,
        ARTWORK_ENTRY,
        deflated,
        entries.artwork.as_bytes(),
    )?;
    if let Some(png) = &entries.preview {
        write_entry(&mut writer, PREVIEW_ENTRY, deflated, png)?;
    }
    for (name, bytes) in &entries.references {
        write_entry(
            &mut writer,
            &format!("{REFERENCES_DIR}{name}"),
            deflated,
            bytes,
        )?;
    }

    let cursor = writer.finish().map_err(|error| {
        OpenError::invalid_archive(format!("cannot finalize container: {error}"))
    })?;
    Ok(cursor.into_inner())
}

fn write_entry(
    writer: &mut zip::ZipWriter<Cursor<Vec<u8>>>,
    name: &str,
    options: SimpleFileOptions,
    bytes: &[u8],
) -> Result<(), OpenError> {
    writer.start_file(name, options).map_err(|error| {
        OpenError::invalid_archive(format!("cannot start entry '{name}': {error}"))
    })?;
    writer.write_all(bytes).map_err(|error| {
        OpenError::invalid_archive(format!("cannot write entry '{name}': {error}"))
    })
}
