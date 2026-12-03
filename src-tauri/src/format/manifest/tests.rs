use super::predicates::*;
use super::*;

#[test]
fn rfc3339_timestamps_are_validated() {
    assert!(is_rfc3339("2026-09-04T12:34:56Z"));
    assert!(is_rfc3339("2026-09-04T12:34:56.123Z"));
    assert!(is_rfc3339("2026-09-04T12:34:56+02:30"));
    assert!(is_rfc3339("2026-09-04T12:34:56-00:00"));
    assert!(!is_rfc3339("2026-09-04 12:34:56Z"));
    assert!(!is_rfc3339("2026-13-04T12:34:56Z"));
    assert!(!is_rfc3339("2026-09-04T12:34:56"));
    assert!(!is_rfc3339("2026-09-04T25:00:00Z"));
}

#[test]
fn lowercase_uuids_are_validated() {
    assert!(is_lowercase_uuid("123e4567-e89b-12d3-a456-426614174000"));
    assert!(!is_lowercase_uuid("123E4567-e89b-12d3-a456-426614174000"));
    assert!(!is_lowercase_uuid("123e4567e89b12d3a456426614174000"));
}

#[test]
fn fresh_manifest_is_valid() {
    let manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    assert!(manifest.validate().is_empty(), "{:?}", manifest.validate());
}

#[test]
fn duplicate_parameter_ids_are_reported() {
    let mut manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    manifest.layers.insert(
        "layer-1".to_string(),
        LayerMeta {
            name: "Layer 1".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![
                ParameterDef {
                    schema_version: None,
                    id: "p1".into(),
                    name: "P1".into(),
                    kind: ParameterKind::Number,
                    default: serde_json::json!(1),
                    current: None,
                    constraints: None,
                    bindings: vec![],
                },
                ParameterDef {
                    schema_version: None,
                    id: "p1".into(),
                    name: "P2".into(),
                    kind: ParameterKind::Number,
                    default: serde_json::json!(2),
                    current: None,
                    constraints: None,
                    bindings: vec![],
                },
            ],
            flags: std::collections::BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    let issues = manifest.validate();
    assert!(
        issues
            .iter()
            .any(|issue| issue.message.contains("duplicate parameter id")),
        "{issues:?}"
    );
}

#[test]
fn color_default_must_be_hex() {
    assert!(parameter_default_matches_kind(
        &ParameterKind::Color,
        &serde_json::json!("#ff0000"),
        None
    ));
    assert!(!parameter_default_matches_kind(
        &ParameterKind::Color,
        &serde_json::json!("red"),
        None
    ));
}

#[test]
fn enum_requires_declared_options() {
    assert!(!parameter_default_matches_kind(
        &ParameterKind::Enum,
        &serde_json::json!("inline"),
        None,
    ));
    assert!(parameter_default_matches_kind(
        &ParameterKind::Enum,
        &serde_json::json!("inline"),
        Some(&ParameterConstraints {
            min: None,
            max: None,
            step: None,
            options: Some(vec!["inline".into()]),
            clamp: None,
        }),
    ));
}

fn manifest_with_binding(binding: Binding) -> Manifest {
    let mut manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    manifest.layers.insert(
        "layer-1".to_string(),
        LayerMeta {
            name: "Layer 1".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![ParameterDef {
                schema_version: None,
                id: "p1".into(),
                name: "P1".into(),
                kind: ParameterKind::Number,
                default: serde_json::json!(1),
                current: None,
                constraints: None,
                bindings: vec![binding],
            }],
            flags: std::collections::BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest
}

#[test]
fn attribute_bindings_reject_stray_property() {
    let manifest = manifest_with_binding(Binding {
        kind: BindingKind::Attribute,
        element: "l1".into(),
        attribute: Some("fill".into()),
        property: Some("opacity".into()),
        rule: None,
    });
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("no 'property'")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn style_bindings_reject_stray_attribute() {
    let manifest = manifest_with_binding(Binding {
        kind: BindingKind::Style,
        element: "l1".into(),
        attribute: Some("fill".into()),
        property: Some("opacity".into()),
        rule: None,
    });
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("no 'attribute'")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn style_geometry_properties_are_rejected() {
    assert!(!is_parameter_style_property("x"));
    assert!(!is_parameter_style_property("width"));
    assert!(is_parameter_style_property("fill"));
    assert!(is_parameter_style_property("opacity"));
    let manifest = manifest_with_binding(Binding {
        kind: BindingKind::Style,
        element: "l1".into(),
        attribute: None,
        property: Some("x".into()),
        rule: None,
    });
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("allowlist")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn number_style_bindings_are_incompatible() {
    let mut manifest = manifest_with_binding(Binding {
        kind: BindingKind::Style,
        element: "l1".into(),
        attribute: None,
        property: Some("opacity".into()),
        rule: None,
    });
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("incompatible")),
        "{:?}",
        manifest.validate()
    );
    manifest.layers.get_mut("layer-1").unwrap().params[0].bindings = vec![Binding {
        kind: BindingKind::Attribute,
        element: "l1".into(),
        attribute: Some("x".into()),
        property: None,
        rule: None,
    }];
    assert!(
        !manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("incompatible")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn parameter_constraints_mirror_typescript_rules() {
    fn manifest_with_param(kind: ParameterKind, constraints: ParameterConstraints) -> Manifest {
        let mut manifest = new_manifest(
            "123e4567-e89b-12d3-a456-426614174000",
            "Untitled",
            "2026-09-04T00:00:00Z",
            "2026-09-04T00:00:00Z",
        );
        let default = match kind {
            ParameterKind::Color => serde_json::json!("#ff0000"),
            ParameterKind::Number | ParameterKind::Opacity => serde_json::json!(1),
            ParameterKind::Boolean => serde_json::json!(true),
            ParameterKind::Enum => serde_json::json!("a"),
            ParameterKind::Text => serde_json::json!("hi"),
        };
        let bindings = vec![match kind {
            ParameterKind::Text => Binding {
                kind: BindingKind::Text,
                element: "l1".into(),
                attribute: None,
                property: None,
                rule: None,
            },
            _ => Binding {
                kind: BindingKind::Attribute,
                element: "l1".into(),
                attribute: Some(
                    match kind {
                        ParameterKind::Color => "fill",
                        ParameterKind::Opacity => "opacity",
                        ParameterKind::Number => "x",
                        ParameterKind::Boolean => "display",
                        ParameterKind::Enum => "display",
                        ParameterKind::Text => unreachable!(),
                    }
                    .into(),
                ),
                property: None,
                rule: None,
            },
        }];
        manifest.layers.insert(
            "layer-1".to_string(),
            LayerMeta {
                name: "Layer 1".into(),
                description: None,
                tags: vec![],
                locked: false,
                params: vec![ParameterDef {
                    schema_version: None,
                    id: "p1".into(),
                    name: "P1".into(),
                    kind,
                    default,
                    current: None,
                    constraints: Some(constraints),
                    bindings,
                }],
                flags: std::collections::BTreeMap::new(),
                sorting_layer: None,
                sorting_order: None,
            },
        );
        manifest
    }
    let manifest = manifest_with_param(
        ParameterKind::Color,
        ParameterConstraints {
            min: None,
            max: None,
            step: None,
            options: Some(vec!["a".into()]),
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("only valid for enum")),
        "{:?}",
        manifest.validate()
    );
    let manifest = manifest_with_param(
        ParameterKind::Boolean,
        ParameterConstraints {
            min: Some(0.0),
            max: None,
            step: None,
            options: None,
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("only valid for numeric")),
        "{:?}",
        manifest.validate()
    );
    let manifest = manifest_with_param(
        ParameterKind::Number,
        ParameterConstraints {
            min: Some(f64::NAN),
            max: None,
            step: None,
            options: None,
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.location.contains("constraints.min")),
        "{:?}",
        manifest.validate()
    );
    let manifest = manifest_with_param(
        ParameterKind::Enum,
        ParameterConstraints {
            min: None,
            max: None,
            step: None,
            options: Some(vec!["a".into(), "a".into()]),
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("unique")),
        "{:?}",
        manifest.validate()
    );
    let manifest = manifest_with_param(
        ParameterKind::Enum,
        ParameterConstraints {
            min: None,
            max: None,
            step: None,
            options: Some(vec!["url(https://evil)".into()]),
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("unsafe")),
        "{:?}",
        manifest.validate()
    );
    let manifest = manifest_with_param(
        ParameterKind::Enum,
        ParameterConstraints {
            min: None,
            max: None,
            step: None,
            options: None,
            clamp: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("require options")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn text_values_enforce_max_length() {
    assert!(parameter_default_matches_kind(
        &ParameterKind::Text,
        &serde_json::json!("hi"),
        None,
    ));
    assert!(!parameter_default_matches_kind(
        &ParameterKind::Text,
        &serde_json::json!("x".repeat(4097)),
        None,
    ));
    assert!(is_safe_token("inline"));
    assert!(!is_safe_token("url(https://evil)"));
    assert!(!is_safe_token("javascript:alert(1)"));
}

#[test]
fn media_types_require_slash_form() {
    assert!(is_media_type("image/png"));
    assert!(is_media_type("application/octet-stream"));
    assert!(!is_media_type("not-a-mime"));
    assert!(!is_media_type("image/"));
    assert!(!is_media_type("/png"));
    assert!(!is_media_type("image/png/extra"));

    let mut manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    manifest.references = Some(vec![ReferenceMeta {
        name: "photo.bin".into(),
        media_type: "lightyears".into(),
        sha256: "0".repeat(64),
        role: None,
        description: None,
    }]);
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.location.contains("mediaType")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn duplicate_capabilities_and_empty_options_are_rejected() {
    let mut manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    manifest.features = Some(Features {
        flags: std::collections::BTreeMap::new(),
        capabilities: vec!["params.v1".to_string(), "params.v1".to_string()],
    });
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.message.contains("duplicate capability")),
        "{:?}",
        manifest.validate()
    );

    let mut manifest = new_manifest(
        "123e4567-e89b-12d3-a456-426614174000",
        "Untitled",
        "2026-09-04T00:00:00Z",
        "2026-09-04T00:00:00Z",
    );
    manifest.layers.insert(
        "layer-1".to_string(),
        LayerMeta {
            name: "Layer 1".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![ParameterDef {
                schema_version: None,
                id: "p1".into(),
                name: "P1".into(),
                kind: ParameterKind::Enum,
                default: serde_json::json!("a"),
                current: None,
                constraints: Some(ParameterConstraints {
                    min: None,
                    max: None,
                    step: None,
                    options: Some(vec![]),
                    clamp: None,
                }),
                bindings: vec![],
            }],
            flags: std::collections::BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    assert!(
        manifest
            .validate()
            .iter()
            .any(|issue| issue.location.contains("options")),
        "{:?}",
        manifest.validate()
    );
}

#[test]
fn extended_binding_vocabulary_mirrors_typescript() {
    for attribute in [
        "stroke-width",
        "font-size",
        "stdDeviation",
        "offset",
        "x1",
        "dy",
    ] {
        let manifest = manifest_with_binding(Binding {
            kind: BindingKind::Attribute,
            element: "l1".into(),
            attribute: Some(attribute.into()),
            property: None,
            rule: None,
        });
        assert!(
            manifest.validate().is_empty(),
            "{attribute}: {:?}",
            manifest.validate()
        );
    }
    assert!(!is_parameter_style_property("stroke-width"));
    assert!(is_parameter_style_property("stop-color"));
    assert!(is_parameter_style_property("text-anchor"));

    let enum_on_geometry = Binding {
        kind: BindingKind::Attribute,
        element: "l1".into(),
        attribute: Some("x".into()),
        property: None,
        rule: None,
    };
    assert!(
        parameter_binding_compatibility_issue(&ParameterKind::Enum, &enum_on_geometry).is_some()
    );

    let enum_on_keyword = Binding {
        attribute: Some("stroke-linecap".into()),
        ..enum_on_geometry
    };
    assert!(
        parameter_binding_compatibility_issue(&ParameterKind::Enum, &enum_on_keyword).is_none()
    );
}
