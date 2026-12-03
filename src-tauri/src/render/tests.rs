use serde::Deserialize;
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::time::Instant;

use super::geometry::{
    parse_color, parse_preserve_aspect_ratio, Align, AxisAlign, PreserveAspectRatio,
};
use super::raster::paint_pixmap;
use super::types::*;
use super::*;

const FIXTURE_MANIFEST: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fixtures/rendering/manifest.json"
));

#[derive(Debug, Deserialize)]
struct FixtureManifest {
    #[serde(rename = "engineCompatibilityKey")]
    engine_compatibility_key: String,
    comparison: ComparisonThresholds,
    fixtures: Vec<RenderFixtureDefinition>,
}

#[derive(Debug, Deserialize)]
struct ComparisonThresholds {
    #[serde(rename = "meanAbsChannelBudget")]
    mean_abs_channel_budget: f64,
    #[serde(rename = "meanLumaBudget")]
    mean_luma_budget: f64,
    #[serde(rename = "maxChannelDelta")]
    max_channel_delta: u8,
    #[serde(rename = "changedPixelRatioBudget")]
    changed_pixel_ratio_budget: f64,
    #[serde(rename = "changedPixelDelta")]
    changed_pixel_delta: u8,
}

#[derive(Debug, Deserialize)]
struct RenderFixtureDefinition {
    id: String,
    file: String,
    baseline: String,
    width: u32,
    height: u32,
    #[serde(rename = "maxInputBytes")]
    max_input_bytes: usize,
    #[serde(rename = "maxPixels")]
    max_pixels: u64,
}

#[derive(Debug, PartialEq)]
struct PixelComparison {
    mean_abs_channel: f64,
    mean_luma: f64,
    max_channel_delta: u8,
    changed_pixel_ratio: f64,
}

fn request(svg: &str) -> RenderRequest {
    RenderRequest {
        sanitized: true,
        svg: svg.to_string(),
        revision: 7,
        width: Some(96),
        height: Some(96),
        scale: None,
        bounds: None,
        background: RenderBackground::Transparent,
        fonts: RenderFontConfig::default(),
        purpose: RenderPurpose::Test,
        job_id: None,
    }
}

const STATIC_FIXTURE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="paint"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>
    <pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="2" fill="#fff"/></pattern>
    <clipPath id="clip"><rect x="10" y="10" width="80" height="80" rx="8"/></clipPath>
    <mask id="mask"><rect width="100" height="100" fill="white"/><circle cx="50" cy="50" r="18" fill="black"/></mask>
    <filter id="soft"><feGaussianBlur stdDeviation="1"/></filter>
    <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z"/></marker>
  </defs>
  <g clip-path="url(#clip)" mask="url(#mask)">
    <rect width="100" height="100" fill="url(#paint)"/>
    <rect x="10" y="10" width="80" height="80" fill="url(#dots)" filter="url(#soft)"/>
    <path d="M15 80 L85 20" stroke="#000" marker-end="url(#arrow)"/>
    <text x="50" y="95" font-size="8" text-anchor="middle">baseline</text>
  </g>
</svg>"##;

fn mean_abs_channel_diff(a: &[u8], b: &[u8]) -> f64 {
    assert_eq!(a.len(), b.len(), "compared buffers must match");
    assert!(!a.is_empty(), "compared buffers must not be empty");
    let total: u64 = a
        .iter()
        .zip(b.iter())
        .map(|(x, y)| x.abs_diff(*y) as u64)
        .sum();
    total as f64 / a.len() as f64
}

fn fixture_manifest() -> FixtureManifest {
    serde_json::from_str(FIXTURE_MANIFEST).expect("render fixture manifest must be valid")
}

fn fixture_svg(file: &str) -> &'static str {
    match file {
        "small.svg" => include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../fixtures/rendering/small.svg"
        )),
        "medium.svg" => include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../fixtures/rendering/medium.svg"
        )),
        "large.svg" => include_str!(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../fixtures/rendering/large.svg"
        )),
        other => panic!("unknown render fixture file '{other}'"),
    }
}

fn fixture_baseline_path(relative: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../fixtures/rendering")
        .join(relative)
}

fn fixture_request(svg: &str, width: u32, height: u32) -> RenderRequest {
    let mut request = request(svg);
    request.width = Some(width);
    request.height = Some(height);
    request
}

fn decode_rgba(bytes: &[u8]) -> (u32, u32, Vec<u8>) {
    let mut decoder = png::Decoder::new(Cursor::new(bytes));
    decoder.set_transformations(png::Transformations::normalize_to_color8());
    let mut reader = decoder.read_info().expect("baseline PNG header");
    let mut buffer = vec![0; reader.output_buffer_size().expect("baseline PNG size")];
    let output = reader.next_frame(&mut buffer).expect("baseline PNG frame");
    assert_eq!(output.color_type, png::ColorType::Rgba);
    (
        output.width,
        output.height,
        buffer[..output.buffer_size()].to_vec(),
    )
}

fn compare_pixels(actual: &[u8], baseline: &[u8], changed_pixel_delta: u8) -> PixelComparison {
    assert_eq!(
        actual.len(),
        baseline.len(),
        "decoded PNG buffers must match"
    );
    assert_eq!(actual.len() % 4, 0, "decoded PNG must contain RGBA pixels");

    let mut channel_total = 0u64;
    let mut luma_total = 0.0;
    let mut max_channel_delta = 0u8;
    let mut changed_pixels = 0usize;
    for (actual_pixel, baseline_pixel) in actual.chunks_exact(4).zip(baseline.chunks_exact(4)) {
        let deltas = [
            actual_pixel[0].abs_diff(baseline_pixel[0]),
            actual_pixel[1].abs_diff(baseline_pixel[1]),
            actual_pixel[2].abs_diff(baseline_pixel[2]),
            actual_pixel[3].abs_diff(baseline_pixel[3]),
        ];
        let pixel_delta = *deltas.iter().max().expect("RGBA has channels");
        max_channel_delta = max_channel_delta.max(pixel_delta);
        channel_total += deltas.iter().map(|delta| u64::from(*delta)).sum::<u64>();
        let actual_luma = 0.2126 * f64::from(actual_pixel[0])
            + 0.7152 * f64::from(actual_pixel[1])
            + 0.0722 * f64::from(actual_pixel[2]);
        let baseline_luma = 0.2126 * f64::from(baseline_pixel[0])
            + 0.7152 * f64::from(baseline_pixel[1])
            + 0.0722 * f64::from(baseline_pixel[2]);
        luma_total += (actual_luma - baseline_luma).abs();
        if pixel_delta > changed_pixel_delta {
            changed_pixels += 1;
        }
    }

    let channel_count = actual.len() as f64;
    let pixel_count = (actual.len() / 4) as f64;
    PixelComparison {
        mean_abs_channel: channel_total as f64 / channel_count,
        mean_luma: luma_total / pixel_count,
        max_channel_delta,
        changed_pixel_ratio: changed_pixels as f64 / pixel_count,
    }
}

#[test]
fn repeated_render_is_deterministic_for_static_fixture() {
    let first = render_svg(&request(STATIC_FIXTURE)).expect("first render");
    let second = render_svg(&request(STATIC_FIXTURE)).expect("second render");
    assert_eq!(first, second);
    assert_eq!(&first.bytes[..8], b"\x89PNG\r\n\x1a\n");
}

#[test]
fn product_subset_baseline_renders_non_blank_with_font_warning() {
    let result = render_svg(&request(STATIC_FIXTURE)).expect("subset baseline");
    assert_eq!(&result.bytes[..8], b"\x89PNG\r\n\x1a\n");
    assert_eq!((result.width, result.height), (96, 96));
    assert_eq!(
        result.engine_compatibility_key,
        RENDER_ENGINE_COMPATIBILITY_KEY
    );
    assert!(
        result.bytes.len() > 2048,
        "baseline PNG suspiciously small ({} bytes): subset features may not have rasterized",
        result.bytes.len()
    );
    assert!(result
        .warnings
        .iter()
        .any(|warning| warning.code == RenderWarningCode::FontMissing));
}

#[test]
fn channel_difference_tolerance_math() {
    let a = vec![10u8, 20, 30, 255];
    assert_eq!(mean_abs_channel_diff(&a, &a), 0.0);
    let b = vec![12u8, 20, 30, 255];
    assert!((mean_abs_channel_diff(&a, &b) - 0.5).abs() < f64::EPSILON);
    let inverted: Vec<u8> = a.iter().map(|v| 255 - v).collect();
    assert!(mean_abs_channel_diff(&a, &inverted) > 2.0);
}

#[test]
fn representative_fixtures_match_canonical_png_baselines() {
    let manifest = fixture_manifest();
    assert_eq!(
        manifest.engine_compatibility_key,
        RENDER_ENGINE_COMPATIBILITY_KEY
    );
    let update_baselines = std::env::var_os("NOSVG_UPDATE_RENDER_BASELINES").is_some();

    for fixture in &manifest.fixtures {
        let svg = fixture_svg(&fixture.file);
        assert!(
            svg.len() <= fixture.max_input_bytes,
            "{} exceeds its bounded input budget",
            fixture.id
        );
        assert!(
            u64::from(fixture.width) * u64::from(fixture.height) <= fixture.max_pixels,
            "{} exceeds its bounded fixture pixel budget",
            fixture.id
        );

        let request = fixture_request(svg, fixture.width, fixture.height);
        let first = render_svg(&request).expect("fixture must render");
        let second = render_svg(&request).expect("fixture must render twice");
        assert_eq!(
            first.bytes, second.bytes,
            "{} is not deterministic",
            fixture.id
        );
        assert_eq!((first.width, first.height), (fixture.width, fixture.height));
        assert!(
            first
                .warnings
                .iter()
                .any(|warning| warning.code == RenderWarningCode::FontMissing),
            "{} must make missing-font behavior visible",
            fixture.id
        );

        let baseline_path = fixture_baseline_path(&fixture.baseline);
        if update_baselines {
            fs::create_dir_all(baseline_path.parent().expect("baseline directory"))
                .expect("create baseline directory");
            fs::write(&baseline_path, &first.bytes).expect("write canonical baseline");
            continue;
        }
        let baseline = fs::read(&baseline_path).unwrap_or_else(|error| {
            panic!(
                "missing canonical baseline {} ({error}); run NOSVG_UPDATE_RENDER_BASELINES=1 cargo test representative_fixtures_match_canonical_png_baselines",
                baseline_path.display()
            )
        });
        let (actual_width, actual_height, actual_pixels) = decode_rgba(&first.bytes);
        let (baseline_width, baseline_height, baseline_pixels) = decode_rgba(&baseline);
        assert_eq!(
            (actual_width, actual_height),
            (baseline_width, baseline_height)
        );
        let comparison = compare_pixels(
            &actual_pixels,
            &baseline_pixels,
            manifest.comparison.changed_pixel_delta,
        );
        assert!(
            comparison.mean_abs_channel <= manifest.comparison.mean_abs_channel_budget,
            "{} mean channel drift {:.3} exceeds {:.3}",
            fixture.id,
            comparison.mean_abs_channel,
            manifest.comparison.mean_abs_channel_budget
        );
        assert!(
            comparison.mean_luma <= manifest.comparison.mean_luma_budget,
            "{} mean luminance drift {:.3} exceeds {:.3}",
            fixture.id,
            comparison.mean_luma,
            manifest.comparison.mean_luma_budget
        );
        assert!(
            comparison.max_channel_delta <= manifest.comparison.max_channel_delta,
            "{} maximum channel drift {} exceeds {}",
            fixture.id,
            comparison.max_channel_delta,
            manifest.comparison.max_channel_delta
        );
        assert!(
            comparison.changed_pixel_ratio <= manifest.comparison.changed_pixel_ratio_budget,
            "{} changed-pixel ratio {:.4} exceeds {:.4}",
            fixture.id,
            comparison.changed_pixel_ratio,
            manifest.comparison.changed_pixel_ratio_budget
        );
    }
}

#[test]
fn large_fixture_refuses_unsafe_png_memory_before_allocation() {
    let large = fixture_manifest()
        .fixtures
        .into_iter()
        .find(|fixture| fixture.id == "large")
        .expect("large render fixture");
    let mut request = fixture_request(fixture_svg(&large.file), 8_192, 8_192);
    request.purpose = RenderPurpose::Test;
    let error = render_svg(&request).expect_err("large unsafe target must be refused");
    assert_eq!(error.code, RenderErrorCode::UnsafeDimensions);
    assert!(error.message.contains("bytes"));
}

#[test]
#[ignore = "explicit benchmark command; never part of the normal test gate"]
fn render_performance_baseline_reports_sequential_jobs() {
    let manifest = fixture_manifest();
    for fixture in &manifest.fixtures {
        let started = Instant::now();
        let result = render_svg(&fixture_request(
            fixture_svg(&fixture.file),
            fixture.width,
            fixture.height,
        ))
        .expect("fixture must render for the performance baseline");
        let elapsed_ms = started.elapsed().as_secs_f64() * 1_000.0;
        let estimated_peak_bytes = u64::from(fixture.width)
            .saturating_mul(u64::from(fixture.height))
            .saturating_mul(8)
            .saturating_add(1_024 * 1_024);
        println!(
            "NOSVG_RENDER_PERF {}",
            serde_json::json!({
                "fixture": fixture.id,
                "width": result.width,
                "height": result.height,
                "inputBytes": fixture_svg(&fixture.file).len(),
                "pngBytes": result.bytes.len(),
                "renderMs": elapsed_ms,
                "estimatedPeakBytes": estimated_peak_bytes,
                "engine": manifest.engine_compatibility_key,
            })
        );
    }
}

#[test]
fn parse_color_accepts_supported_hex_forms() {
    assert_eq!(parse_color("#abc"), parse_color("#aabbcc"));
    assert_eq!(parse_color("#abcd"), parse_color("#aabbccdd"));
    assert_eq!(parse_color(" #0F8 "), parse_color("#00ff88"));
    assert_eq!(parse_color("#A1b2C3"), parse_color("#a1B2c3"));
}

#[test]
fn parse_color_rejects_unsupported_values() {
    for value in [
        "",
        "fff",
        "#12",
        "#12345",
        "#1234567",
        "#ggg",
        "red",
        "rgb(1, 2, 3)",
    ] {
        assert!(
            parse_color(value).is_none(),
            "unexpectedly accepted {value:?}"
        );
    }
}

#[test]
fn parse_preserve_aspect_ratio_handles_defaults_modes_and_alignment() {
    assert!(matches!(
        parse_preserve_aspect_ratio(None),
        PreserveAspectRatio::Meet(Align {
            x: AxisAlign::Mid,
            y: AxisAlign::Mid
        })
    ));
    assert!(matches!(
        parse_preserve_aspect_ratio(Some("none slice")),
        PreserveAspectRatio::None
    ));
    assert!(matches!(
        parse_preserve_aspect_ratio(Some("xMinYMax slice")),
        PreserveAspectRatio::Slice(Align {
            x: AxisAlign::Min,
            y: AxisAlign::Max
        })
    ));
    assert!(matches!(
        parse_preserve_aspect_ratio(Some("xMaxYMin")),
        PreserveAspectRatio::Meet(Align {
            x: AxisAlign::Max,
            y: AxisAlign::Min
        })
    ));
}

#[test]
fn parse_preserve_aspect_ratio_falls_back_for_unknown_alignment() {
    assert!(matches!(
        parse_preserve_aspect_ratio(Some("unknown slice")),
        PreserveAspectRatio::Slice(Align {
            x: AxisAlign::Mid,
            y: AxisAlign::Mid
        })
    ));
}

#[test]
fn rejects_unsanitized_input_before_parsing() {
    let mut input = request("<svg/>");
    input.sanitized = false;
    let error = render_svg(&input).expect_err("unsanitized input must be rejected");
    assert_eq!(error.code, RenderErrorCode::InputNotSanitized);
}

#[test]
fn refuses_oversized_target_before_pixmap_allocation() {
    let mut input = request(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><rect width=\"1\" height=\"1\"/></svg>",
    );
    input.width = Some(MAX_RENDER_DIMENSION + 1);
    input.height = Some(1);
    let error = render_svg(&input).expect_err("oversized target must be rejected");
    assert_eq!(error.code, RenderErrorCode::UnsafeDimensions);
}

#[test]
fn refuses_pixel_count_overflow_before_pixmap_allocation() {
    let mut input = request(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><rect width=\"1\" height=\"1\"/></svg>",
    );
    input.width = Some(12_000);
    input.height = Some(6_000);
    let error = render_svg(&input).expect_err("pixel overflow must be rejected");
    assert_eq!(error.code, RenderErrorCode::UnsafeDimensions);
    assert!(error.message.contains("pixels"));
}

#[test]
fn refuses_memory_estimate_overflow_before_pixmap_allocation() {
    let mut input = request(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><rect width=\"1\" height=\"1\"/></svg>",
    );
    input.width = Some(3_000);
    input.height = Some(3_000);
    input.purpose = RenderPurpose::Thumbnail;
    let error = render_svg(&input).expect_err("memory overflow must be rejected");
    assert_eq!(error.code, RenderErrorCode::UnsafeDimensions);
    assert!(error.message.contains("bytes"));
}

#[test]
fn per_purpose_limits_apply_to_the_same_dimensions() {
    let svg =
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><rect width=\"1\" height=\"1\"/></svg>";
    let mut thumbnail = request(svg);
    thumbnail.width = Some(4_097);
    thumbnail.height = Some(16);
    thumbnail.purpose = RenderPurpose::Thumbnail;
    assert_eq!(
        render_svg(&thumbnail)
            .expect_err("thumbnail over its dimension cap must be rejected")
            .code,
        RenderErrorCode::UnsafeDimensions
    );
    let mut export = request(svg);
    export.width = Some(4_097);
    export.height = Some(16);
    let result = render_svg(&export).expect("export within budget renders");
    assert_eq!((result.width, result.height), (4_097, 16));
}

#[test]
fn refuses_scale_derived_oversize_before_pixmap_allocation() {
    let mut input = request(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><rect width=\"1\" height=\"1\"/></svg>",
    );
    input.width = None;
    input.height = None;
    input.scale = Some(20_000.0);
    let error = render_svg(&input).expect_err("scale-derived oversize must be rejected");
    assert_eq!(error.code, RenderErrorCode::UnsafeDimensions);
}

#[test]
fn reports_missing_fonts_and_resources_without_fetching() {
    let input = request(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text font-family="NoSuchFont" x="1" y="5">x</text><image href="https://example.invalid/a.png" width="1" height="1"/></svg>"#,
    );
    let result = render_svg(&input).expect("resource absence is a warning");
    assert!(result
        .warnings
        .iter()
        .any(|warning| warning.code == RenderWarningCode::FontMissing));
    assert!(result
        .warnings
        .iter()
        .any(|warning| warning.code == RenderWarningCode::ResourceMissing));
}

#[test]
fn selected_bounds_change_output_dimensions() {
    let mut input = request(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\"><rect width=\"100\" height=\"100\"/></svg>",
    );
    input.width = None;
    input.height = None;
    input.bounds = Some(RenderBounds {
        x: 10.0,
        y: 20.0,
        width: 30.0,
        height: 40.0,
    });
    let result = render_svg(&input).expect("selected render");
    assert_eq!((result.width, result.height), (30, 40));
}

#[test]
fn cancellation_state_is_one_shot_and_ignores_jobs_without_ids() {
    let state = RenderCancellationState::default();
    assert!(!state.take_cancelled(None));
    assert!(!state.take_cancelled(Some("job-1")));

    state.cancel("job-1".to_string());
    assert!(state.take_cancelled(Some("job-1")));
    assert!(!state.take_cancelled(Some("job-1")));
}

#[test]
fn cancellation_state_stays_bounded_under_spam_with_never_rendered_ids() {
    let state = RenderCancellationState::default();
    for index in 0..(MAX_CANCELLED_JOBS + 512) {
        state.cancel(format!("spam-{index}"));
    }
    let len = state
        .cancelled_jobs
        .lock()
        .unwrap_or_else(|error| error.into_inner())
        .len();
    assert!(
        len <= MAX_CANCELLED_JOBS,
        "cancelled set must stay bounded, saw {len}"
    );

    state.cancel("live-job".to_string());
    assert!(state.take_cancelled(Some("live-job")));
}

const ALPHA_FIXTURE: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" width="4" height="2"><rect x="0" y="0" width="2" height="2" fill="#ff0000"/></svg>"##;

fn alpha_fixture_tree() -> usvg::Tree {
    usvg::Tree::from_str(ALPHA_FIXTURE, &usvg::Options::default())
        .expect("alpha fixture must parse")
}

fn pixel(data: &[u8], width: u32, x: u32, y: u32) -> (u8, u8, u8, u8) {
    let offset = ((y * width + x) * 4) as usize;
    (
        data[offset],
        data[offset + 1],
        data[offset + 2],
        data[offset + 3],
    )
}

#[test]
fn transparent_render_preserves_alpha_and_never_paints_a_checkerboard() {
    let tree = alpha_fixture_tree();
    let pixmap = paint_pixmap(
        &tree,
        resvg::tiny_skia::Transform::identity(),
        4,
        2,
        &RenderBackground::Transparent,
        &[],
    )
    .expect("transparent paint");

    assert_eq!((pixmap.width(), pixmap.height()), (4, 2));
    let data = pixmap.data();
    assert_eq!(pixel(data, 4, 0, 0), (255, 0, 0, 255));
    assert_eq!(pixel(data, 4, 1, 1), (255, 0, 0, 255));
    assert_eq!(pixel(data, 4, 2, 0), (0, 0, 0, 0));
    assert_eq!(pixel(data, 4, 3, 1), (0, 0, 0, 0));
    assert!(
        data.chunks_exact(4).any(|pixel| pixel[3] == 0),
        "transparent render must contain actual alpha"
    );
    assert!(
        data.chunks_exact(4).any(|pixel| pixel[3] == 255),
        "painted pixels must stay fully opaque"
    );
}

#[test]
fn solid_background_composites_without_mutating_the_svg_input() {
    let before = ALPHA_FIXTURE.to_string();
    let tree = alpha_fixture_tree();
    let pixmap = paint_pixmap(
        &tree,
        resvg::tiny_skia::Transform::identity(),
        4,
        2,
        &RenderBackground::Solid {
            color: "#00ff00".to_string(),
        },
        &[],
    )
    .expect("solid-background paint");

    assert_eq!(before, ALPHA_FIXTURE);

    let data = pixmap.data();
    assert_eq!(pixel(data, 4, 2, 0), (0, 255, 0, 255));
    assert_eq!(pixel(data, 4, 3, 1), (0, 255, 0, 255));
    assert_eq!(pixel(data, 4, 0, 0), (255, 0, 0, 255));
    assert_eq!(pixel(data, 4, 1, 1), (255, 0, 0, 255));
}

#[test]
fn cropped_selection_composites_background_only_inside_the_crop() {
    let tree = alpha_fixture_tree();
    let crop_empty = resvg::tiny_skia::Transform::from_row(1.0, 0.0, 0.0, 1.0, -2.0, 0.0);
    let pixmap = paint_pixmap(
        &tree,
        crop_empty,
        2,
        2,
        &RenderBackground::Solid {
            color: "#0000ff".to_string(),
        },
        &[],
    )
    .expect("cropped paint");
    let data = pixmap.data();
    for y in 0..2 {
        for x in 0..2 {
            assert_eq!(
                pixel(data, 2, x, y),
                (0, 0, 255, 255),
                "cropped empty region must be pure background at ({x},{y})"
            );
        }
    }
}

#[test]
fn bundled_fonts_arrive_as_base64_and_render_the_text() {
    use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};

    let font = include_bytes!("../../../public/fonts/Arimo-400.ttf");
    let json = serde_json::json!({
        "sanitized": true,
        "svg": r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><text x="4" y="30" font-family="Arimo" font-size="24">Hi</text></svg>"#,
        "width": 100,
        "height": 40,
        "fonts": { "loadSystemFonts": false, "bundledFonts": [BASE64_STANDARD.encode(font)] },
        "purpose": "test"
    });

    let request: RenderRequest =
        serde_json::from_value(json).expect("a base64 font payload must deserialize");
    let result = render_svg(&request).expect("text with its bundled face must render");

    assert_eq!(request.fonts.bundled_fonts[0].as_slice(), font.as_slice());
    assert!(!result
        .warnings
        .iter()
        .any(|warning| warning.code == RenderWarningCode::FontMissing));
    assert!(result.bytes.len() > 100);
}
