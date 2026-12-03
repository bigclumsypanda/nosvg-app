use vtracer::{Clustering, Config, FitMode, Hierarchical};

use super::types::TraceOptions;

#[derive(Debug, Clone)]
pub struct TraceSetup {
    pub config: Config,
}

impl TraceSetup {
    pub fn line_art(options: &TraceOptions) -> Self {
        let factor = 2f64.powf(1.0 - 2.0 * options.detail.clamp(0.0, 1.0));
        let config = Config {
            clustering: Clustering::Binary,
            hierarchical: Hierarchical::Stacked,
            mode: FitMode::Spline,
            filter_speckle: ((4.0 * factor).round() as usize).max(1),
            simplify: Some(factor),
            optimize: 0,
            ..Config::default()
        };

        Self { config }
    }
}
