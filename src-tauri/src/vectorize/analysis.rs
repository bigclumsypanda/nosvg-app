use std::sync::{Arc, Mutex, MutexGuard};

use vtracer::{CancelToken, Segmentation, VectorDoc};

use super::areas::{as_paper, barrier, dominant_colors, trace_areas};
use super::cache::Lru;
use super::compare::compare;
use super::ends::open_ends;
use super::engine::{compose, segment};
use super::error::VectorizeError;
use super::graph::{Canvas, RegionGraph};
use super::limits::CACHE_ENTRIES;
use super::lines::{as_picture, line_pixels, without_cracks};
use super::marks::marks_png;
use super::paths::path_data;
use super::setup::TraceSetup;
use super::shapes::annotate;
use super::share::share;
use super::source::SourceImage;
use super::types::{CompareResult, RegionInfo, SharedOutline, TraceOptions, TraceResult};

pub struct TraceEntry {
    pub image: Arc<SourceImage>,
    pub doc: VectorDoc,
    pub labels: Vec<u32>,
    pub result: TraceResult,
}

#[derive(Default)]
struct Caches {
    images: Option<Lru<String, Arc<SourceImage>>>,
    segmentations: Option<Lru<(String, String), Arc<Segmentation>>>,
    traces: Option<Lru<String, Arc<TraceEntry>>>,
}

#[derive(Default)]
pub struct VectorizeEngine {
    caches: Mutex<Caches>,
}

impl VectorizeEngine {
    #[cfg(test)]
    pub fn analyze(
        &self,
        source_key: &str,
        load: impl FnOnce() -> Result<Vec<u8>, VectorizeError>,
        cancel: &CancelToken,
    ) -> Result<TraceResult, VectorizeError> {
        self.analyze_with(source_key, load, TraceOptions::default(), cancel)
    }

    pub fn analyze_with(
        &self,
        source_key: &str,
        load: impl FnOnce() -> Result<Vec<u8>, VectorizeError>,
        options: TraceOptions,
        cancel: &CancelToken,
    ) -> Result<TraceResult, VectorizeError> {
        let image = self.image(source_key, load)?;
        let handle = trace_handle(source_key, &options);

        if let Some(entry) = self.cached_trace(&handle) {
            return Ok(entry.result.clone());
        }

        let setup = TraceSetup::line_art(&options);
        let opaque = |index: usize| image.is_opaque(index);
        let canvas = Canvas {
            width: image.width() as usize,
            height: image.height() as usize,
            opaque: &opaque,
            scale: image.scale,
        };
        let speck = setup.config.filter_speckle * setup.config.filter_speckle;
        let lines = without_cracks(&line_pixels(&image), (canvas.width, canvas.height), speck);
        let segmentation = self.segmentation(
            &format!("{source_key}:lines"),
            &as_picture(&image, &lines),
            &setup,
            cancel,
        )?;
        let mut doc = compose(&segmentation, &setup, cancel)?;
        let mut graph = RegionGraph::build(&doc, &canvas, cancel)?;

        if graph.visible.contains(&0) {
            let visible = graph.visible.clone();
            let mut index = 0;

            doc.shapes.retain(|_| {
                index += 1;
                visible[index - 1] > 0
            });
            graph = RegionGraph::build(&doc, &canvas, cancel)?;
        }

        let barrier = barrier(&image, &graph.labels, (&lines, speck), &options.closes);
        let mut areas = trace_areas(&image, &barrier, &setup, cancel)?;
        let area_count = areas.shapes.len();

        as_paper(&mut areas);
        areas.shapes.append(&mut doc.shapes);
        doc = areas;
        graph = RegionGraph::build(&doc, &canvas, cancel)?;

        let shows = dominant_colors(&image, &graph.labels, area_count);

        for (region, shows) in graph.regions.iter_mut().zip(shows) {
            region.area = true;
            region.shows = shows;
        }

        annotate(&doc, &mut graph, &canvas, cancel)?;

        let open = open_ends(
            (&graph.labels, &barrier),
            &graph.regions,
            (canvas.width, canvas.height),
            image.scale,
            cancel,
        )?;
        let result = TraceResult {
            handle: handle.clone(),
            ends: open.ends,
            closes: open.closes,
            width: image.source_width,
            height: image.source_height,
            palette: palette(&graph.regions),
            geometry: doc
                .shapes
                .iter()
                .zip(&graph.regions)
                .map(|(shape, region)| (region.id.clone(), path_data(&shape.path, image.scale)))
                .collect(),
            regions: graph.regions,
            small: graph.small,
        };

        let entry = Arc::new(TraceEntry {
            image,
            doc,
            labels: graph.labels,
            result: result.clone(),
        });

        self.lock()
            .traces
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .put(handle, entry);

        Ok(result)
    }

    fn cached_trace(&self, handle: &str) -> Option<Arc<TraceEntry>> {
        self.lock()
            .traces
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .get(&handle.to_string())
    }

    pub fn entry(&self, handle: &str) -> Result<Arc<TraceEntry>, VectorizeError> {
        self.lock()
            .traces
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .get(&handle.to_string())
            .ok_or(VectorizeError::UnknownHandle)
    }

    pub fn marks(
        &self,
        handle: &str,
        (crop, max_side): (Option<[f64; 4]>, Option<u32>),
        cancel: &CancelToken,
    ) -> Result<Vec<u8>, VectorizeError> {
        marks_png(self.entry(handle)?.as_ref(), (crop, max_side), cancel)
    }

    pub fn compare(
        &self,
        handle: &str,
        rendered_png: &[u8],
        heatmap: bool,
        cancel: &CancelToken,
    ) -> Result<CompareResult, VectorizeError> {
        compare(self.entry(handle)?.as_ref(), rendered_png, heatmap, cancel)
    }

    pub fn share_outline(
        &self,
        handle: &str,
        (outline, owners): (&str, &[Vec<String>]),
        cancel: &CancelToken,
    ) -> Result<SharedOutline, VectorizeError> {
        share(self.entry(handle)?.as_ref(), outline, owners, cancel)
    }

    fn image(
        &self,
        source_key: &str,
        load: impl FnOnce() -> Result<Vec<u8>, VectorizeError>,
    ) -> Result<Arc<SourceImage>, VectorizeError> {
        let key = source_key.to_string();

        if let Some(image) = self
            .lock()
            .images
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .get(&key)
        {
            return Ok(image);
        }

        let image = Arc::new(SourceImage::decode(&load()?)?);

        self.lock()
            .images
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .put(key, Arc::clone(&image));

        Ok(image)
    }

    fn segmentation(
        &self,
        source_key: &str,
        image: &SourceImage,
        setup: &TraceSetup,
        cancel: &CancelToken,
    ) -> Result<Arc<Segmentation>, VectorizeError> {
        let key = (
            source_key.to_string(),
            format!("{:?}", setup.config.segment_key()),
        );

        if let Some(found) = self
            .lock()
            .segmentations
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .get(&key)
        {
            return Ok(found);
        }

        let segmentation = Arc::new(segment(image, setup, cancel)?);

        self.lock()
            .segmentations
            .get_or_insert_with(|| Lru::new(CACHE_ENTRIES))
            .put(key, Arc::clone(&segmentation));

        Ok(segmentation)
    }

    fn lock(&self) -> MutexGuard<'_, Caches> {
        self.caches
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

fn palette(regions: &[RegionInfo]) -> Vec<String> {
    let mut colors: Vec<String> = Vec::new();

    for region in regions {
        if !colors.contains(&region.color) {
            colors.push(region.color.clone());
        }
    }

    colors
}

fn trace_handle(source_key: &str, options: &TraceOptions) -> String {
    format!("{source_key}:lineart{}", options.key())
}
