mod cancellation;
mod fonts;
mod geometry;
mod layer_surface;
mod metadata;
mod raster;
mod types;
mod validation;

pub use cancellation::RenderCancellationState;
pub use fonts::warm_up_system_fonts;
pub use layer_surface::{render_layer_surface, LayerSurfaceRequest, LayerSurfaceResult};
pub use raster::render_svg;
pub use types::{RenderError, RenderErrorCode, RenderRequest, RenderResult};

pub const RENDER_ENGINE_COMPATIBILITY_KEY: &str = "resvg-0.50.0+usvg-0.50.0";

pub const MAX_RENDER_INPUT_BYTES: usize = 16 * 1024 * 1024;
pub const MAX_RENDER_DIMENSION: u32 = 16_384;
pub const MAX_RENDER_PIXELS: u64 = 64 * 1024 * 1024;
pub const MAX_RENDER_MEMORY_BYTES: u64 = 256 * 1024 * 1024;
pub const MAX_BUNDLED_FONT_BYTES: usize = 32 * 1024 * 1024;
pub const MAX_SINGLE_BUNDLED_FONT_BYTES: usize = 8 * 1024 * 1024;

pub const MAX_CANCELLED_JOBS: usize = 1024;

#[cfg(test)]
mod tests;
