use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
#[serde(untagged, rename_all = "camelCase")]
pub enum VectorizeSource {
    File {
        sha256: String,
    },
    Inline {
        #[serde(rename = "dataBase64")]
        data_base64: String,
    },
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyzeRequest {
    pub source: VectorizeSource,
    #[serde(default)]
    pub options: TraceOptions,
    pub request_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TraceOptions {
    pub detail: f64,
    pub closes: Vec<[f64; 4]>,
}

impl Default for TraceOptions {
    fn default() -> Self {
        Self {
            detail: 0.5,
            closes: Vec::new(),
        }
    }
}

impl TraceOptions {
    pub fn key(&self) -> String {
        if *self == Self::default() {
            return String::new();
        }

        let mut key = String::new();

        if self.detail != 0.5 {
            key.push_str(&format!(":d{:.2}", self.detail.clamp(0.0, 1.0)));
        }

        if !self.closes.is_empty() {
            let mut hash: u64 = 0xcbf2_9ce4_8422_2325;

            for value in self.closes.iter().flatten() {
                hash = (hash ^ (value.round() as i64 as u64)).wrapping_mul(0x0100_0000_01b3);
            }

            key.push_str(&format!(":c{hash:016x}"));
        }

        key
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RegionInfo {
    pub id: String,
    pub color: String,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub background: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub area: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shows: Option<String>,
    pub area_pct: f64,
    pub bbox: [f64; 4],
    pub label_point: [f64; 2],
    pub holes: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent: Option<String>,
    pub neighbors: Vec<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub over: Vec<String>,
    pub z: u32,
    pub small: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fit: Option<ShapeFit>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub same: Option<TwinOf>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "shape", rename_all = "lowercase")]
pub enum ShapeFit {
    Circle {
        cx: f64,
        cy: f64,
        r: f64,
        iou: f64,
    },
    Ellipse {
        cx: f64,
        cy: f64,
        rx: f64,
        ry: f64,
        angle: f64,
        iou: f64,
    },
    Rect {
        x: f64,
        y: f64,
        width: f64,
        height: f64,
        iou: f64,
    },
    Ring {
        cx: f64,
        cy: f64,
        r: f64,
        inner: f64,
        iou: f64,
        #[serde(skip_serializing_if = "Option::is_none")]
        agree: Option<f64>,
    },
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TwinOf {
    pub id: String,
    pub iou: f64,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub mirrored: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SmallSummary {
    pub count: u32,
    pub area_pct: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TraceResult {
    pub handle: String,
    pub width: u32,
    pub height: u32,
    pub palette: Vec<String>,
    pub regions: Vec<RegionInfo>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub ends: Vec<[f64; 2]>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub closes: Vec<[f64; 4]>,
    pub geometry: BTreeMap<String, String>,
    pub small: SmallSummary,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarksRequest {
    pub handle: String,
    pub crop: Option<[f64; 4]>,
    #[serde(default)]
    pub max_side: Option<u32>,
    #[serde(default)]
    pub request_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareRequest {
    pub handle: String,
    pub rendered_png_base64: String,
    #[serde(default)]
    pub heatmap: bool,
    #[serde(default)]
    pub request_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RegionScore {
    pub id: String,
    pub iou: f64,
    pub delta_e: f64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareOutlineRequest {
    pub handle: String,
    pub outline: String,
    pub owners: Vec<Vec<String>>,
    #[serde(default)]
    pub request_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SharedOutline {
    pub pieces: Vec<Option<String>>,
    pub rest: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareResult {
    pub ssim: f64,
    pub regions: Vec<RegionScore>,
    pub worst: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub heatmap_png_base64: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CancelVectorizeRequest {
    pub request_id: String,
}
