use std::collections::BTreeMap;
use std::io::{Cursor, Write};

use zip::write::SimpleFileOptions;

use crate::format::error::OpenError;

use super::file_types::type_for_extension;
use super::files::{ProjectFileEntries, FILES_INDEX_ENTRY, FILES_PREFIX};
use super::references::{ProjectReferenceEntries, REFERENCES_IMAGE_PREFIX, REFERENCES_INDEX_ENTRY};
use super::settings::AGENT_SETTINGS_ENTRY;

#[allow(clippy::too_many_arguments)]
pub fn write_project(
    manifest_json: &str,
    frames: &BTreeMap<String, (String, String)>,
    previews: &BTreeMap<String, Vec<u8>>,
    references: &BTreeMap<(String, String), Vec<u8>>,
    instructions: Option<&str>,
    skills_index: Option<&str>,
    skill_bodies: &BTreeMap<String, String>,
    skill_resources: &BTreeMap<String, BTreeMap<String, String>>,
    mcp: Option<&str>,
    agent_settings: Option<&str>,
    reference_library: &ProjectReferenceEntries,
    files: &ProjectFileEntries,
) -> Result<Vec<u8>, OpenError> {
    let mut writer = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let deflated = SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated)
        .last_modified_time(zip::DateTime::DEFAULT)
        .unix_permissions(0o644);
    let stored = deflated.compression_method(zip::CompressionMethod::Stored);

    write_entry(
        &mut writer,
        "manifest.json",
        stored,
        manifest_json.as_bytes(),
    )?;
    for (frame_id, (frame_manifest, artwork)) in frames {
        write_entry(
            &mut writer,
            &format!("frames/{frame_id}/manifest.json"),
            stored,
            frame_manifest.as_bytes(),
        )?;
        write_entry(
            &mut writer,
            &format!("frames/{frame_id}/artwork.svg"),
            deflated,
            artwork.as_bytes(),
        )?;
        if let Some(preview) = previews.get(frame_id) {
            write_entry(
                &mut writer,
                &format!("frames/{frame_id}/preview.png"),
                deflated,
                preview,
            )?;
        }
        for ((owner, asset), bytes) in references {
            if owner == frame_id {
                write_entry(
                    &mut writer,
                    &format!("frames/{frame_id}/references/{asset}"),
                    deflated,
                    bytes,
                )?;
            }
        }
    }

    if let Some(text) = instructions {
        write_entry(
            &mut writer,
            "agent/instructions.md",
            deflated,
            text.as_bytes(),
        )?;
    }
    if let Some(text) = skills_index {
        write_entry(
            &mut writer,
            "agent/skills/index.json",
            stored,
            text.as_bytes(),
        )?;
    }
    for (skill_id, body) in skill_bodies {
        write_entry(
            &mut writer,
            &format!("agent/skills/{skill_id}/SKILL.md"),
            deflated,
            body.as_bytes(),
        )?;
        if let Some(resources) = skill_resources.get(skill_id) {
            for (resource, content) in resources {
                write_entry(
                    &mut writer,
                    &format!("agent/skills/{skill_id}/resources/{resource}"),
                    deflated,
                    content.as_bytes(),
                )?;
            }
        }
    }
    if let Some(text) = mcp {
        write_entry(&mut writer, "agent/mcp.json", stored, text.as_bytes())?;
    }
    if let Some(text) = agent_settings {
        write_entry(&mut writer, AGENT_SETTINGS_ENTRY, stored, text.as_bytes())?;
    }
    if let Some(text) = &reference_library.index {
        write_entry(&mut writer, REFERENCES_INDEX_ENTRY, stored, text.as_bytes())?;
    }
    for (file, bytes) in &reference_library.images {
        write_entry(
            &mut writer,
            &format!("{REFERENCES_IMAGE_PREFIX}{file}"),
            stored,
            bytes,
        )?;
    }

    if let Some(text) = &files.index {
        write_entry(&mut writer, FILES_INDEX_ENTRY, stored, text.as_bytes())?;
    }
    for (file, bytes) in &files.blobs {
        let compresses = file
            .rsplit_once('.')
            .and_then(|(_, extension)| type_for_extension(extension))
            .is_some_and(|file_type| file_type.compresses());

        write_entry(
            &mut writer,
            &format!("{FILES_PREFIX}{file}"),
            if compresses { deflated } else { stored },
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
