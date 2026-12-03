use super::parse::parse_view_box;
use super::*;
use crate::format::error::OpenError;

fn parse(xml: &str) -> Artwork {
    parse_artwork(xml).expect("fixture artwork must parse")
}

#[test]
fn extracts_managed_ids_in_document_order() {
    let artwork = parse(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="wall"><path data-nosvg-id="door"/></g>
</svg>"#,
    );
    assert_eq!(artwork.managed_ids, vec!["wall", "door"]);
    assert_eq!(
        artwork.root_view_box,
        Some(ViewBox {
            min_x: 0.0,
            min_y: 0.0,
            width: 100.0,
            height: 100.0,
        })
    );
}

#[test]
fn rejects_duplicate_managed_ids() {
    let result = parse_artwork(
        r#"<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="a"/><g data-nosvg-id="a"/></svg>"#,
    );
    assert!(matches!(result, Err(OpenError::SvgError { .. })));
}

#[test]
fn rejects_non_svg_root() {
    assert!(parse_artwork("<html/>").is_err());
    assert!(parse_artwork(r#"<svg xmlns="http://wrong"/>"#).is_err());
}

#[test]
fn rejects_dtd_and_entities() {
    let result = parse_artwork(
        r#"<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"><g>&x;</g></svg>"#,
    );
    assert!(matches!(result, Err(OpenError::SvgError { .. })));
}

#[test]
fn rejects_active_content_in_artwork() {
    let svg = |inner: &str| format!(r#"<svg xmlns="http://www.w3.org/2000/svg">{inner}</svg>"#);
    assert!(parse_artwork(&svg(r#"<script>alert(1)</script>"#)).is_err());
    assert!(parse_artwork(&svg(
        r#"<g onclick="steal()"><rect width="1" height="1"/></g>"#
    ))
    .is_err());
    assert!(parse_artwork(&svg(
        r#"<a xlink:href="javascript:alert(1)"><rect width="1" height="1"/></a>"#
    ))
    .is_err());
    assert!(parse_artwork(&svg(r#"<foreignObject><div>hi</div></foreignObject>"#)).is_err());
    assert!(parse_artwork(&svg(r#"<style>@import url("http://evil/x");</style>"#)).is_err());
    assert!(parse_artwork(&svg(r#"<animate attributeName="x" from="0" to="10"/>"#)).is_err());
    assert!(parse_artwork(&svg(
        r#"<image href="http://evil/x.png" width="1" height="1"/>"#
    ))
    .is_err());
    assert!(parse_artwork(&svg(
        r#"<rect style="fill: url(http://evil/x)" width="1" height="1"/>"#
    ))
    .is_err());
}

#[test]
fn rejects_case_variant_active_content() {
    let svg = |inner: &str| format!(r#"<svg xmlns="http://www.w3.org/2000/svg">{inner}</svg>"#);
    for hostile in [
        r#"<SCRIPT>alert(1)</SCRIPT>"#,
        r#"<Script>alert(1)</Script>"#,
        r#"<FOREIGNOBJECT><div>hi</div></FOREIGNOBJECT>"#,
        r#"<STYLE>.x{fill:red}</STYLE>"#,
        r#"<ANIMATE attributename="x" from="0" to="1"/>"#,
        r##"<A xlink:href="#x"><rect width="1" height="1"/></A>"##,
        r#"<SET attributename="x" to="1"/>"#,
        r#"<g ONCLICK="steal()"><rect width="1" height="1"/></g>"#,
        r#"<g OnFocus="steal()"><rect width="1" height="1"/></g>"#,
    ] {
        assert!(
            parse_artwork(&svg(hostile)).is_err(),
            "case variant must be rejected: {hostile}"
        );
    }
}

#[test]
fn embedded_image_policy_matches_the_browser_sanitizer() {
    let svg = |inner: &str| format!(r#"<svg xmlns="http://www.w3.org/2000/svg">{inner}</svg>"#);
    assert!(parse_artwork(&svg(
        r#"<image href="data:image/png;base64,iVBORw0KGgo=" width="1" height="1"/>"#
    ))
    .is_ok());
    assert!(parse_artwork(&svg(
        r#"<image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" width="1" height="1"/>"#
    ))
    .is_err());
    assert!(parse_artwork(&svg(
        r#"<rect cursor="url(https://evil.example/cur)" width="1" height="1"/>"#
    ))
    .is_err());
}

#[test]
fn rejects_external_font_reference_on_non_reference_attributes() {
    let svg = |inner: &str| format!(r#"<svg xmlns="http://www.w3.org/2000/svg">{inner}</svg>"#);
    assert!(parse_artwork(&svg(
        r#"<text font-family="url(http://evil.example/font.woff)">x</text>"#
    ))
    .is_err());
    assert!(parse_artwork(&svg(r#"<text font-family="sans-serif">y</text>"#)).is_ok());
}

#[test]
fn accepts_safe_artwork_with_local_references() {
    let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g"/></defs><rect width="10" height="10" fill="url(#g)"/><text x="1" y="1">ok</text></svg>"#;
    assert!(parse_artwork(xml).is_ok());
}

#[test]
fn clean_export_validation_rejects_private_metadata() {
    let svg = r#"<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="layer"/><metadata>private</metadata></svg>"#;
    assert!(validate_clean_svg(svg).is_err());
    assert!(validate_clean_svg(
        r#"<svg xmlns="http://www.w3.org/2000/svg"><!-- private --><rect/></svg>"#
    )
    .is_err());
}

#[test]
fn canonical_output_is_stable_and_round_trips() {
    let xml = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g id="b" data-nosvg-id="l1" class="c"><rect width="10" height="10" fill="red"/></g></svg>"#;
    let first = parse(xml);
    let second = parse(&first.canonical);
    assert_eq!(first.canonical, second.canonical);
    assert_eq!(first.managed_ids, second.managed_ids);
    assert!(first.canonical.contains("data-nosvg-id=\"l1\""));
    assert!(first.canonical.contains("class=\"c\""));
}

#[test]
fn mixed_content_text_is_preserved_verbatim() {
    let xml = r#"<svg xmlns="http://www.w3.org/2000/svg"><text x="1">a &amp; b <tspan>c</tspan></text></svg>"#;
    let artwork = parse(xml);
    assert!(artwork.canonical.contains("a &amp; b <tspan>c</tspan>"));
}

#[test]
fn namespace_prefixes_are_round_tripped() {
    let xml = r##"<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#s"/></svg>"##;
    let artwork = parse(xml);
    assert!(artwork
        .canonical
        .contains("xmlns:xlink=\"http://www.w3.org/1999/xlink\""));
    assert!(artwork.canonical.contains("xlink:href=\"#s\""));
}

#[test]
fn viewbox_validation_errors() {
    assert!(parse_view_box("0 0 10").is_err());
    assert!(parse_view_box("0 0 -10 10").is_err());
}

#[test]
fn whitespace_only_text_does_not_break_determinism() {
    let minified =
        r#"<svg xmlns="http://www.w3.org/2000/svg"><g><rect width="10" height="10"/></g></svg>"#;
    let pretty = "<svg xmlns=\"http://www.w3.org/2000/svg\">\n  <g>\n    <rect width=\"10\" height=\"10\"/>\n  </g>\n</svg>";
    let first = parse(minified);
    let second = parse(pretty);
    assert_eq!(
        first.canonical, second.canonical,
        "minified and pretty inputs must canonicalize identically"
    );
}

#[test]
fn comments_between_elements_are_preserved_without_panic() {
    let artwork = parse(
        r#"<svg xmlns="http://www.w3.org/2000/svg"><!--hello--><g><rect width="1" height="1"/></g></svg>"#,
    );
    assert!(artwork.canonical.contains("<!--hello-->"));
    let again = parse(&artwork.canonical);
    assert_eq!(artwork.canonical, again.canonical);
}

#[test]
fn processing_instructions_are_dropped() {
    let artwork = parse(
        r#"<svg xmlns="http://www.w3.org/2000/svg"><?mypi data?><g><rect width="1" height="1"/></g></svg>"#,
    );
    assert!(!artwork.canonical.contains("mypi"));
}

#[test]
fn deeply_nested_elements_are_rejected() {
    let depth = crate::format::MAX_XML_DEPTH + 10;
    let mut xml = String::from(r#"<svg xmlns="http://www.w3.org/2000/svg">"#);
    for _ in 0..depth {
        xml.push_str("<g>");
    }
    xml.push_str(r#"<rect width="1" height="1"/>"#);
    for _ in 0..depth {
        xml.push_str("</g>");
    }
    xml.push_str("</svg>");
    let result = parse_artwork(&xml);
    assert!(
        matches!(result, Err(OpenError::SvgError { .. })),
        "nesting beyond MAX_XML_DEPTH must be an SvgError, got {result:?}"
    );
}
