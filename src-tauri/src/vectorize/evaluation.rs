use std::collections::BTreeMap;
use std::io::Cursor;
use std::time::Instant;

use image::codecs::jpeg::JpegEncoder;
use image::{ImageEncoder, Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use vtracer::CancelToken;

use super::analysis::VectorizeEngine;
use super::tests::{png, render, rendered, CHARACTER, INKED, LINEART, SPRITE};
use super::types::{TraceOptions, TraceResult};

const LOGO: &str = include_str!("../../../fixtures/vectorize/logo.svg");

const GROWTH_TOLERANCE: f64 = 0.2;

const SSIM_TOLERANCE: f64 = 0.02;

const ENGINE_ONLY: &str = "character-jpeg";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Measure {
    regions: usize,
    scene_bytes: usize,
    ssim: f64,
}

#[test]
fn every_fixture_stays_within_its_baseline() {
    let path = format!(
        "{}/../fixtures/vectorize/baseline.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let measured = measure_all();

    if std::env::var("NOSVG_VECTORIZE_UPDATE_BASELINE").is_ok() {
        std::fs::write(
            &path,
            serde_json::to_string_pretty(&measured).expect("json") + "\n",
        )
        .expect("write baseline");

        return;
    }

    let baseline: BTreeMap<String, Measure> =
        serde_json::from_str(&std::fs::read_to_string(&path).expect("baseline.json"))
            .expect("baseline");
    let mut worse = Vec::new();

    for (key, now) in &measured {
        let Some(before) = baseline.get(key) else {
            worse.push(format!("{key}: not in the baseline (rewrite it)"));
            continue;
        };

        if now.regions as f64 > before.regions as f64 * (1.0 + GROWTH_TOLERANCE) + 1.0 {
            worse.push(format!(
                "{key}: {} regions, {} before",
                now.regions, before.regions
            ));
        }

        if now.scene_bytes as f64 > before.scene_bytes as f64 * (1.0 + GROWTH_TOLERANCE) + 64.0 {
            worse.push(format!(
                "{key}: scene graph {} bytes, {} before",
                now.scene_bytes, before.scene_bytes
            ));
        }

        if now.ssim < before.ssim - SSIM_TOLERANCE {
            worse.push(format!("{key}: SSIM {}, {} before", now.ssim, before.ssim));
        }
    }

    assert!(
        worse.is_empty(),
        "worse than the baseline:\n{}",
        worse.join("\n")
    );
}

#[test]
fn the_committed_traces_are_what_the_engine_traces_now() {
    let directory = format!(
        "{}/../fixtures/vectorize/traces",
        env!("CARGO_MANIFEST_DIR")
    );
    let update = std::env::var("NOSVG_VECTORIZE_UPDATE_BASELINE").is_ok();
    let mut stale = Vec::new();

    for (name, bytes) in fixtures() {
        if name == ENGINE_ONLY {
            continue;
        }

        let result = VectorizeEngine::default()
            .analyze(name, || Ok(bytes.clone()), &CancelToken::new())
            .expect("trace");
        let path = format!("{directory}/{name}.json");
        let now = serde_json::to_value(&result).expect("json");

        if update {
            std::fs::create_dir_all(&directory).expect("traces directory");
            std::fs::write(
                &path,
                serde_json::to_string_pretty(&now).expect("json") + "\n",
            )
            .expect("write trace");
            continue;
        }

        let committed: Option<serde_json::Value> = std::fs::read_to_string(&path)
            .ok()
            .and_then(|text| serde_json::from_str(&text).ok());

        if committed.as_ref() != Some(&now) {
            stale.push(name);
        }
    }

    assert!(
        stale.is_empty(),
        "traces/{{{}}}.json differ from what the engine traces now; rewrite them with NOSVG_VECTORIZE_UPDATE_BASELINE=1 and run the TypeScript evaluation",
        stale.join(",")
    );
}

fn measure_all() -> BTreeMap<String, Measure> {
    let mut measured = BTreeMap::new();

    for (name, bytes) in fixtures() {
        let engine = VectorizeEngine::default();
        let started = Instant::now();
        let result = engine
            .analyze(name, || Ok(bytes.clone()), &CancelToken::new())
            .expect("trace");
        let elapsed = started.elapsed().as_millis();
        let ssim = engine
            .compare(&result.handle, &render(&result), false, &CancelToken::new())
            .expect("compare")
            .ssim;
        let measure = Measure {
            regions: result.regions.len(),
            scene_bytes: scene_bytes(&result),
            ssim,
        };

        println!("{name}: {measure:?} in {elapsed} ms");
        measured.insert(name.to_string(), measure);
    }

    measured
}

#[test]
fn the_dialog_options_tune_a_trace_and_the_background_is_named() {
    let engine = VectorizeEngine::default();
    let traced = |key: &str, svg: &str, detail: f64| {
        engine
            .analyze_with(
                key,
                || Ok(png(&rendered(svg))),
                TraceOptions {
                    detail,
                    ..TraceOptions::default()
                },
                &CancelToken::new(),
            )
            .expect("trace")
    };

    let coarse = traced("character", CHARACTER, 0.0);
    let fine = traced("character", CHARACTER, 1.0);

    assert!(
        coarse.regions.len() <= fine.regions.len() && coarse.handle != fine.handle,
        "{} vs {}",
        coarse.regions.len(),
        fine.regions.len()
    );
    assert_eq!(
        traced("character", CHARACTER, 0.5).handle,
        "character:lineart"
    );

    assert!(traced("lineart", LINEART, 0.5)
        .regions
        .iter()
        .all(|region| !region.background || region.area));

    let framed = traced(
        "framed",
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#111111"/><circle cx="60" cy="60" r="40" fill="#ffffff"/></svg>"##,
        0.5,
    );

    assert_eq!(
        framed
            .regions
            .iter()
            .filter(|region| region.background)
            .count(),
        1
    );
}

fn fixtures() -> Vec<(&'static str, Vec<u8>)> {
    vec![
        ("character", png(&rendered(CHARACTER))),
        ("character-jpeg", jpeg(&rendered(CHARACTER))),
        ("inked", png(&rendered(INKED))),
        ("sprite", png(&rendered(SPRITE))),
        ("logo", png(&rendered(LOGO))),
        ("lineart", png(&rendered(LINEART))),
    ]
}

fn scene_bytes(result: &TraceResult) -> usize {
    let shown: Vec<_> = result
        .regions
        .iter()
        .filter(|region| !region.small)
        .map(|region| {
            (
                region.id.as_str(),
                region.color.as_str(),
                region.area_pct,
                region.bbox.map(|value| value.round() as i64),
            )
        })
        .collect();

    serde_json::to_string(&(&result.palette, shown)).map_or(0, |json| json.len())
}

fn jpeg(image: &RgbaImage) -> Vec<u8> {
    let mut on_white =
        RgbaImage::from_pixel(image.width(), image.height(), Rgba([255, 255, 255, 255]));
    image::imageops::overlay(&mut on_white, image, 0, 0);

    let rgb = image::DynamicImage::ImageRgba8(on_white).into_rgb8();
    let mut bytes = Vec::new();

    JpegEncoder::new_with_quality(Cursor::new(&mut bytes), 40)
        .write_image(
            rgb.as_raw(),
            rgb.width(),
            rgb.height(),
            image::ExtendedColorType::Rgb8,
        )
        .expect("jpeg");

    bytes
}
