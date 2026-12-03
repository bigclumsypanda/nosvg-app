use std::io::Cursor;
use std::time::Instant;

use image::codecs::jpeg::JpegEncoder;
use image::{ImageEncoder, Rgba, RgbaImage};
use resvg::tiny_skia::{Pixmap, Transform};
use vtracer::CancelToken;

use super::analysis::VectorizeEngine;
use super::error::VectorizeError;
use super::graph::NO_REGION;
use super::source::SourceImage;
use super::types::{ShapeFit, TraceOptions, TraceResult};

pub(super) const CHARACTER: &str = include_str!("../../../fixtures/vectorize/character.svg");
pub(super) const SPRITE: &str = include_str!("../../../fixtures/vectorize/sprite.svg");
pub(super) const INKED: &str = include_str!("../../../fixtures/vectorize/inked.svg");
pub(super) const LINEART: &str = include_str!("../../../fixtures/vectorize/lineart.svg");

pub(super) fn rendered(svg: &str) -> RgbaImage {
    let tree = usvg::Tree::from_str(svg, &usvg::Options::default()).expect("fixture");
    let size = tree.size().to_int_size();
    let mut pixmap = Pixmap::new(size.width(), size.height()).expect("pixmap");

    resvg::render(&tree, Transform::identity(), &mut pixmap.as_mut());

    // tiny-skia keeps premultiplied pixels; the engine reads straight RGBA.
    RgbaImage::from_fn(size.width(), size.height(), |x, y| {
        let pixel = pixmap.pixel(x, y).expect("pixel").demultiply();

        Rgba([pixel.red(), pixel.green(), pixel.blue(), pixel.alpha()])
    })
}

pub(super) fn png(image: &RgbaImage) -> Vec<u8> {
    super::raster::encode_png(image).expect("png")
}

pub(super) fn trace(engine: &VectorizeEngine, key: &str, bytes: Vec<u8>) -> TraceResult {
    engine
        .analyze(key, || Ok(bytes), &CancelToken::new())
        .expect("trace")
}

fn luminance(hex: &str) -> u32 {
    let rgb = u32::from_str_radix(hex.trim_start_matches('#'), 16).expect("hex");

    ((rgb >> 16) & 255) * 299 + ((rgb >> 8) & 255) * 587 + (rgb & 255) * 114
}

#[test]
fn traces_a_character_deterministically_and_keeps_its_face() {
    let bytes = png(&rendered(CHARACTER));
    let first = trace(&VectorizeEngine::default(), "character", bytes.clone());
    let second = trace(&VectorizeEngine::default(), "character", bytes);

    assert_eq!(first, second);
    assert!(first.regions.len() <= 30, "{} regions", first.regions.len());

    let face_details = first
        .regions
        .iter()
        .filter(|region| !region.small && luminance(&region.color) < 120_000)
        .filter(|region| {
            region.bbox[0] > 110.0
                && region.bbox[0] + region.bbox[2] < 210.0
                && region.bbox[1] > 90.0
                && region.bbox[1] + region.bbox[3] < 175.0
        })
        .count();

    assert!(
        face_details >= 4,
        "{face_details} face details in {:?}",
        first.regions
    );
    assert!(first
        .regions
        .iter()
        .all(|region| first.geometry[&region.id].starts_with('M')));
}

#[test]
fn line_art_keeps_each_stroke_as_a_shape_of_its_own() {
    let engine = VectorizeEngine::default();
    let image = rendered(LINEART);
    let result = trace(&engine, "lineart", png(&image));
    let entry = engine.entry(&result.handle).expect("entry");

    let lines: Vec<_> = result
        .regions
        .iter()
        .filter(|region| !region.area)
        .collect();

    assert!((4..=8).contains(&lines.len()), "{:?}", result.regions);
    assert!(lines
        .iter()
        .all(|region| luminance(&region.color) < 60_000 && !region.background));
    assert!(lines.iter().any(|region| region.holes > 0));

    let areas: Vec<_> = result.regions.iter().filter(|region| region.area).collect();
    let lowest_line = lines.iter().map(|region| region.z).min().unwrap_or(0);

    assert!(
        areas.iter().filter(|region| !region.background).count() >= 2,
        "{areas:?}"
    );
    assert_eq!(areas.iter().filter(|region| region.background).count(), 1);
    assert!(areas.iter().all(|region| region.color == "#ffffff"
        && region.z < lowest_line
        && region.shows.as_deref() == Some("#ffffff")));

    assert!(
        lines.iter().filter(|region| region.same.is_some()).count() >= 2,
        "{:?}",
        result.regions
    );

    for region in result.regions.iter().filter(|region| !region.small) {
        let [x, y] = region.label_point;

        assert_eq!(
            entry.labels[(y as usize) * (image.width() as usize) + x as usize],
            region.z,
            "{}",
            region.id
        );
    }
}

#[test]
fn transparent_pixels_are_never_a_region() {
    let image = rendered(SPRITE);
    let engine = VectorizeEngine::default();
    let result = trace(&engine, "sprite", png(&image));
    let entry = engine.entry(&result.handle).expect("entry");
    let opaque = image.pixels().filter(|pixel| pixel[3] >= 128).count() as f64
        / f64::from(image.width() * image.height())
        * 100.0;
    let covered: f64 = result.regions.iter().map(|region| region.area_pct).sum();

    assert_eq!(entry.labels[0], NO_REGION);
    assert!(
        result.regions.iter().all(|region| region.bbox[2] < 90.0),
        "{:?}",
        result.regions
    );
    assert!(
        covered > 0.0 && covered <= opaque,
        "regions cover {covered}%, the sprite {opaque}%"
    );
}

#[test]
fn a_cancelled_job_stops() {
    let cancel = CancelToken::new();
    let engine = VectorizeEngine::default();
    let image = png(&rendered(INKED));
    let traced = trace(&engine, "inked-cancel", image.clone());

    cancel.cancel();

    assert_eq!(
        VectorizeEngine::default()
            .analyze("inked-cancel", || Ok(image.clone()), &cancel)
            .err(),
        Some(VectorizeError::Cancelled)
    );
    assert_eq!(
        engine.marks(&traced.handle, (None, None), &cancel).err(),
        Some(VectorizeError::Cancelled)
    );
    assert_eq!(
        engine.compare(&traced.handle, &image, true, &cancel).err(),
        Some(VectorizeError::Cancelled)
    );
}

#[test]
fn an_oversized_picture_is_refused_before_decoding() {
    let mut bytes = Vec::new();
    let mut encoder = png::Encoder::new(&mut bytes, 5000, 4000);
    encoder.set_color(png::ColorType::Grayscale);
    encoder.set_depth(png::BitDepth::One);
    encoder
        .write_header()
        .expect("header")
        .write_image_data(&vec![0u8; 625 * 4000])
        .expect("data");

    let refused = SourceImage::decode(&bytes).expect_err("refused");

    assert!(
        matches!(refused, VectorizeError::Input(ref message) if message.contains("megapixels")),
        "{refused:?}"
    );
}

#[test]
fn marks_and_comparison_stay_within_their_bounds() {
    let image = rendered(CHARACTER);
    let engine = VectorizeEngine::default();
    let result = trace(&engine, "character", png(&image));
    let marks = engine
        .marks(&result.handle, (None, None), &CancelToken::new())
        .expect("marks");
    let eye = result
        .regions
        .iter()
        .filter(|region| !region.small)
        .min_by(|a, b| a.area_pct.total_cmp(&b.area_pct))
        .expect("region");
    let crop = engine
        .marks(&result.handle, (Some(eye.bbox), None), &CancelToken::new())
        .expect("crop");
    let compared = engine
        .compare(&result.handle, &png(&image), false, &CancelToken::new())
        .expect("compare");

    for picture in [&marks, &crop] {
        let decoded = image::load_from_memory(picture).expect("png");

        assert!(decoded.width().max(decoded.height()) <= super::limits::PREVIEW_MAX_SIDE);
    }

    assert!(
        compared.ssim > 0.999,
        "identical input scored {}",
        compared.ssim
    );
    assert!(compared.worst.len() <= super::limits::WORST_REGIONS);
    assert!(engine
        .marks("character:unknown", (None, None), &CancelToken::new())
        .is_err());

    let mut huge = Vec::new();
    let mut encoder = png::Encoder::new(&mut huge, 10_000, 10_000);
    encoder.set_color(png::ColorType::Grayscale);
    encoder.set_depth(png::BitDepth::One);
    encoder
        .write_header()
        .expect("header")
        .write_image_data(&vec![0u8; 1250 * 10_000])
        .expect("data");

    let mut jpeg = Vec::new();
    JpegEncoder::new(Cursor::new(&mut jpeg))
        .write_image(&[255u8; 3 * 16], 4, 4, image::ExtendedColorType::Rgb8)
        .expect("jpeg");

    for refused in [huge, jpeg] {
        let outcome = engine.compare(&result.handle, &refused, false, &CancelToken::new());

        assert!(
            matches!(outcome, Err(VectorizeError::Input(_))),
            "{outcome:?}"
        );
    }
}

#[test]
fn a_backdrop_the_import_drops_does_not_count_against_it() {
    const SUBJECT: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><circle cx="100" cy="100" r="50" fill="#1a1a1a"/></svg>"##;
    const ON_BACKDROP: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#1a1a1a"/><circle cx="100" cy="100" r="75" fill="#ffffff"/><circle cx="100" cy="100" r="50" fill="#1a1a1a"/></svg>"##;
    let engine = VectorizeEngine::default();
    let result = trace(&engine, "backdrop", png(&rendered(ON_BACKDROP)));

    assert!(result.regions.iter().any(|region| region.background));

    let compared = engine
        .compare(
            &result.handle,
            &png(&rendered(SUBJECT)),
            false,
            &CancelToken::new(),
        )
        .expect("compare");

    assert!(
        compared.ssim > 0.85,
        "the subject alone scored {}",
        compared.ssim
    );
}

#[test]
fn wheels_are_circles_and_the_second_repeats_the_first() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="320" height="140"><path d="M20 90 L60 50 L230 45 L300 80 L300 105 L20 105 Z" fill="#f2f2ee"/><rect x="110" y="55" width="80" height="22" fill="#1d2228"/><circle cx="80" cy="105" r="26" fill="#22272c"/><circle cx="240" cy="105" r="26" fill="#22272c"/></svg>"##;
    let result = trace(&VectorizeEngine::default(), "car", png(&rendered(svg)));
    let wheels: Vec<_> = result
        .regions
        .iter()
        .filter(|region| matches!(region.fit, Some(ShapeFit::Circle { r, .. }) if (r - 26.0).abs() < 2.0))
        .collect();

    assert_eq!(wheels.len(), 2, "{:?}", result.regions);
    assert_eq!(
        wheels[1].same.as_ref().map(|twin| twin.id.as_str()),
        Some(wheels[0].id.as_str())
    );
    assert!(result
        .regions
        .iter()
        .any(|region| matches!(region.fit, Some(ShapeFit::Rect { .. }))));
}

#[test]
fn a_tire_around_a_hubcap_is_a_ring() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><circle cx="80" cy="80" r="60" fill="#1f2226"/><circle cx="80" cy="80" r="34" fill="#d9dde0"/></svg>"##;
    let result = trace(&VectorizeEngine::default(), "tire", png(&rendered(svg)));

    assert!(
        result.regions.iter().any(|region| matches!(region.fit, Some(ShapeFit::Ring { r, inner, .. }) if (r - 60.0).abs() < 3.0 && (inner - 34.0).abs() < 3.0)),
        "{:?}",
        result.regions
    );
}

#[test]
fn a_tire_merged_with_the_arch_shadow_is_still_a_ring() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="200" height="180"><rect width="200" height="180" fill="#e8e2d4"/><path d="M36 110 A64 72 0 0 1 164 110 Z" fill="#1f2226"/><circle cx="100" cy="110" r="50" fill="#1f2226"/><circle cx="100" cy="110" r="28" fill="#c9ced2"/><path d="M10 170 L190 170" stroke="#000" stroke-width="3"/></svg>"##;
    let result = trace(
        &VectorizeEngine::default(),
        "arched-tire",
        png(&rendered(svg)),
    );

    assert!(
        result.regions.iter().any(|region| matches!(region.fit, Some(ShapeFit::Ring { r, inner, agree: Some(_), .. }) if (r - 50.0).abs() < 3.0 && (inner - 28.0).abs() < 3.0)),
        "{:?}",
        result.regions
    );
}

#[test]
fn a_vanished_detail_loses_its_overlap() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect x="8" y="8" width="80" height="80" fill="#e8b796"/><rect x="28" y="40" width="40" height="14" fill="#1a1a1a"/></svg>"##;
    let engine = VectorizeEngine::default();
    let result = trace(&engine, "bar", png(&rendered(svg)));
    let bar = result
        .regions
        .iter()
        .find(|region| luminance(&region.color) < 60_000)
        .expect("bar")
        .id
        .clone();
    let without_bar = TraceResult {
        regions: result
            .regions
            .iter()
            .filter(|region| region.id != bar)
            .cloned()
            .collect(),
        ..result.clone()
    };
    let iou = |png: &[u8]| {
        engine
            .compare(&result.handle, png, false, &CancelToken::new())
            .expect("compare")
            .regions
            .into_iter()
            .find(|score| score.id == bar)
            .expect("score")
            .iou
    };

    assert!(iou(&render(&result)) > 0.9);
    assert!(iou(&render(&without_bar)) < 0.1);
}

#[test]
fn jpeg_noise_does_not_explode_the_region_count() {
    let image = rendered(CHARACTER);
    let mut on_white =
        RgbaImage::from_pixel(image.width(), image.height(), Rgba([255, 255, 255, 255]));
    image::imageops::overlay(&mut on_white, &image, 0, 0);

    let rgb = image::DynamicImage::ImageRgba8(on_white).into_rgb8();
    let mut jpeg = Vec::new();
    JpegEncoder::new_with_quality(Cursor::new(&mut jpeg), 40)
        .write_image(
            rgb.as_raw(),
            rgb.width(),
            rgb.height(),
            image::ExtendedColorType::Rgb8,
        )
        .expect("jpeg");

    let clean = trace(&VectorizeEngine::default(), "png", png(&image))
        .regions
        .len();
    let noisy = trace(&VectorizeEngine::default(), "jpeg", jpeg)
        .regions
        .len();

    assert!(
        noisy <= clean * 3,
        "{noisy} regions from the JPEG, {clean} from the PNG"
    );
}

pub(super) fn svg_body(result: &TraceResult) -> String {
    let mut body = String::new();

    for region in &result.regions {
        if let Some(d) = result.geometry.get(&region.id) {
            let fill = region.shows.as_deref().unwrap_or(&region.color);

            body.push_str(&format!("<path d=\"{d}\" fill=\"{fill}\"/>"));
        }
    }

    body
}

pub(super) fn render(result: &TraceResult) -> Vec<u8> {
    let svg = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {w} {h}\">{}</svg>",
        svg_body(result),
        w = result.width,
        h = result.height
    );

    super::raster::render_svg(&svg, f64::from(result.width), result.width, result.height)
        .expect("render")
}

#[test]
#[ignore]
fn bench() {
    let Ok(dir) = std::env::var("NOSVG_VECTORIZE_BENCH") else {
        return;
    };
    let mut paths: Vec<_> = std::fs::read_dir(dir)
        .expect("dir")
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .collect();
    paths.sort();

    for path in paths {
        let bytes = std::fs::read(&path).expect("read");
        let engine = VectorizeEngine::default();
        let started = Instant::now();
        let result = engine
            .analyze("bench", || Ok(bytes.clone()), &CancelToken::new())
            .expect("trace");
        let elapsed = started.elapsed().as_millis();
        let svg_bytes: usize = result.geometry.values().map(String::len).sum();
        let labeled = result.regions.iter().filter(|region| !region.small).count();

        if let Ok(out) = std::env::var("NOSVG_VECTORIZE_OUT") {
            let body = svg_body(&result);
            let svg = format!("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {} {}\" width=\"{}\" height=\"{}\">{body}</svg>", result.width, result.height, result.width, result.height);
            let stem = path.file_stem().unwrap().to_string_lossy().to_lowercase();

            std::fs::write(std::path::Path::new(&out).join(format!("{stem}.svg")), &svg)
                .expect("write");

            let marks = engine
                .marks(&result.handle, (None, None), &CancelToken::new())
                .expect("marks");
            std::fs::write(
                std::path::Path::new(&out).join(format!("{stem}-marks.png")),
                marks,
            )
            .expect("write");

            let smallest = result
                .regions
                .iter()
                .filter(|region| !region.small)
                .min_by(|a, b| a.area_pct.total_cmp(&b.area_pct))
                .expect("region");
            let crop = engine
                .marks(
                    &result.handle,
                    (Some(smallest.bbox), None),
                    &CancelToken::new(),
                )
                .expect("crop");
            std::fs::write(
                std::path::Path::new(&out).join(format!("{stem}-crop.png")),
                crop,
            )
            .expect("write");

            let rendered = render(&result);
            let started = Instant::now();
            let compared = engine
                .compare(&result.handle, &rendered, true, &CancelToken::new())
                .expect("compare");
            println!(
                "    compare ssim {:.3} worst {:?} ({} ms)",
                compared.ssim,
                compared.worst,
                started.elapsed().as_millis()
            );
        }

        println!(
            "{:<40} regions {:>4} (labeled {:>3}, small {:>3})  palette {:>3}  path bytes {:>7}  {:>5} ms",
            path.file_name().unwrap().to_string_lossy(),
            result.regions.len(),
            labeled,
            result.small.count,
            result.palette.len(),
            svg_bytes,
            elapsed,
        );
    }
}

#[test]
fn every_part_takes_a_closed_outline_and_a_shared_wall_goes_to_both() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#ffffff"/><g fill="none" stroke="#111111" stroke-width="6"><rect x="20" y="20" width="160" height="80"/><path d="M100 20 V100"/><path d="M20 60 H4"/></g></svg>"##;
    let engine = VectorizeEngine::default();
    let result = trace(&engine, "boxes", png(&rendered(svg)));
    let line = result
        .regions
        .iter()
        .find(|region| !region.area)
        .expect("the line");
    let mut rooms: Vec<_> = result
        .regions
        .iter()
        .filter(|region| region.area && !region.background)
        .collect();

    rooms.sort_by(|left, right| left.bbox[0].total_cmp(&right.bbox[0]));
    assert_eq!(rooms.len(), 2, "{:?}", result.regions);

    let shared = engine
        .share_outline(
            &result.handle,
            (
                &line.id,
                &[vec![rooms[0].id.clone()], vec![rooms[1].id.clone()]],
            ),
            &CancelToken::new(),
        )
        .expect("share");

    for (index, piece) in shared.pieces.iter().enumerate() {
        let d = piece.as_deref().expect("a piece");
        let xs: Vec<f64> = d
            .split(|character: char| !character.is_ascii_digit() && character != '.')
            .filter_map(|number| number.parse().ok())
            .step_by(2)
            .collect();
        let near = |x: f64| xs.iter().any(|&value| (value - x).abs() < 6.0);

        assert!(near(100.0), "{d}");
        assert!(near(20.0) != near(180.0), "{d}");
        assert_eq!(near(4.0), index == 0, "{d}");
    }

    assert!(shared.rest.is_none(), "{:?}", shared.rest);
}

#[test]
fn a_leg_open_into_the_body_is_named_by_its_ends_and_closes_into_an_area() {
    let svg = r##"<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#ffffff"/><g fill="none" stroke="#111111" stroke-width="6"><rect x="20" y="20" width="160" height="160"/><path d="M80 180 V110 M120 180 V110"/></g></svg>"##;
    let engine = VectorizeEngine::default();
    let open = trace(&engine, "leg", png(&rendered(svg)));
    let inner = |result: &TraceResult| {
        result
            .regions
            .iter()
            .filter(|region| region.area && !region.background)
            .count()
    };

    assert_eq!(inner(&open), 1, "{:?}", open.regions);
    assert_eq!(open.ends.len(), 2, "{:?}", open.ends);
    assert!(
        open.ends.iter().all(|&[x, y]| (y - 110.0).abs() < 8.0
            && ((x - 80.0).abs() < 6.0 || (x - 120.0).abs() < 6.0)),
        "{:?}",
        open.ends
    );

    assert!(!open.closes.is_empty(), "no close suggested");

    let suggested = engine
        .analyze_with(
            "leg",
            || Ok(png(&rendered(svg))),
            TraceOptions {
                closes: open.closes[..1].to_vec(),
                ..TraceOptions::default()
            },
            &CancelToken::new(),
        )
        .expect("trace");

    assert_eq!(
        inner(&suggested),
        2,
        "{:?} closed by {:?}",
        suggested.regions,
        open.closes
    );

    let closed = engine
        .analyze_with(
            "leg",
            || Ok(png(&rendered(svg))),
            TraceOptions {
                closes: vec![[80.0, 110.0, 120.0, 110.0]],
                ..TraceOptions::default()
            },
            &CancelToken::new(),
        )
        .expect("trace");

    assert_eq!(inner(&closed), 2, "{:?}", closed.regions);
    assert_ne!(closed.handle, open.handle);
}
