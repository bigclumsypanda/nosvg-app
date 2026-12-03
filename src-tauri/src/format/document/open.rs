use std::collections::{BTreeMap, HashSet};

use serde_json::Value;

use crate::format::container::read_container;
use crate::format::error::{CompatibilityWarning, OpenError, SchemaIssue, WarningCode};
use crate::format::manifest::Manifest;
use crate::format::migrate::{migrate_manifest, migration_warning};
use crate::format::svg::{parse_artwork, Artwork};
use crate::format::{CURRENT_FORMAT_VERSION, FORMAT_ID};

use super::hash::sha256_hex;
use super::preview::validate_preview;
use super::{NoSvgDocument, OpenResult};

pub fn open(bytes: &[u8]) -> Result<OpenResult, OpenError> {
    let entries = read_container(bytes)?;
    let mut warnings = Vec::new();

    // Check the version envelope before strict parsing: future versions must open read-only without v1 schema validation.
    let value: Value = serde_json::from_str(&entries.manifest).map_err(|error| {
        OpenError::schema_issue(
            "manifest.json",
            format!("manifest.json is not valid JSON: {error}"),
        )
    })?;

    let format = value
        .get("format")
        .and_then(Value::as_object)
        .ok_or_else(|| OpenError::schema_issue("format", "missing 'format' object"))?;
    let format_id = format
        .get("id")
        .and_then(Value::as_str)
        .ok_or_else(|| OpenError::schema_issue("format.id", "missing or non-string 'format.id'"))?;
    if format_id != FORMAT_ID {
        return Err(OpenError::schema_issue(
            "format.id",
            format!("unknown format id '{format_id}' (expected '{FORMAT_ID}')"),
        ));
    }
    let raw_version = format
        .get("version")
        .and_then(Value::as_u64)
        .ok_or_else(|| {
            OpenError::schema_issue("format.version", "missing or non-integer 'format.version'")
        })?;
    let version = u32::try_from(raw_version).map_err(|_| {
        OpenError::schema_issue(
            "format.version",
            format!("format version {raw_version} exceeds the u32 range"),
        )
    })?;

    if version > CURRENT_FORMAT_VERSION {
        warnings.push(CompatibilityWarning::new(
            WarningCode::FutureVersionReadOnly,
            format!(
                "format version {version} is newer than this build supports ({CURRENT_FORMAT_VERSION}); \
                 the document is opened read-only and will not be downgraded"
            ),
        ));
        let artwork = match parse_artwork(&entries.artwork) {
            Ok(artwork) => Some(artwork.canonical),
            Err(_) => None,
        };
        let preview = validate_preview(entries.preview, &mut warnings);
        return Ok(OpenResult::FutureVersion {
            version,
            artwork,
            preview,
            references: entries.references,
            warnings,
        });
    }

    let mut value = value;
    if version < CURRENT_FORMAT_VERSION {
        migrate_manifest(&mut value, version).map_err(|error| {
            OpenError::schema_issue("format.version", format!("migration failed: {error}"))
        })?;
        warnings.push(migration_warning(version));
    }

    let mut manifest: Manifest = serde_json::from_value(value).map_err(|error| {
        OpenError::schema_issue(
            "manifest.json",
            format!("manifest.json violates the v{version} schema: {error}"),
        )
    })?;

    let artwork = parse_artwork(&entries.artwork)?;
    warnings.extend(reconcile_manifest_with_artwork(
        &mut manifest,
        &artwork,
        &entries.references,
    )?);

    let preview = validate_preview(entries.preview, &mut warnings);

    Ok(OpenResult::Current(NoSvgDocument {
        version: CURRENT_FORMAT_VERSION,
        manifest,
        artwork: artwork.canonical,
        preview,
        references: entries.references,
        warnings,
    }))
}

pub(crate) fn reconcile_manifest_with_artwork(
    manifest: &mut Manifest,
    artwork: &Artwork,
    references: &BTreeMap<String, Vec<u8>>,
) -> Result<Vec<CompatibilityWarning>, OpenError> {
    let mut warnings = Vec::new();
    let mut issues = manifest.validate();

    let declared_reference_names: HashSet<&str> = manifest
        .references
        .iter()
        .flatten()
        .map(|reference| reference.name.as_str())
        .collect();
    for reference in manifest.references.iter().flatten() {
        let Some(bytes) = references.get(&reference.name) else {
            return Err(OpenError::missing_resource(format!(
                "references/{}",
                reference.name
            )));
        };
        if sha256_hex(bytes) != reference.sha256 {
            issues.push(SchemaIssue {
                location: format!("references[{name}].sha256", name = reference.name),
                message: "stored SHA-256 does not match the container entry".into(),
            });
        }
    }
    for name in references.keys() {
        if !declared_reference_names.contains(name.as_str()) {
            warnings.push(CompatibilityWarning::new(
                WarningCode::ReferenceUnlisted,
                format!("container reference 'references/{name}' is not declared in the manifest"),
            ));
        }
    }

    let svg_ids: HashSet<&str> = artwork.managed_ids.iter().map(String::as_str).collect();
    let manifest_ids: HashSet<&str> = manifest.layers.keys().map(String::as_str).collect();

    let mut dangling: Vec<&str> = manifest_ids.difference(&svg_ids).copied().collect();
    dangling.sort_unstable();
    for id in dangling {
        issues.push(SchemaIssue {
            location: format!("layers['{id}']"),
            message: format!("managed layer id '{id}' is not present in artwork.svg"),
        });
    }

    issues.extend(validate_parameter_binding_targets(
        manifest,
        &artwork.canonical,
    ));

    if !issues.is_empty() {
        return Err(OpenError::SchemaError { issues });
    }

    let mut extra: Vec<&str> = svg_ids.difference(&manifest_ids).copied().collect();
    extra.sort_unstable();
    for id in extra {
        warnings.push(CompatibilityWarning::new(
            WarningCode::ExtraManagedId,
            format!("artwork.svg carries data-nosvg-id '{id}' with no manifest record"),
        ));
    }

    if let Some(svg_view_box) = &artwork.root_view_box {
        if &manifest.canvas.view_box != svg_view_box {
            warnings.push(CompatibilityWarning::new(
                WarningCode::ViewBoxMismatch,
                "manifest canvas.viewBox disagrees with the artwork.svg root viewBox; \
                 the SVG value is authoritative and was adopted in memory",
            ));
            manifest.canvas.view_box = svg_view_box.clone();
        }
    }

    Ok(warnings)
}

fn validate_parameter_binding_targets(manifest: &Manifest, artwork: &str) -> Vec<SchemaIssue> {
    let Ok(document) = roxmltree::Document::parse(artwork) else {
        return Vec::new();
    };
    let mut issues = Vec::new();
    for (layer_id, layer) in &manifest.layers {
        let Some(layer_node) = document.descendants().find(|node| {
            node.is_element() && node.attribute("data-nosvg-id") == Some(layer_id.as_str())
        }) else {
            continue;
        };
        for (parameter_index, parameter) in layer.params.iter().enumerate() {
            for (binding_index, binding) in parameter.bindings.iter().enumerate() {
                let target_exists = std::iter::once(layer_node)
                    .chain(layer_node.descendants())
                    .any(|node| {
                        node.is_element()
                            && (node.attribute("data-nosvg-id") == Some(binding.element.as_str())
                                || node.attribute("id") == Some(binding.element.as_str()))
                    });
                if !target_exists {
                    issues.push(SchemaIssue {
                        location: format!(
                            "layers['{layer_id}'].params[{parameter_index}].bindings[{binding_index}].element"
                        ),
                        message: format!(
                            "binding target '{}' is missing or outside layer '{}', preserving the layer id is required for repair",
                            binding.element, layer_id
                        ),
                    });
                } else if binding.kind == crate::format::manifest::BindingKind::Text {
                    let is_text_element = std::iter::once(layer_node)
                        .chain(layer_node.descendants())
                        .any(|node| {
                            node.is_element()
                                && (node.attribute("data-nosvg-id")
                                    == Some(binding.element.as_str())
                                    || node.attribute("id") == Some(binding.element.as_str()))
                                && matches!(
                                    node.tag_name().name(),
                                    "text" | "tspan" | "title" | "desc"
                                )
                        });
                    if !is_text_element {
                        issues.push(SchemaIssue {
                            location: format!(
                                "layers['{layer_id}'].params[{parameter_index}].bindings[{binding_index}].element"
                            ),
                            message: "text binding target must be a text element".into(),
                        });
                    }
                }
            }
        }
    }
    issues
}
