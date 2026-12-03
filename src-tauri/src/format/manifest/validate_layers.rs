use std::collections::{BTreeMap, BTreeSet};

use crate::format::error::SchemaIssue;

use crate::format::sorting::{is_sorting_layer_id, MAX_SORTING_ORDER};

use super::predicates::{
    is_identifier, is_safe_token, parameter_default_matches_kind, validate_length,
};
use super::validate_binding::validate_binding;
use super::{LayerMeta, ParameterConstraints, ParameterDef, ParameterKind};

pub(super) fn validate_layers(layers: &BTreeMap<String, LayerMeta>, issues: &mut Vec<SchemaIssue>) {
    let mut parameter_ids: BTreeSet<String> = BTreeSet::new();
    for (layer_id, layer) in layers {
        validate_layer(layer_id, layer, &mut parameter_ids, issues);
    }
}

fn validate_layer(
    layer_id: &str,
    layer: &LayerMeta,
    parameter_ids: &mut BTreeSet<String>,
    issues: &mut Vec<SchemaIssue>,
) {
    let location = format!("layers['{layer_id}']");
    if !is_identifier(layer_id) {
        issues.push(SchemaIssue {
            location: location.clone(),
            message: "managed id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}".into(),
        });
    }
    validate_length(issues, &format!("{location}.name"), &layer.name, 1, 256);
    if let Some(description) = &layer.description {
        validate_length(
            issues,
            &format!("{location}.description"),
            description,
            0,
            2000,
        );
    }
    for (index, tag) in layer.tags.iter().enumerate() {
        validate_length(issues, &format!("{location}.tags[{index}]"), tag, 0, 128);
    }
    validate_sorting(layer, &location, issues);
    for (index, param) in layer.params.iter().enumerate() {
        validate_parameter(
            param,
            &format!("{location}.params[{index}]"),
            parameter_ids,
            issues,
        );
    }
}

fn validate_sorting(layer: &LayerMeta, location: &str, issues: &mut Vec<SchemaIssue>) {
    if let Some(sorting_layer) = &layer.sorting_layer {
        if !is_sorting_layer_id(sorting_layer) {
            issues.push(SchemaIssue {
                location: format!("{location}.sortingLayer"),
                message: "sorting layer id must match [a-z0-9][a-z0-9-]{0,47}".into(),
            });
        }
    }
    if let Some(order) = layer.sorting_order {
        if order.abs() > MAX_SORTING_ORDER {
            issues.push(SchemaIssue {
                location: format!("{location}.sortingOrder"),
                message: format!(
                    "sorting order must be within -{MAX_SORTING_ORDER}..{MAX_SORTING_ORDER}"
                ),
            });
        }
    }
}

fn validate_parameter(
    param: &ParameterDef,
    location: &str,
    parameter_ids: &mut BTreeSet<String>,
    issues: &mut Vec<SchemaIssue>,
) {
    if param.schema_version.is_some_and(|version| version != 1) {
        issues.push(SchemaIssue {
            location: format!("{location}.schemaVersion"),
            message: "parameter schema version must be 1".into(),
        });
    }
    if !is_identifier(&param.id) {
        issues.push(SchemaIssue {
            location: format!("{location}.id"),
            message: "parameter id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}".into(),
        });
    }
    if !parameter_ids.insert(param.id.clone()) {
        issues.push(SchemaIssue {
            location: format!("{location}.id"),
            message: format!("duplicate parameter id '{}'", param.id),
        });
    }
    validate_length(issues, &format!("{location}.name"), &param.name, 1, 128);
    if !parameter_default_matches_kind(&param.kind, &param.default, param.constraints.as_ref()) {
        issues.push(SchemaIssue {
            location: format!("{location}.default"),
            message: format!(
                "default value does not match parameter kind {:?}",
                param.kind
            ),
        });
    }
    if let Some(current) = &param.current {
        if !parameter_default_matches_kind(&param.kind, current, param.constraints.as_ref()) {
            issues.push(SchemaIssue {
                location: format!("{location}.current"),
                message: format!(
                    "current value does not match parameter kind {:?}",
                    param.kind
                ),
            });
        }
    }
    if param.bindings.is_empty() {
        issues.push(SchemaIssue {
            location: format!("{location}.bindings"),
            message: "parameter requires at least one binding".into(),
        });
    }
    if let Some(constraints) = &param.constraints {
        validate_constraints(&param.kind, constraints, location, issues);
    }
    for (binding_index, binding) in param.bindings.iter().enumerate() {
        validate_binding(
            &param.kind,
            binding,
            &format!("{location}.bindings[{binding_index}]"),
            issues,
        );
    }
}

fn validate_constraints(
    kind: &ParameterKind,
    constraints: &ParameterConstraints,
    location: &str,
    issues: &mut Vec<SchemaIssue>,
) {
    if let Some(min) = constraints.min {
        if !min.is_finite() {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints.min"),
                message: "min must be finite".into(),
            });
        }
    }
    if let Some(max) = constraints.max {
        if !max.is_finite() {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints.max"),
                message: "max must be finite".into(),
            });
        }
    }
    if let (Some(min), Some(max)) = (constraints.min, constraints.max) {
        if min > max {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints"),
                message: "min must not exceed max".into(),
            });
        }
    }
    if let Some(step) = constraints.step {
        if !step.is_finite() || step <= 0.0 {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints.step"),
                message: "step must be a positive finite number".into(),
            });
        }
    }
    if let Some(options) = &constraints.options {
        if options.is_empty() {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints.options"),
                message: "options must not be empty when present".into(),
            });
        }
        let mut seen = BTreeSet::new();
        let mut duplicate = false;
        for option in options {
            if !seen.insert(option) {
                duplicate = true;
            }
            if !is_safe_token(option) {
                issues.push(SchemaIssue {
                    location: format!("{location}.constraints.options"),
                    message: "options contain an unsafe value".into(),
                });
                break;
            }
        }
        if duplicate {
            issues.push(SchemaIssue {
                location: format!("{location}.constraints.options"),
                message: "options must be unique".into(),
            });
        }
    }
    if *kind == ParameterKind::Enum && constraints.options.is_none() {
        issues.push(SchemaIssue {
            location: format!("{location}.constraints.options"),
            message: "enum parameters require options".into(),
        });
    }
    if *kind != ParameterKind::Enum && constraints.options.is_some() {
        issues.push(SchemaIssue {
            location: format!("{location}.constraints.options"),
            message: "options are only valid for enum parameters".into(),
        });
    }
    if !matches!(kind, ParameterKind::Number | ParameterKind::Opacity)
        && (constraints.min.is_some() || constraints.max.is_some() || constraints.step.is_some())
    {
        issues.push(SchemaIssue {
            location: format!("{location}.constraints"),
            message: "min, max and step are only valid for numeric parameters".into(),
        });
    }
    if constraints.clamp.is_some()
        && !matches!(kind, ParameterKind::Number | ParameterKind::Opacity)
    {
        issues.push(SchemaIssue {
            location: format!("{location}.constraints.clamp"),
            message: "clamp is only valid for numeric parameters".into(),
        });
    }
}
