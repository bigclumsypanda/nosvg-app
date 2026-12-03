use std::collections::BTreeMap;

use crate::format::container::{
    write_container, ContainerEntries, ARTWORK_ENTRY, MANIFEST_ENTRY, REFERENCES_DIR,
};
use crate::format::document::sha256_hex;
use crate::format::manifest::{
    new_manifest, Binding, BindingKind, ExportBackground, ExportPrefs, Features, LayerMeta,
    Manifest, ParameterConstraints, ParameterDef, ParameterKind, ReferenceMeta, ViewBox,
};
use crate::format::MAX_ENTRY_COUNT;

pub const DOC_UUID: &str = "123e4567-e89b-12d3-a456-426614174000";
pub const CREATED: &str = "2026-09-04T00:00:00Z";

pub const REFERENCE_BYTES: &[u8] = b"tiny reference asset";
pub const REFERENCE_NAME: &str = "photo.bin";

pub const MINIMAL_ARTWORK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="layer-1" id="l1">
    <rect width="100" height="100" fill="#ff0000"/>
  </g>
</svg>
"##;

pub const NESTED_ARTWORK: &str = r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="wallGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e8dcc8"/>
      <stop offset="1" stop-color="#c8b8a0"/>
    </linearGradient>
  </defs>
  <g data-nosvg-id="wall" id="wall">
    <rect width="640" height="480" fill="url(#wallGradient)"/>
    <g data-nosvg-id="door" id="door">
      <rect x="40" y="200" width="120" height="280" fill="#6b4a2b"/>
      <g data-nosvg-id="door-handle" id="door-handle">
        <circle cx="140" cy="340" r="8" fill="#d4af37"/>
      </g>
    </g>
    <g data-nosvg-id="windows" id="windows">
      <g data-nosvg-id="window-frames" id="window-frames">
        <rect x="300" y="120" width="120" height="140" fill="#f5f0e6"/>
      </g>
      <g data-nosvg-id="window-glass" id="window-glass">
        <rect x="310" y="130" width="100" height="120" fill="#a8d8ea"/>
      </g>
    </g>
  </g>
</svg>
"##;

pub fn build_container(
    manifest_json: &str,
    artwork: &str,
    preview: Option<&[u8]>,
    references: &BTreeMap<String, Vec<u8>>,
) -> Vec<u8> {
    let entries = ContainerEntries {
        manifest: format!("{manifest_json}\n"),
        artwork: artwork.to_string(),
        preview: preview.map(|bytes| bytes.to_vec()),
        references: references.clone(),
    };
    write_container(&entries).expect("fixture container must serialize")
}

pub fn manifest_json(manifest: &Manifest) -> String {
    serde_json::to_string_pretty(manifest).expect("fixture manifest must serialize")
}

pub fn minimal_manifest() -> Manifest {
    let mut manifest = new_manifest(DOC_UUID, "Minimal", CREATED, CREATED);
    manifest.layers.insert(
        "layer-1".to_string(),
        LayerMeta {
            name: "Layer 1".into(),
            description: Some("The only managed layer".into()),
            tags: vec!["sample".into()],
            locked: false,
            params: vec![ParameterDef {
                schema_version: None,
                id: "fill-color".into(),
                name: "Fill color".into(),
                kind: ParameterKind::Color,
                default: serde_json::json!("#ff0000"),
                current: None,
                constraints: None,
                bindings: vec![Binding {
                    kind: BindingKind::Attribute,
                    element: "l1".into(),
                    attribute: Some("fill".into()),
                    property: None,
                    rule: None,
                }],
            }],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest
}

pub fn realistic_manifest() -> Manifest {
    let mut manifest = new_manifest(DOC_UUID, "House", CREATED, CREATED);
    manifest.canvas = crate::format::manifest::CanvasPrefs {
        view_box: ViewBox {
            min_x: 0.0,
            min_y: 0.0,
            width: 640.0,
            height: 480.0,
        },
        width: 640,
        height: 480,
        preserve_aspect_ratio: "xMidYMid meet".to_string(),
        units: "px".to_string(),
    };
    manifest.references = Some(vec![ReferenceMeta {
        name: REFERENCE_NAME.to_string(),
        media_type: "application/octet-stream".into(),
        sha256: sha256_hex(REFERENCE_BYTES),
        role: Some("source".into()),
        description: Some("Source photo of the house".into()),
    }]);
    manifest.ai_notes = Some(crate::format::manifest::AiNotes {
        summary: Some("Classic house scene with door and windows".into()),
        updated_at: Some(CREATED.into()),
    });
    manifest.features = Some(Features {
        flags: BTreeMap::from([("experimental.live_bindings".to_string(), true)]),
        capabilities: vec!["params.v1".to_string()],
    });
    manifest.export = Some(ExportPrefs {
        scale: 2.0,
        background: ExportBackground {
            transparent: true,
            color: None,
        },
    });
    manifest.layers.insert(
        "wall".to_string(),
        LayerMeta {
            name: "Wall".into(),
            description: Some("Main house wall".into()),
            tags: vec!["structure".into()],
            locked: false,
            params: vec![
                ParameterDef {
                    schema_version: None,
                    id: "wall-color".into(),
                    name: "Wall color".into(),
                    kind: ParameterKind::Color,
                    default: serde_json::json!("#e8dcc8"),
                    current: None,
                    constraints: None,
                    bindings: vec![Binding {
                        kind: BindingKind::Attribute,
                        element: "wall".into(),
                        attribute: Some("fill".into()),
                        property: None,
                        rule: None,
                    }],
                },
                ParameterDef {
                    schema_version: None,
                    id: "wall-opacity".into(),
                    name: "Wall opacity".into(),
                    kind: ParameterKind::Opacity,
                    default: serde_json::json!(1.0),
                    current: None,
                    constraints: Some(ParameterConstraints {
                        min: Some(0.0),
                        max: Some(1.0),
                        step: Some(0.05),
                        options: None,
                        clamp: None,
                    }),
                    bindings: vec![Binding {
                        kind: BindingKind::Style,
                        element: "wall".into(),
                        attribute: None,
                        property: Some("opacity".into()),
                        rule: None,
                    }],
                },
            ],
            flags: BTreeMap::from([("importedFrom".to_string(), "photo".to_string())]),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.layers.insert(
        "door".to_string(),
        LayerMeta {
            name: "Door".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.layers.insert(
        "door-handle".to_string(),
        LayerMeta {
            name: "Door handle".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.layers.insert(
        "windows".to_string(),
        LayerMeta {
            name: "Windows".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.layers.insert(
        "window-frames".to_string(),
        LayerMeta {
            name: "Frames".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.layers.insert(
        "window-glass".to_string(),
        LayerMeta {
            name: "Glass".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest
}

pub fn minimal_valid() -> Vec<u8> {
    build_container(
        &manifest_json(&minimal_manifest()),
        MINIMAL_ARTWORK,
        None,
        &BTreeMap::new(),
    )
}

pub fn realistic_nested() -> Vec<u8> {
    let mut references = BTreeMap::new();
    references.insert(REFERENCE_NAME.to_string(), REFERENCE_BYTES.to_vec());
    build_container(
        &manifest_json(&realistic_manifest()),
        NESTED_ARTWORK,
        Some(&png_1x1()),
        &references,
    )
}

pub fn old_version_migration() -> Vec<u8> {
    let mut manifest = minimal_manifest();
    manifest.format.version = 0;
    manifest.document.updated_at = String::new();
    manifest.export = None;
    manifest.features = None;

    let mut value = serde_json::to_value(&manifest).expect("manifest serializes");
    value["document"]["updatedAt"] = serde_json::Value::Null;
    value["format"]["version"] = serde_json::json!(0);

    let json = serde_json::to_string_pretty(&value).expect("draft serializes");
    build_container(&json, MINIMAL_ARTWORK, None, &BTreeMap::new())
}

pub fn unknown_future_version() -> Vec<u8> {
    let mut manifest = minimal_manifest();
    manifest.format.version = 99;
    let mut value = serde_json::to_value(&manifest).expect("manifest serializes");
    value["format"]["version"] = serde_json::json!(99);
    value["futureField"] = serde_json::json!("anything");
    let json = serde_json::to_string_pretty(&value).expect("future manifest serializes");
    build_container(&json, MINIMAL_ARTWORK, None, &BTreeMap::new())
}

pub fn invalid_manifest() -> Vec<u8> {
    let mut manifest = minimal_manifest();
    manifest.document.uuid = "not-a-uuid".into();
    manifest.canvas.units = "lightyears".into();
    manifest.layers.insert(
        "ghost-layer".to_string(),
        LayerMeta {
            name: "Ghost".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    manifest.references = Some(vec![ReferenceMeta {
        name: REFERENCE_NAME.to_string(),
        media_type: "application/octet-stream".into(),
        sha256: "0".repeat(64),
        role: None,
        description: None,
    }]);
    let mut references = BTreeMap::new();
    references.insert(REFERENCE_NAME.to_string(), REFERENCE_BYTES.to_vec());
    build_container(
        &manifest_json(&manifest),
        MINIMAL_ARTWORK,
        None,
        &references,
    )
}

pub fn missing_reference() -> Vec<u8> {
    let manifest = realistic_manifest();
    build_container(
        &manifest_json(&manifest),
        NESTED_ARTWORK,
        None,
        &BTreeMap::new(),
    )
}

pub fn reference_digest_mismatch() -> Vec<u8> {
    let mut references = BTreeMap::new();
    references.insert(REFERENCE_NAME.to_string(), REFERENCE_BYTES.to_vec());
    let manifest = realistic_manifest();
    let mut value = serde_json::to_value(&manifest).expect("manifest serializes");
    value["references"][0]["sha256"] = serde_json::json!(format!("{:0>64}", "feed"));
    let json = serde_json::to_string_pretty(&value).expect("serializes");
    build_container(&json, NESTED_ARTWORK, None, &references)
}

pub fn unlisted_reference() -> Vec<u8> {
    let mut references = BTreeMap::new();
    references.insert("unlisted.bin".to_string(), b"orphan".to_vec());
    build_container(
        &manifest_json(&minimal_manifest()),
        MINIMAL_ARTWORK,
        None,
        &references,
    )
}

pub fn missing_artwork() -> Vec<u8> {
    let manifest = minimal_manifest();
    let json = format!("{}\n", manifest_json(&manifest));
    raw_zip(&[RawEntry {
        name: MANIFEST_ENTRY,
        data: json.as_bytes(),
        unix_mode: Some(0o100_644),
        declared_uncompressed: None,
    }])
}

pub fn missing_manifest() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: ARTWORK_ENTRY,
        data: MINIMAL_ARTWORK.as_bytes(),
        unix_mode: Some(0o100_644),
        declared_uncompressed: None,
    }])
}

pub fn duplicate_ids() -> Vec<u8> {
    let artwork = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">
  <g data-nosvg-id="dup"/>
  <g data-nosvg-id="dup"/>
</svg>"#;
    build_container(
        &manifest_json(&minimal_manifest()),
        artwork,
        None,
        &BTreeMap::new(),
    )
}

pub fn dangling_manifest_record() -> Vec<u8> {
    let mut manifest = minimal_manifest();
    manifest.layers.insert(
        "missing-in-svg".to_string(),
        LayerMeta {
            name: "Not in SVG".into(),
            description: None,
            tags: vec![],
            locked: false,
            params: vec![],
            flags: BTreeMap::new(),
            sorting_layer: None,
            sorting_order: None,
        },
    );
    build_container(
        &manifest_json(&manifest),
        MINIMAL_ARTWORK,
        None,
        &BTreeMap::new(),
    )
}

pub fn extra_svg_managed_id() -> Vec<u8> {
    let artwork = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="layer-1" id="l1"/>
  <g data-nosvg-id="tool-generated" id="l2"/>
</svg>"#;
    build_container(
        &manifest_json(&minimal_manifest()),
        artwork,
        None,
        &BTreeMap::new(),
    )
}

pub fn viewbox_mismatch() -> Vec<u8> {
    let mut manifest = minimal_manifest();
    manifest.canvas.view_box = ViewBox {
        min_x: 0.0,
        min_y: 0.0,
        width: 200.0,
        height: 200.0,
    };
    build_container(
        &manifest_json(&manifest),
        MINIMAL_ARTWORK,
        None,
        &BTreeMap::new(),
    )
}

pub fn bad_preview() -> Vec<u8> {
    build_container(
        &manifest_json(&minimal_manifest()),
        MINIMAL_ARTWORK,
        Some(b"definitely not a png"),
        &BTreeMap::new(),
    )
}

pub fn malformed_archive() -> Vec<u8> {
    b"this is not a zip container".to_vec()
}

pub fn truncated_archive() -> Vec<u8> {
    let full = minimal_valid();
    full[..full.len() - 10].to_vec()
}

pub fn traversal_path() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "../escape",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn absolute_path() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "/etc/passwd",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn backslash_path() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: r"a\b",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn dot_segment() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "./x",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn deep_reference() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "references/a/b.bin",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn uppercase_reference() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "references/Photo.BIN",
        data: b"evil",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn unknown_entry() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: "notes.txt",
        data: b"not part of the format",
        unix_mode: None,
        declared_uncompressed: None,
    }])
}

pub fn duplicate_entries() -> Vec<u8> {
    raw_zip(&[
        RawEntry {
            name: MANIFEST_ENTRY,
            data: b"{}",
            unix_mode: None,
            declared_uncompressed: None,
        },
        RawEntry {
            name: MANIFEST_ENTRY,
            data: b"{}",
            unix_mode: None,
            declared_uncompressed: None,
        },
    ])
}

pub fn symlink_entry() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: MANIFEST_ENTRY,
        data: b"{}",
        unix_mode: Some(0o120_777),
        declared_uncompressed: None,
    }])
}

pub fn device_entry() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: ARTWORK_ENTRY,
        data: b"<svg/>",
        unix_mode: Some(0o020_600),
        declared_uncompressed: None,
    }])
}

pub fn oversized_declared_entry() -> Vec<u8> {
    raw_zip(&[RawEntry {
        name: MANIFEST_ENTRY,
        data: b"{}",
        unix_mode: None,
        declared_uncompressed: Some(33 * 1024 * 1024),
    }])
}

pub fn oversized_declared_total() -> Vec<u8> {
    let individual = 25 * 1024 * 1024;
    let names: Vec<String> = (0..3)
        .map(|index| format!("references/ref{index}.bin"))
        .collect();
    let entries: Vec<RawEntry> = names
        .iter()
        .map(|name| RawEntry {
            name,
            data: b"small",
            unix_mode: None,
            declared_uncompressed: Some(individual),
        })
        .collect();
    raw_zip(&entries)
}

pub fn too_many_entries() -> Vec<u8> {
    let eocd_count = MAX_ENTRY_COUNT + 1;
    raw_zip_with_eocd_count(
        &[RawEntry {
            name: MANIFEST_ENTRY,
            data: b"{}",
            unix_mode: None,
            declared_uncompressed: None,
        }],
        eocd_count,
    )
}

pub fn zip64_huge_entry_count() -> Vec<u8> {
    raw_zip_with_zip64_count(
        &[RawEntry {
            name: MANIFEST_ENTRY,
            data: b"{}",
            unix_mode: None,
            declared_uncompressed: None,
        }],
        Some(1_000_000),
    )
}

pub fn references_directory_entry() -> Vec<u8> {
    let manifest = minimal_manifest();
    let json = format!("{}\n", manifest_json(&manifest));
    raw_zip(&[
        RawEntry {
            name: MANIFEST_ENTRY,
            data: json.as_bytes(),
            unix_mode: Some(0o100_644),
            declared_uncompressed: None,
        },
        RawEntry {
            name: ARTWORK_ENTRY,
            data: MINIMAL_ARTWORK.as_bytes(),
            unix_mode: Some(0o100_644),
            declared_uncompressed: None,
        },
        RawEntry {
            name: REFERENCES_DIR,
            data: b"",
            unix_mode: Some(0o040_755),
            declared_uncompressed: None,
        },
    ])
}

pub struct RawEntry<'a> {
    pub name: &'a str,
    pub data: &'a [u8],
    pub unix_mode: Option<u32>,
    pub declared_uncompressed: Option<u64>,
}

const LOCAL_HEADER: u32 = 0x0403_4b50;
const CENTRAL_HEADER: u32 = 0x0201_4b50;
const EOCD: u32 = 0x0605_4b50;

pub fn raw_zip(entries: &[RawEntry]) -> Vec<u8> {
    raw_zip_with_zip64_count(entries, None)
}

fn raw_zip_with_zip64_count(entries: &[RawEntry], zip64_count: Option<u64>) -> Vec<u8> {
    let mut body = Vec::new();
    let mut central = Vec::new();
    let mut offsets = Vec::new();

    for entry in entries {
        offsets.push(body.len() as u64);
        body.extend_from_slice(&LOCAL_HEADER.to_le_bytes());
        body.extend_from_slice(&20_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0x21_u16.to_le_bytes());
        let crc = crc32(entry.data);
        body.extend_from_slice(&crc.to_le_bytes());
        let size = entry.data.len() as u32;
        body.extend_from_slice(&size.to_le_bytes());
        body.extend_from_slice(&size.to_le_bytes());
        body.extend_from_slice(&(entry.name.len() as u16).to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(entry.name.as_bytes());
        body.extend_from_slice(entry.data);
    }

    let central_offset = body.len() as u64;
    for (index, entry) in entries.iter().enumerate() {
        central.extend_from_slice(&CENTRAL_HEADER.to_le_bytes());
        central.extend_from_slice(&0x031E_u16.to_le_bytes());
        central.extend_from_slice(&20_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0x21_u16.to_le_bytes());
        let crc = crc32(entry.data);
        central.extend_from_slice(&crc.to_le_bytes());
        let size = entry.data.len() as u64;
        let declared = entry.declared_uncompressed.unwrap_or(size);
        central.extend_from_slice(&(size as u32).to_le_bytes());
        central.extend_from_slice(&(declared as u32).to_le_bytes());
        central.extend_from_slice(&(entry.name.len() as u16).to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        central.extend_from_slice(&0_u16.to_le_bytes());
        let external = entry
            .unix_mode
            .map(|mode| (mode & 0o177777) << 16)
            .unwrap_or(0);
        central.extend_from_slice(&external.to_le_bytes());
        central.extend_from_slice(&(offsets[index] as u32).to_le_bytes());
        central.extend_from_slice(entry.name.as_bytes());
    }

    body.extend_from_slice(&central);
    let central_size = central.len() as u64;

    if let Some(zip64_count) = zip64_count {
        let zip64_offset = body.len() as u64;
        body.extend_from_slice(&0x0606_4b50_u32.to_le_bytes());
        body.extend_from_slice(&44_u64.to_le_bytes());
        body.extend_from_slice(&0x031E_u16.to_le_bytes());
        body.extend_from_slice(&45_u16.to_le_bytes());
        body.extend_from_slice(&0_u32.to_le_bytes());
        body.extend_from_slice(&0_u32.to_le_bytes());
        body.extend_from_slice(&(entries.len() as u64).to_le_bytes());
        body.extend_from_slice(&zip64_count.to_le_bytes());
        body.extend_from_slice(&central_size.to_le_bytes());
        body.extend_from_slice(&central_offset.to_le_bytes());
        body.extend_from_slice(&0x0706_4b50_u32.to_le_bytes());
        body.extend_from_slice(&0_u32.to_le_bytes());
        body.extend_from_slice(&zip64_offset.to_le_bytes());
        body.extend_from_slice(&1_u32.to_le_bytes());
        body.extend_from_slice(&EOCD.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0xFFFF_u16.to_le_bytes());
        body.extend_from_slice(&0xFFFF_FFFF_u32.to_le_bytes());
        body.extend_from_slice(&0xFFFF_FFFF_u32.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
    } else {
        let count = entries.len().min(0xFFFF);
        body.extend_from_slice(&EOCD.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
        body.extend_from_slice(&(count as u16).to_le_bytes());
        body.extend_from_slice(&(count as u16).to_le_bytes());
        body.extend_from_slice(&(central_size as u32).to_le_bytes());
        body.extend_from_slice(&(central_offset as u32).to_le_bytes());
        body.extend_from_slice(&0_u16.to_le_bytes());
    }

    body
}

fn raw_zip_with_eocd_count(entries: &[RawEntry], eocd_count: usize) -> Vec<u8> {
    let mut body = raw_zip(entries);
    let eocd_offset = body.len() - 22;
    let count = eocd_count.min(0xFFFF) as u16;
    body[eocd_offset + 8..eocd_offset + 10].copy_from_slice(&count.to_le_bytes());
    body[eocd_offset + 10..eocd_offset + 12].copy_from_slice(&count.to_le_bytes());
    body
}

fn crc32(bytes: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for byte in bytes {
        crc ^= *byte as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 {
                (crc >> 1) ^ 0xEDB8_8320
            } else {
                crc >> 1
            };
        }
    }
    !crc
}

fn png_1x1() -> Vec<u8> {
    const SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A];
    let mut png = Vec::new();
    png.extend_from_slice(&SIGNATURE);

    let mut ihdr = Vec::new();
    ihdr.extend_from_slice(&1_u32.to_be_bytes());
    ihdr.extend_from_slice(&1_u32.to_be_bytes());
    ihdr.push(8);
    ihdr.push(6);
    ihdr.push(0);
    ihdr.push(0);
    ihdr.push(0);
    push_chunk(&mut png, b"IHDR", &ihdr);

    let raw = [0x00, 0xFF, 0x00, 0x00, 0xFF];
    let mut idat = Vec::new();
    idat.push(0x78);
    idat.push(0x01);
    idat.push(0x01);
    idat.extend_from_slice(&(raw.len() as u16).to_le_bytes());
    idat.extend_from_slice(&(!(raw.len() as u16)).to_le_bytes());
    idat.extend_from_slice(&raw);
    idat.extend_from_slice(&adler32(&raw).to_be_bytes());
    push_chunk(&mut png, b"IDAT", &idat);

    push_chunk(&mut png, b"IEND", &[]);
    png
}

fn push_chunk(png: &mut Vec<u8>, kind: &[u8; 4], data: &[u8]) {
    png.extend_from_slice(&(data.len() as u32).to_be_bytes());
    png.extend_from_slice(kind);
    png.extend_from_slice(data);
    let mut crc_input = Vec::with_capacity(4 + data.len());
    crc_input.extend_from_slice(kind);
    crc_input.extend_from_slice(data);
    png.extend_from_slice(&crc32(&crc_input).to_be_bytes());
}

fn adler32(bytes: &[u8]) -> u32 {
    const MOD: u32 = 65_521;
    let mut a = 1_u32;
    let mut b = 0_u32;
    for byte in bytes {
        a = (a + *byte as u32) % MOD;
        b = (b + a) % MOD;
    }
    (b << 16) | a
}
