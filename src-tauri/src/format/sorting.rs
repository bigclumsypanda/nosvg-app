use std::collections::HashSet;

use serde::{Deserialize, Serialize};

use crate::format::error::SchemaIssue;

pub const MAX_SORTING_LAYERS: usize = 32;
pub const MAX_SORTING_LAYER_NAME_LENGTH: usize = 64;
pub const MAX_SORTING_LAYER_ID_LENGTH: usize = 48;
pub const MAX_SORTING_ORDER: i32 = 32767;
pub const DEFAULT_SORTING_LAYER_ID: &str = "default";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SortingLayerRecord {
    pub id: String,
    pub name: String,
}

pub fn is_sorting_layer_id(value: &str) -> bool {
    if value.is_empty() || value.len() > MAX_SORTING_LAYER_ID_LENGTH {
        return false;
    }
    let mut chars = value.chars();
    match chars.next() {
        Some(first) if first.is_ascii_lowercase() || first.is_ascii_digit() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

// An empty list (files from before sorting layers) is valid; the frontend reads it as `[Default]`.
pub fn validate_sorting_layers(layers: &[SortingLayerRecord], issues: &mut Vec<SchemaIssue>) {
    if layers.is_empty() {
        return;
    }
    if layers.len() > MAX_SORTING_LAYERS {
        issues.push(SchemaIssue {
            location: "sortingLayers".into(),
            message: format!("at most {MAX_SORTING_LAYERS} sorting layers are allowed"),
        });
    }
    if !layers
        .iter()
        .any(|layer| layer.id == DEFAULT_SORTING_LAYER_ID)
    {
        issues.push(SchemaIssue {
            location: "sortingLayers".into(),
            message: format!("sorting layer '{DEFAULT_SORTING_LAYER_ID}' is required"),
        });
    }
    let mut ids = HashSet::new();
    for layer in layers {
        let location = format!("sortingLayers['{}']", layer.id);
        if !is_sorting_layer_id(&layer.id) {
            issues.push(SchemaIssue {
                location: location.clone(),
                message: "sorting layer id must match [a-z0-9][a-z0-9-]{0,47}".into(),
            });
        }
        if !ids.insert(layer.id.as_str()) {
            issues.push(SchemaIssue {
                location: location.clone(),
                message: "duplicate sorting layer id".into(),
            });
        }
        let name_length = layer.name.chars().count();
        if layer.name.trim().is_empty()
            || layer.name.trim() != layer.name
            || name_length > MAX_SORTING_LAYER_NAME_LENGTH
        {
            issues.push(SchemaIssue {
                location: format!("{location}.name"),
                message: format!(
                    "sorting layer name must be 1..{MAX_SORTING_LAYER_NAME_LENGTH} characters without surrounding spaces"
                ),
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn record(id: &str, name: &str) -> SortingLayerRecord {
        SortingLayerRecord {
            id: id.into(),
            name: name.into(),
        }
    }

    #[test]
    fn accepts_an_empty_list_and_a_well_formed_one() {
        let mut issues = Vec::new();
        validate_sorting_layers(&[], &mut issues);
        validate_sorting_layers(
            &[
                record("back", "Back"),
                record("default", "Default"),
                record("front", "Front"),
            ],
            &mut issues,
        );
        assert!(issues.is_empty(), "{issues:?}");
    }

    #[test]
    fn rejects_missing_default_duplicates_and_bad_ids() {
        let mut issues = Vec::new();
        validate_sorting_layers(
            &[
                record("Back", "Back"),
                record("x", " padded"),
                record("x", "X"),
            ],
            &mut issues,
        );
        let messages: Vec<&str> = issues.iter().map(|issue| issue.message.as_str()).collect();
        assert!(messages.iter().any(|m| m.contains("'default' is required")));
        assert!(messages.iter().any(|m| m.contains("duplicate")));
        assert!(messages.iter().any(|m| m.contains("must match")));
        assert!(messages.iter().any(|m| m.contains("surrounding spaces")));
    }

    #[test]
    fn sorting_layer_ids_are_lowercase_slugs() {
        assert!(is_sorting_layer_id("hair-front"));
        assert!(is_sorting_layer_id("2nd"));
        assert!(!is_sorting_layer_id("-lead"));
        assert!(!is_sorting_layer_id("Hair"));
        assert!(!is_sorting_layer_id(&"a".repeat(49)));
    }
}
