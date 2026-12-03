// vtracer keys transparency only when it guesses so (never in watershed), so transparent pixels are keyed and cut out here.

use std::collections::HashSet;

use visioncortex::{Color, ColorImage};
use vtracer::frontend::Frontend;
use vtracer::ir::{Layer, Paint};
use vtracer::progress::Ctx;
use vtracer::{CancelToken, Segmentation, VectorDoc};

use super::error::VectorizeError;
use super::setup::TraceSetup;
use super::source::SourceImage;

pub fn segment(
    image: &SourceImage,
    setup: &TraceSetup,
    cancel: &CancelToken,
) -> Result<Segmentation, VectorizeError> {
    let (keyed, outside, key) = keyed_image(image);
    let mut pipeline = setup.config.build()?;

    pipeline.frontend = Box::new(KeyedFrontend {
        inner: pipeline.frontend,
        outside,
        key,
    });

    Ok(pipeline.segment_with_progress(&keyed, cancel, &mut |_| {})?)
}

pub fn compose(
    seg: &Segmentation,
    setup: &TraceSetup,
    cancel: &CancelToken,
) -> Result<VectorDoc, VectorizeError> {
    let mut pipeline = setup.config.build()?;

    pipeline.color_fitters = Vec::new();
    pipeline.optimizers = Vec::new();

    Ok(pipeline.finish_with_progress(seg, cancel, &mut |_| {})?)
}

fn keyed_image(image: &SourceImage) -> (ColorImage, Vec<bool>, Color) {
    let width = image.width() as usize;
    let height = image.height() as usize;
    let total = width * height;
    let outside: Vec<bool> = (0..total).map(|index| !image.is_opaque(index)).collect();
    let mut pixels = image.rgba.as_raw().clone();
    let key = unused_color(&pixels, &outside);

    for (index, &transparent) in outside.iter().enumerate() {
        let pixel = &mut pixels[index * 4..index * 4 + 4];

        if transparent {
            pixel.copy_from_slice(&[key.r, key.g, key.b, 255]);
        } else {
            pixel[3] = 255;
        }
    }

    (
        ColorImage {
            pixels,
            width,
            height,
        },
        outside,
        key,
    )
}

fn unused_color(pixels: &[u8], outside: &[bool]) -> Color {
    let used: HashSet<u32> = outside
        .iter()
        .enumerate()
        .filter(|(_, &transparent)| !transparent)
        .map(|(index, _)| {
            u32::from(pixels[index * 4]) << 16
                | u32::from(pixels[index * 4 + 1]) << 8
                | u32::from(pixels[index * 4 + 2])
        })
        .collect();

    (0u32..=0xff_ffff)
        .map(|offset| 0xff_ffff - ((offset * 0x9e37) & 0xff_ffff))
        .find(|candidate| !used.contains(candidate))
        .map_or(Color::new(255, 0, 255), |found| {
            Color::new((found >> 16) as u8, (found >> 8) as u8, found as u8)
        })
}

struct KeyedFrontend {
    inner: Box<dyn Frontend>,
    outside: Vec<bool>,
    key: Color,
}

impl KeyedFrontend {
    fn trim(&self, mut seg: Segmentation, img: &ColorImage) -> Segmentation {
        let width = seg.width as i32;

        for layer in &mut seg.layers {
            self.trim_layer(layer, width);

            if layer.paint.color() == self.key {
                layer.paint = Paint::Solid(mean_color(layer, img));
            }
        }

        seg.layers.retain(|layer| layer.mask.area() > 0);
        seg
    }

    fn trim_layer(&self, layer: &mut Layer, width: i32) {
        let mask = &mut layer.mask;

        for y in 0..mask.image.height {
            for x in 0..mask.image.width {
                let gx = mask.offset.x + x as i32;
                let gy = mask.offset.y + y as i32;
                let index = (gy * width + gx) as usize;

                if mask.image.get_pixel(x, y) && self.outside.get(index).copied().unwrap_or(true) {
                    mask.image.set_pixel(x, y, false);
                }
            }
        }
    }
}

impl Frontend for KeyedFrontend {
    fn segment(&self, img: &ColorImage) -> Result<Segmentation, vtracer::Error> {
        Ok(self.trim(self.inner.segment(img)?, img))
    }

    fn segment_with(
        &self,
        img: &ColorImage,
        ctx: &mut Ctx,
    ) -> Result<Segmentation, vtracer::Error> {
        Ok(self.trim(self.inner.segment_with(img, ctx)?, img))
    }
}

fn mean_color(layer: &Layer, img: &ColorImage) -> Color {
    let mask = &layer.mask;
    let mut sum = [0u64; 3];
    let mut count = 0u64;

    for y in 0..mask.image.height {
        for x in 0..mask.image.width {
            if !mask.image.get_pixel(x, y) {
                continue;
            }

            let pixel = img.get_pixel(
                (mask.offset.x + x as i32) as usize,
                (mask.offset.y + y as i32) as usize,
            );

            sum[0] += u64::from(pixel.r);
            sum[1] += u64::from(pixel.g);
            sum[2] += u64::from(pixel.b);
            count += 1;
        }
    }

    let channel = |total: u64| (total / count.max(1)) as u8;

    Color::new(channel(sum[0]), channel(sum[1]), channel(sum[2]))
}
