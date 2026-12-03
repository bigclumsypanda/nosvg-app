use super::*;

use crate::format::container::{ARTWORK_ENTRY, MANIFEST_ENTRY};
use crate::format::error::{OpenError, WarningCode};
use crate::format::fixtures::*;

fn open_current(bytes: &[u8]) -> NoSvgDocument {
    match open(bytes) {
        Ok(OpenResult::Current(document)) => document,
        Ok(OpenResult::FutureVersion { .. }) => {
            panic!("expected a current-version document")
        }
        Err(error) => panic!("expected success, got {error}"),
    }
}

fn assert_invalid_archive(bytes: &[u8], context: &str) {
    match open(bytes) {
        Err(OpenError::InvalidArchive { .. }) => {}
        other => panic!("{context}: expected InvalidArchive, got {other:?}"),
    }
}

#[test]
#[ignore]
fn dump_fixture_for_inspection() {
    use std::io::Write;
    let cases = [
        ("missing_artwork", missing_artwork()),
        ("minimal_valid", minimal_valid()),
        ("references_directory", references_directory_entry()),
    ];
    for (name, bytes) in cases {
        let path = std::env::temp_dir().join(format!("nosvg-fixture-{name}.zip"));
        let mut file = std::fs::File::create(&path).expect("create");
        file.write_all(&bytes).expect("write");
        eprintln!("wrote {}", path.display());
    }
}

#[test]
fn parse_serialize_parse_round_trip_preserves_document_state() {
    let bytes = realistic_nested();
    let document = open_current(&bytes);

    let serialized = serialize(&document).expect("serialize succeeds");
    let reopened = open_current(&serialized);

    assert_eq!(reopened.version, document.version);
    assert_eq!(reopened.manifest, document.manifest);
    assert_eq!(reopened.artwork, document.artwork);
    assert_eq!(reopened.preview, document.preview);
    assert_eq!(reopened.references, document.references);
    assert_eq!(reopened.warnings, document.warnings);
    assert!(
        reopened.warnings.is_empty(),
        "round-tripped document must be warning-free: {:?}",
        reopened.warnings
    );
}

#[test]
fn round_trip_keeps_managed_layers_and_parameters() {
    let document = open_current(&minimal_valid());
    let layer = &document.manifest.layers["layer-1"];
    assert_eq!(layer.name, "Layer 1");
    assert_eq!(layer.params[0].id, "fill-color");
    assert_eq!(layer.params[0].bindings[0].element, "l1");
    assert!(document.manifest.validate().is_empty());
}

#[test]
fn serializer_is_deterministic_for_unchanged_state() {
    let first = open_current(&realistic_nested());
    let second = open_current(&realistic_nested());

    let bytes_a = serialize(&first).expect("serialize A");
    let bytes_b = serialize(&second).expect("serialize B");
    assert_eq!(bytes_a, bytes_b, "equal states must serialize identically");

    let reopened = open_current(&bytes_a);
    let bytes_c = serialize(&reopened).expect("serialize C");
    assert_eq!(bytes_a, bytes_c, "open/serialize must be idempotent");
}

#[test]
fn minimal_document_serializes_with_canonical_manifest_order() {
    let document = open_current(&minimal_valid());
    let bytes = serialize(&document).expect("serialize");

    let manifest_name = bytes
        .windows(MANIFEST_ENTRY.len())
        .position(|window| window == MANIFEST_ENTRY.as_bytes())
        .expect("manifest entry present");
    let artwork_name = bytes
        .windows(ARTWORK_ENTRY.len())
        .position(|window| window == ARTWORK_ENTRY.as_bytes())
        .expect("artwork entry present");
    assert!(
        manifest_name < artwork_name,
        "manifest must precede artwork in the canonical archive order"
    );
    let format_key = b"\"format\"";
    let format_key_position = bytes
        .windows(format_key.len())
        .position(|window| window == format_key)
        .expect("stored manifest JSON is visible");
    assert!(
        manifest_name < format_key_position && format_key_position < artwork_name,
        "manifest JSON must be stored between the manifest and artwork entry headers"
    );
}

#[test]
fn old_version_migrates_in_memory_without_touching_the_original() {
    let bytes = old_version_migration();
    let document = open_current(&bytes);

    assert_eq!(document.version, crate::format::CURRENT_FORMAT_VERSION);
    assert_eq!(
        document.manifest.format.version,
        crate::format::CURRENT_FORMAT_VERSION
    );
    assert_eq!(
        document.manifest.document.updated_at,
        document.manifest.document.created_at
    );
    assert!(document.manifest.export.is_some());
    assert!(document.manifest.features.is_some());

    let migrated = document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::FormatMigrated);
    assert!(migrated, "migration warning must be reported");

    let serialized = serialize(&document).expect("serialize");
    let reopened = open_current(&serialized);
    assert_eq!(reopened.version, crate::format::CURRENT_FORMAT_VERSION);
    assert!(
        !reopened
            .warnings
            .iter()
            .any(|warning| warning.code == WarningCode::FormatMigrated),
        "a saved v1 document must not re-migrate"
    );
}

#[test]
fn unknown_future_version_opens_read_only_and_is_never_downgraded() {
    let bytes = unknown_future_version();
    match open(&bytes) {
        Ok(OpenResult::FutureVersion {
            version,
            artwork,
            preview,
            references,
            warnings,
        }) => {
            assert_eq!(version, 99);
            assert!(artwork.is_some());
            assert!(preview.is_none());
            assert!(references.is_empty());
            assert!(
                warnings
                    .iter()
                    .any(|warning| warning.code == WarningCode::FutureVersionReadOnly),
                "the read-only warning must be reported"
            );
        }
        Ok(OpenResult::Current(_)) => panic!("future version must not open as current"),
        Err(OpenError::SchemaError { .. }) => {
            panic!("future versions must not be schema-validated (no destructive downgrade)")
        }
        Err(error) => panic!("future version must open read-only, got {error:?}"),
    }
}

#[test]
fn malformed_and_truncated_archives_are_rejected() {
    assert_invalid_archive(&malformed_archive(), "non-zip bytes");
    assert_invalid_archive(&truncated_archive(), "truncated zip");
}

#[test]
fn path_violations_are_rejected() {
    assert_invalid_archive(&traversal_path(), "traversal");
    assert_invalid_archive(&absolute_path(), "absolute path");
    assert_invalid_archive(&backslash_path(), "backslash");
    assert_invalid_archive(&dot_segment(), "dot segment");
    assert_invalid_archive(&deep_reference(), "nested reference");
    assert_invalid_archive(&uppercase_reference(), "uppercase reference name");
    assert_invalid_archive(&unknown_entry(), "entry outside the canonical layout");
    assert_invalid_archive(&duplicate_entries(), "duplicate entry name");
}

#[test]
fn symlink_and_special_mode_entries_are_rejected() {
    assert_invalid_archive(&symlink_entry(), "symlink");
    assert_invalid_archive(&device_entry(), "device mode");
}

#[test]
fn oversized_and_zip_bomb_shaped_archives_are_rejected() {
    assert_invalid_archive(&oversized_declared_entry(), "oversized entry");
    assert_invalid_archive(&oversized_declared_total(), "oversized declared total");
    assert_invalid_archive(&too_many_entries(), "too many entries");
    assert_invalid_archive(&zip64_huge_entry_count(), "zip64 inflated count");
}

#[test]
fn missing_resources_are_reported_with_names() {
    match open(&missing_artwork()) {
        Err(OpenError::MissingResource { name }) => {
            assert_eq!(name, "artwork.svg")
        }
        other => panic!("expected missing artwork.svg, got {other:?}"),
    }
    match open(&missing_manifest()) {
        Err(OpenError::MissingResource { name }) => {
            assert_eq!(name, "manifest.json")
        }
        other => panic!("expected missing manifest.json, got {other:?}"),
    }
    match open(&missing_reference()) {
        Err(OpenError::MissingResource { name }) => {
            assert_eq!(name, "references/photo.bin")
        }
        other => panic!("expected missing reference, got {other:?}"),
    }
}

#[test]
fn invalid_manifest_reports_every_issue_deterministically() {
    match open(&invalid_manifest()) {
        Err(OpenError::SchemaError { issues }) => {
            let locations: Vec<&str> = issues.iter().map(|issue| issue.location.as_str()).collect();
            assert!(
                locations.iter().any(|l| l.contains("document.uuid")),
                "uuid issue reported: {locations:?}"
            );
            assert!(
                locations.iter().any(|l| l.contains("canvas.units")),
                "units issue reported: {locations:?}"
            );
            assert!(
                locations.iter().any(|l| l.contains("ghost-layer")),
                "dangling layer issue reported: {locations:?}"
            );
            assert!(
                locations.iter().any(|l| l.contains("sha256")),
                "digest issue reported: {locations:?}"
            );
            let mut sorted = locations.clone();
            sorted.sort();
            let again = open(&invalid_manifest()).expect_err("must fail again");
            let OpenError::SchemaError {
                issues: issues_again,
            } = again
            else {
                panic!("schema error expected");
            };
            assert_eq!(issues, issues_again);
        }
        other => panic!("expected schema error, got {other:?}"),
    }
}

#[test]
fn dangling_manifest_record_is_a_deterministic_schema_error() {
    match open(&dangling_manifest_record()) {
        Err(OpenError::SchemaError { issues }) => {
            assert_eq!(issues.len(), 1);
            assert!(issues[0].location.contains("missing-in-svg"));
            assert!(issues[0].message.contains("artwork.svg"));
        }
        other => panic!("expected schema error, got {other:?}"),
    }
}

#[test]
fn reference_digest_mismatch_is_a_schema_error() {
    match open(&reference_digest_mismatch()) {
        Err(OpenError::SchemaError { issues }) => {
            assert!(
                issues.iter().any(|issue| issue.location.contains("sha256")),
                "{issues:?}"
            );
        }
        other => panic!("expected schema error, got {other:?}"),
    }
}

#[test]
fn duplicate_managed_ids_are_an_svg_error() {
    match open(&duplicate_ids()) {
        Err(OpenError::SvgError { message }) => {
            assert!(message.contains("duplicate"), "{message}");
        }
        other => panic!("expected svg error, got {other:?}"),
    }
}

#[test]
fn extra_svg_managed_id_is_a_warning_not_an_error() {
    let document = open_current(&extra_svg_managed_id());
    assert!(document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::ExtraManagedId));
}

#[test]
fn viewbox_mismatch_warns_and_adopts_the_svg_value() {
    let document = open_current(&viewbox_mismatch());
    assert!(document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::ViewBoxMismatch));
    assert_eq!(document.manifest.canvas.view_box.width, 100.0);
    assert_eq!(document.manifest.canvas.view_box.height, 100.0);

    let serialized = serialize(&document).expect("serialize");
    let reopened = open_current(&serialized);
    assert!(!reopened
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::ViewBoxMismatch));
}

#[test]
fn unreadable_preview_is_dropped_with_a_warning() {
    let document = open_current(&bad_preview());
    assert!(document.preview.is_none());
    assert!(document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::PreviewIgnored));
}

#[test]
fn valid_preview_is_kept_and_unlisted_reference_warns() {
    let document = open_current(&realistic_nested());
    let png = document.preview.as_deref().expect("preview kept");
    assert!(png.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]));
    assert_eq!(document.references[REFERENCE_NAME], REFERENCE_BYTES);

    let document = open_current(&unlisted_reference());
    assert!(document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::ReferenceUnlisted));
}

#[test]
fn references_directory_entry_is_accepted() {
    let document = open_current(&references_directory_entry());
    assert!(document.references.is_empty());
}

#[test]
fn preview_ignored_is_stable_across_saves() {
    let document = open_current(&bad_preview());
    let serialized = serialize(&document).expect("serialize");
    let needle = b"preview.png";
    assert!(
        !serialized
            .windows(needle.len())
            .any(|window| window == needle),
        "preview.png must not be written when the preview was dropped"
    );
}

#[test]
fn tiny_inputs_are_invalid_archives_not_panics() {
    for bytes in [
        Vec::new(),
        vec![0x50],
        vec![0x50, 0x4B],
        vec![0x50, 0x4B, 0x03],
        vec![0x00; 21],
    ] {
        assert_invalid_archive(&bytes, "tiny input must not panic");
    }
}

#[test]
fn duplicate_references_directory_entries_are_rejected() {
    let bytes = raw_zip(&[
        RawEntry {
            name: MANIFEST_ENTRY,
            data: b"{}",
            unix_mode: None,
            declared_uncompressed: None,
        },
        RawEntry {
            name: "references/",
            data: b"",
            unix_mode: Some(0o040_755),
            declared_uncompressed: None,
        },
        RawEntry {
            name: "references/",
            data: b"",
            unix_mode: Some(0o040_755),
            declared_uncompressed: None,
        },
    ]);
    assert_invalid_archive(&bytes, "duplicate references/ directory");
}

#[test]
fn truncated_png_preview_is_dropped_with_a_warning() {
    let mut truncated = vec![0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0];
    truncated.extend_from_slice(b"IHDR");
    let manifest = minimal_manifest();
    let json = serde_json::to_string_pretty(&manifest).expect("manifest serializes");
    let bytes = build_container(&json, MINIMAL_ARTWORK, Some(&truncated), &BTreeMap::new());
    let document = open_current(&bytes);
    assert!(document.preview.is_none());
    assert!(document
        .warnings
        .iter()
        .any(|warning| warning.code == WarningCode::PreviewIgnored));
}

#[test]
fn out_of_range_format_version_is_a_schema_error() {
    let manifest = minimal_manifest();
    let mut value = serde_json::to_value(&manifest).expect("manifest serializes");
    value["format"]["version"] = serde_json::json!(4_294_967_296u64);
    let json = serde_json::to_string_pretty(&value).expect("serializes");
    match open(&build_container(
        &json,
        MINIMAL_ARTWORK,
        None,
        &BTreeMap::new(),
    )) {
        Err(OpenError::SchemaError { issues }) => {
            assert!(issues
                .iter()
                .any(|issue| issue.location.contains("format.version")));
        }
        other => panic!("expected schema error for u32-overflow version, got {other:?}"),
    }
}

#[test]
fn open_result_reports_its_mode() {
    let current = open(&minimal_valid()).expect("minimal opens");
    assert_eq!(current.mode(), crate::format::error::OpenMode::ReadWrite);
    let future = open(&unknown_future_version()).expect("future opens");
    assert_eq!(future.mode(), crate::format::error::OpenMode::ReadOnly);
}

#[test]
fn comment_artwork_opens_and_round_trips() {
    let artwork = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <!--a comment between elements-->
  <g data-nosvg-id="layer-1" id="l1"/>
</svg>"#;
    let manifest = minimal_manifest();
    let json = serde_json::to_string_pretty(&manifest).expect("manifest serializes");
    let bytes = build_container(&json, artwork, None, &BTreeMap::new());
    let document = open_current(&bytes);
    assert!(document
        .artwork
        .contains("<!--a comment between elements-->"));
    let serialized = serialize(&document).expect("serialize");
    let reopened = open_current(&serialized);
    assert_eq!(reopened.artwork, document.artwork);
}
