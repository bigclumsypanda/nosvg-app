use nosvg_lib::format::document::{open, serialize, NoSvgDocument, OpenResult};
use nosvg_lib::format::error::{OpenMode, WarningCode};
use nosvg_lib::format::fixtures;
use nosvg_lib::format::svg::parse_artwork;

fn current(bytes: &[u8]) -> NoSvgDocument {
    match open(bytes).expect("fixture should open") {
        OpenResult::Current(document) => document,
        OpenResult::FutureVersion { .. } => panic!("expected a current document"),
    }
}

#[test]
fn realistic_document_is_byte_stable_across_round_trips() {
    let document = current(&fixtures::realistic_nested());
    let first = serialize(&document).expect("serialize fixture");
    let reopened = current(&first);
    let second = serialize(&reopened).expect("serialize reopened fixture");

    assert_eq!(
        first, second,
        "canonical serialization must be deterministic"
    );
    assert_eq!(document.manifest, reopened.manifest);
    assert_eq!(document.artwork, reopened.artwork);
    assert_eq!(document.preview, reopened.preview);
    assert_eq!(document.references, reopened.references);
}

#[test]
fn migrations_and_future_versions_have_non_destructive_modes() {
    let migrated = open(&fixtures::old_version_migration()).expect("old fixture opens");
    assert_eq!(migrated.mode(), OpenMode::ReadWrite);
    match migrated {
        OpenResult::Current(document) => {
            assert_eq!(document.version, 1);
            assert!(document
                .warnings
                .iter()
                .any(|warning| warning.code == WarningCode::FormatMigrated));
        }
        OpenResult::FutureVersion { .. } => panic!("old version must migrate in memory"),
    }

    let future = open(&fixtures::unknown_future_version()).expect("future fixture opens");
    assert_eq!(future.mode(), OpenMode::ReadOnly);
    match future {
        OpenResult::FutureVersion {
            version, warnings, ..
        } => {
            assert_eq!(version, 99);
            assert!(warnings
                .iter()
                .any(|warning| warning.code == WarningCode::FutureVersionReadOnly));
        }
        OpenResult::Current(_) => panic!("future version must not be downgraded"),
    }
}

#[test]
fn hostile_or_malformed_inputs_never_become_trusted_artwork() {
    for bytes in [
        fixtures::traversal_path(),
        fixtures::absolute_path(),
        fixtures::backslash_path(),
        fixtures::duplicate_ids(),
        fixtures::invalid_manifest(),
    ] {
        assert!(open(&bytes).is_err(), "hostile fixture unexpectedly opened");
    }

    let hostile_svg = r#"<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>"#;
    assert!(parse_artwork(hostile_svg).is_err());
}
