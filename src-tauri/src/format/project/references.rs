use std::collections::{BTreeMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::format::error::OpenError;

use super::ids::is_entry_id;

pub const REFERENCES_INDEX_ENTRY: &str = "agent/references/index.json";

pub const REFERENCES_IMAGE_PREFIX: &str = "agent/references/";

const PNG_SIGNATURE: &[u8] = &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
const JPEG_SIGNATURE: &[u8] = &[0xFF, 0xD8, 0xFF];

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectReferenceEntries {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub index: Option<String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub images: BTreeMap<String, Vec<u8>>,
}

impl ProjectReferenceEntries {
    pub fn is_empty(&self) -> bool {
        self.index.is_none() && self.images.is_empty()
    }
}

pub fn is_reference_image_name(file: &str) -> bool {
    match file.rsplit_once('.') {
        Some((id, "png" | "jpg")) => is_entry_id(id),
        _ => false,
    }
}

pub fn validate_reference_entries(entries: &ProjectReferenceEntries) -> Result<(), OpenError> {
    let Some(text) = entries.index.as_deref() else {
        if entries.images.is_empty() {
            return Ok(());
        }

        return Err(OpenError::invalid_archive(format!(
            "orphan reference images without {REFERENCES_INDEX_ENTRY}"
        )));
    };

    let declared = declared_files(text)?;

    for file in entries.images.keys() {
        if !declared.contains(file.as_str()) {
            return Err(OpenError::invalid_archive(format!(
                "orphan reference image '{file}' is not declared in {REFERENCES_INDEX_ENTRY}"
            )));
        }
    }

    for file in &declared {
        let Some(bytes) = entries.images.get(file.as_str()) else {
            return Err(OpenError::missing_resource(format!(
                "{REFERENCES_IMAGE_PREFIX}{file}"
            )));
        };

        let signature = if file.ends_with(".png") {
            PNG_SIGNATURE
        } else {
            JPEG_SIGNATURE
        };

        if !bytes.starts_with(signature) {
            return Err(OpenError::invalid_archive(format!(
                "reference image '{file}' does not match its declared format"
            )));
        }
    }

    Ok(())
}

fn declared_files(text: &str) -> Result<HashSet<String>, OpenError> {
    let value: serde_json::Value = serde_json::from_str(text).map_err(|error| {
        invalid_index(format!(
            "{REFERENCES_INDEX_ENTRY} is not valid JSON: {error}"
        ))
    })?;
    let object = value
        .as_object()
        .ok_or_else(|| invalid_index(format!("{REFERENCES_INDEX_ENTRY} must be an object")))?;

    if !object
        .get("enabled")
        .is_some_and(serde_json::Value::is_boolean)
    {
        return Err(invalid_index(
            "the reference library needs a boolean 'enabled'",
        ));
    }

    let items = object
        .get("items")
        .and_then(serde_json::Value::as_array)
        .ok_or_else(|| invalid_index("the reference library needs an 'items' array"))?;
    let mut files = HashSet::new();

    for item in items {
        let id = item.get("id").and_then(serde_json::Value::as_str);
        let file = item.get("file").and_then(serde_json::Value::as_str);
        let (Some(id), Some(file)) = (id, file) else {
            return Err(invalid_index(
                "each reference needs a string 'id' and 'file'",
            ));
        };

        let expected = is_reference_image_name(file)
            && file.rsplit_once('.').map(|(stem, _)| stem) == Some(id);

        if !expected {
            return Err(invalid_index(format!(
                "reference '{id}' declares an invalid file name '{file}'"
            )));
        }

        if !files.insert(file.to_string()) {
            return Err(invalid_index(format!(
                "reference file '{file}' is declared more than once"
            )));
        }
    }

    Ok(files)
}

fn invalid_index(message: impl Into<String>) -> OpenError {
    OpenError::invalid_archive(message.into())
}

#[cfg(test)]
mod tests {
    use super::*;

    const ID: &str = "550e8400-e29b-41d4-a716-446655440000";

    fn png() -> Vec<u8> {
        let mut bytes = PNG_SIGNATURE.to_vec();
        bytes.extend_from_slice(&[0, 0, 0, 0]);
        bytes
    }

    fn library(images: BTreeMap<String, Vec<u8>>) -> ProjectReferenceEntries {
        ProjectReferenceEntries {
            index: Some(format!(
                r#"{{"enabled":true,"items":[{{"id":"{ID}","file":"{ID}.png","name":"Cat"}}]}}"#
            )),
            images,
        }
    }

    #[test]
    fn accepts_a_declared_png_reference() {
        let entries = library(BTreeMap::from([(format!("{ID}.png"), png())]));

        assert!(validate_reference_entries(&entries).is_ok());
    }

    #[test]
    fn rejects_missing_orphan_and_mismatched_images() {
        assert!(validate_reference_entries(&library(BTreeMap::new())).is_err());

        let orphan = library(BTreeMap::from([
            (format!("{ID}.png"), png()),
            ("other.png".to_string(), png()),
        ]));
        assert!(validate_reference_entries(&orphan).is_err());

        let mismatched = library(BTreeMap::from([(
            format!("{ID}.png"),
            JPEG_SIGNATURE.to_vec(),
        )]));
        assert!(validate_reference_entries(&mismatched).is_err());

        let without_index = ProjectReferenceEntries {
            index: None,
            images: BTreeMap::from([(format!("{ID}.png"), png())]),
        };
        assert!(validate_reference_entries(&without_index).is_err());
    }

    #[test]
    fn rejects_malformed_indexes_and_names() {
        let wrong_file = ProjectReferenceEntries {
            index: Some(format!(
                r#"{{"enabled":true,"items":[{{"id":"{ID}","file":"x.png"}}]}}"#
            )),
            images: BTreeMap::new(),
        };
        assert!(validate_reference_entries(&wrong_file).is_err());

        let no_flag = ProjectReferenceEntries {
            index: Some(r#"{"items":[]}"#.to_string()),
            images: BTreeMap::new(),
        };
        assert!(validate_reference_entries(&no_flag).is_err());

        assert!(is_reference_image_name(&format!("{ID}.jpg")));
        assert!(!is_reference_image_name(&format!("{ID}.gif")));
        assert!(!is_reference_image_name("Upper.png"));
    }
}
