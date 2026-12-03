use crate::format::error::SchemaIssue;

use super::predicates::{
    is_identifier, is_parameter_attribute, is_parameter_style_property, is_transform_component,
    parameter_binding_compatibility_issue,
};
use super::{Binding, BindingKind, ParameterKind};

pub(super) fn validate_binding(
    kind: &ParameterKind,
    binding: &Binding,
    binding_location: &str,
    issues: &mut Vec<SchemaIssue>,
) {
    if !is_identifier(&binding.element) {
        issues.push(SchemaIssue {
            location: format!("{binding_location}.element"),
            message: "binding element must be one stable SVG id".into(),
        });
    }
    match binding.kind {
        BindingKind::Attribute if binding.attribute.is_none() => {
            issues.push(SchemaIssue {
                location: binding_location.to_string(),
                message: "attribute bindings require an 'attribute'".into(),
            });
        }
        BindingKind::Style if binding.property.is_none() => {
            issues.push(SchemaIssue {
                location: binding_location.to_string(),
                message: "style bindings require a 'property'".into(),
            });
        }
        BindingKind::Attribute => {
            let attribute = binding.attribute.as_deref().unwrap_or("");
            if attribute.is_empty() || attribute.len() > 128 {
                issues.push(SchemaIssue {
                    location: format!("{binding_location}.attribute"),
                    message: "invalid SVG attribute name".into(),
                });
            }
            if binding.property.is_some() {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "attribute bindings take no 'property'".into(),
                });
            }
            if binding.rule.is_some() {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "attribute bindings take no 'rule'".into(),
                });
            }
        }
        BindingKind::Style => {
            let property = binding.property.as_deref().unwrap_or("");
            if property.is_empty() || property.len() > 128 {
                issues.push(SchemaIssue {
                    location: format!("{binding_location}.property"),
                    message: "invalid CSS property name".into(),
                });
            }
            if binding.attribute.is_some() {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "style bindings take no 'attribute'".into(),
                });
            }
            if binding.rule.is_some() {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "style bindings take no 'rule'".into(),
                });
            }
        }
        BindingKind::Transform | BindingKind::Text => {
            if binding.kind == BindingKind::Text
                && (binding.attribute.is_some()
                    || binding.property.is_some()
                    || binding.rule.is_some())
            {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "text bindings take no attribute, property or rule".into(),
                });
            }
            if binding.kind == BindingKind::Transform
                && (binding.attribute.is_some() || binding.property.is_some())
            {
                issues.push(SchemaIssue {
                    location: binding_location.to_string(),
                    message: "transform bindings take no attribute or property".into(),
                });
            }
        }
    }
    if binding.kind == BindingKind::Attribute {
        if let Some(attribute) = binding.attribute.as_deref() {
            if !is_parameter_attribute(attribute) {
                issues.push(SchemaIssue {
                    location: format!("{binding_location}.attribute"),
                    message: "attribute is not in the parameter allowlist".into(),
                });
            }
        }
    }
    if binding.kind == BindingKind::Style {
        if let Some(property) = binding.property.as_deref() {
            if !is_parameter_style_property(property) {
                issues.push(SchemaIssue {
                    location: format!("{binding_location}.property"),
                    message: "style property is not in the parameter allowlist".into(),
                });
            }
        }
    }
    if binding.kind == BindingKind::Transform
        && !binding.rule.as_deref().is_some_and(is_transform_component)
    {
        issues.push(SchemaIssue {
            location: format!("{binding_location}.rule"),
            message: "transform rule is not in the supported component allowlist".into(),
        });
    }
    if let Some(message) = parameter_binding_compatibility_issue(kind, binding) {
        issues.push(SchemaIssue {
            location: binding_location.to_string(),
            message,
        });
    }
}
