use nosvg_lib::format::container::{read_container, write_container, ContainerEntries};
use nosvg_lib::format::fixtures;
use nosvg_lib::format::svg::parse_artwork;
use proptest::prelude::*;

const GENERATED_CASES: u32 = 64;
const MAX_GENERATED_BYTES: usize = 4096;
const GENERATED_SEED: u64 = 20260906;

proptest! {
    #![proptest_config(ProptestConfig {
        cases: GENERATED_CASES,
        max_shrink_iters: 64,
        failure_persistence: None,
        rng_seed: proptest::test_runner::RngSeed::Fixed(GENERATED_SEED),
        .. ProptestConfig::default()
    })]

    #[test]
    fn arbitrary_svg_bytes_never_panic_and_valid_outputs_are_inert(
        bytes in prop::collection::vec(any::<u8>(), 0..=MAX_GENERATED_BYTES)
    ) {
        let candidate = String::from_utf8_lossy(&bytes).into_owned();
        let result = std::panic::catch_unwind(|| parse_artwork(&candidate));
        prop_assert!(result.is_ok(), "parse_artwork panicked for {} bytes", bytes.len());

        if let Ok(Ok(artwork)) = result {
            assert_no_active_constructs(&artwork.canonical);
            let reparsed = parse_artwork(&artwork.canonical);
            prop_assert!(reparsed.is_ok(), "canonical SVG must parse again");
            prop_assert_eq!(artwork.canonical, reparsed.unwrap().canonical);
        }
    }

    #[test]
    fn supported_generated_svg_round_trips(
        values in prop::collection::vec(any::<u8>(), 0..=32)
    ) {
        let artwork = generated_safe_svg(&values);
        let parsed = parse_artwork(&artwork).expect("generated SVG must be supported");
        let reparsed = parse_artwork(&parsed.canonical).expect("canonical SVG must parse");

        prop_assert_eq!(parsed.canonical, reparsed.canonical);
        prop_assert_eq!(parsed.managed_ids.len(), values.len());
    }

    #[test]
    fn arbitrary_container_bytes_never_panic(
        bytes in prop::collection::vec(any::<u8>(), 0..=MAX_GENERATED_BYTES)
    ) {
        let result = std::panic::catch_unwind(|| read_container(&bytes));
        prop_assert!(result.is_ok(), "read_container panicked for {} bytes", bytes.len());
    }

    #[test]
    fn generated_references_and_preview_round_trip_deterministically(
        references in prop::collection::btree_map(
            reference_name(),
            prop::collection::vec(any::<u8>(), 0..=32),
            0..=8,
        ),
        preview in prop::option::of(prop::collection::vec(any::<u8>(), 0..=32)),
    ) {
        let entries = ContainerEntries {
            manifest: "{}".to_string(),
            artwork: fixtures::MINIMAL_ARTWORK.to_string(),
            preview,
            references,
        };
        let bytes = write_container(&entries).expect("generated entries must serialize");
        let reopened = read_container(&bytes).expect("serialized entries must reopen");
        let again = write_container(&reopened).expect("reopened entries must serialize");

        prop_assert_eq!(reopened, entries);
        prop_assert_eq!(again, bytes);
    }
}

#[test]
fn adversarial_container_corpus_is_rejected_at_the_container_boundary() {
    let corpus = [
        fixtures::malformed_archive(),
        fixtures::truncated_archive(),
        fixtures::traversal_path(),
        fixtures::absolute_path(),
        fixtures::backslash_path(),
        fixtures::dot_segment(),
        fixtures::deep_reference(),
        fixtures::uppercase_reference(),
        fixtures::unknown_entry(),
        fixtures::duplicate_entries(),
        fixtures::symlink_entry(),
        fixtures::device_entry(),
        fixtures::oversized_declared_entry(),
        fixtures::oversized_declared_total(),
        fixtures::too_many_entries(),
        fixtures::zip64_huge_entry_count(),
    ];

    for bytes in corpus {
        assert!(
            read_container(&bytes).is_err(),
            "hostile container unexpectedly opened"
        );
    }
}

#[test]
fn adversarial_svg_corpus_is_rejected_by_the_native_active_content_gate() {
    let corpus = [
        r#"<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><g onclick="steal()"/></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><a href="javascript:alert(1)"/></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/x.png"/></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div/></foreignObject></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><style>@import url("https://evil.example/x")</style></svg>"#,
        r#"<svg xmlns="http://www.w3.org/2000/svg"><animate attributeName="x" to="1"/></svg>"#,
    ];

    for artwork in corpus {
        assert!(
            parse_artwork(artwork).is_err(),
            "hostile SVG unexpectedly opened: {artwork}"
        );
    }
}

fn reference_name() -> impl Strategy<Value = String> {
    prop::string::string_regex(r"[a-z][a-z0-9._-]{0,8}").expect("reference name regex is valid")
}

fn generated_safe_svg(values: &[u8]) -> String {
    let mut layers = String::new();
    for (index, value) in values.iter().enumerate() {
        layers.push_str(&format!(
            r#"<g data-nosvg-id="layer-{index}" id="layer-{index}"><rect x="{index}" y="{value}" width="1" height="1"/></g>"#
        ));
    }
    format!(r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{layers}</svg>"#)
}

fn assert_no_active_constructs(canonical: &str) {
    const FORBIDDEN_ELEMENTS: &[&str] = &[
        "script",
        "foreignobject",
        "style",
        "a",
        "animate",
        "animatetransform",
        "animatemotion",
        "set",
        "discard",
        "feimage",
    ];

    let document = roxmltree::Document::parse(canonical).expect("canonical SVG must be XML");
    for node in document.descendants().filter(|node| node.is_element()) {
        let element_name = node.tag_name().name().to_ascii_lowercase();
        assert!(
            !FORBIDDEN_ELEMENTS.contains(&element_name.as_str()),
            "canonical SVG contains forbidden element <{}>",
            node.tag_name().name()
        );

        for attribute in node.attributes() {
            let attribute_name = attribute.name().to_ascii_lowercase();
            assert!(
                !(attribute_name.len() > 2 && attribute_name.starts_with("on")),
                "canonical SVG contains event handler attribute {}",
                attribute.name()
            );

            let attribute_value = attribute.value().to_ascii_lowercase();
            assert!(!attribute_value.contains("javascript:"));
            assert!(!attribute_value.contains("http://"));
            assert!(!attribute_value.contains("https://"));
            assert!(!attribute_value.contains("file://"));
            assert!(!attribute_value.contains("ftp://"));
            assert!(!attribute_value.contains("ws://"));
            assert!(!attribute_value.contains("wss://"));
            assert!(!attribute_value.contains("blob:"));
            assert!(
                !has_non_image_data_url(&attribute_value),
                "canonical SVG contains non-image data: URL in {}",
                attribute.name()
            );
            assert!(
                !has_non_local_url_reference(&attribute_value),
                "canonical SVG contains non-local url() reference in {}",
                attribute.name()
            );

            if attribute_name == "style" {
                assert!(!attribute_value.contains("expression("));
                assert!(!attribute_value.contains("@import"));
                assert!(!attribute_value.contains("-moz-binding"));
            }
        }
    }
}

// Mirrors the TypeScript `data:(?!image/)` check; roxmltree does not visit `xmlns` declarations as attributes.
fn has_non_image_data_url(value: &str) -> bool {
    let mut rest = value;
    while let Some(position) = rest.find("data:") {
        if !rest[position..].starts_with("data:image/") {
            return true;
        }
        rest = &rest[position + "data:".len()..];
    }
    false
}

fn has_non_local_url_reference(value: &str) -> bool {
    let mut rest = value;
    while let Some(position) = rest.find("url(") {
        let after = &rest[position + "url(".len()..];
        let trimmed = after.trim_start().trim_start_matches(['"', '\'']);
        if !trimmed.starts_with('#') {
            return true;
        }
        rest = after;
    }
    false
}
