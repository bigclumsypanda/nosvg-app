use resvg::tiny_skia::{FillRule, Mask, Path, Transform};
use vtracer::ir::MultiPath;
use vtracer::{CancelToken, VectorDoc};

use super::error::VectorizeError;
use super::graph::{skia_path, Canvas, RegionGraph};
use super::jobs::checkpoint;
use super::types::{RegionInfo, ShapeFit, TwinOf};

const MIN_PIXELS: usize = 64;

const FIT_IOU: f64 = 0.9;

const SIMPLER_SLACK: f64 = 0.03;

const ROUND_AXES: f64 = 0.05;

const UPRIGHT_DEGREES: f64 = 4.0;

const RING_OFFSET: f64 = 0.1;

const RING_RAYS: usize = 96;

const RING_AGREEMENT: f64 = 0.45;
const RING_ARC: f64 = 0.25;

const RING_SLACK: f64 = 0.05;
const RING_SLACK_PIXELS: f64 = 1.5;

const RING_THICKNESS: f64 = 1.1;

const TWIN_IOU: f64 = 0.9;

const TWIN_SIZE: f64 = 0.1;

struct Outline {
    x0: usize,
    y0: usize,
    width: usize,
    height: usize,
    inside: Vec<bool>,
    area: usize,
    cx: f64,
    cy: f64,
    mu20: f64,
    mu02: f64,
    mu11: f64,
}

impl Outline {
    fn covers(&self, x: i64, y: i64) -> bool {
        let (Ok(lx), Ok(ly)) = (
            usize::try_from(x - self.x0 as i64),
            usize::try_from(y - self.y0 as i64),
        ) else {
            return false;
        };

        lx < self.width && ly < self.height && self.inside[ly * self.width + lx]
    }
}

#[derive(Clone, Copy)]
enum Candidate {
    Circle {
        cx: f64,
        cy: f64,
        r: f64,
    },
    Rect {
        cx: f64,
        cy: f64,
        width: f64,
        height: f64,
    },
    Ellipse {
        cx: f64,
        cy: f64,
        rx: f64,
        ry: f64,
        angle: f64,
    },
    Ring {
        cx: f64,
        cy: f64,
        r: f64,
        inner: f64,
    },
}

#[derive(Clone, Copy)]
struct Disc {
    cx: f64,
    cy: f64,
    r: f64,
}

impl Candidate {
    fn contains(&self, x: f64, y: f64) -> bool {
        match *self {
            Self::Circle { cx, cy, r } => (x - cx).hypot(y - cy) <= r,
            Self::Rect {
                cx,
                cy,
                width,
                height,
            } => (x - cx).abs() <= width / 2.0 && (y - cy).abs() <= height / 2.0,
            Self::Ellipse {
                cx,
                cy,
                rx,
                ry,
                angle,
            } => {
                let (sin, cos) = angle.to_radians().sin_cos();
                let (dx, dy) = (x - cx, y - cy);
                let (u, v) = (dx * cos + dy * sin, -dx * sin + dy * cos);

                (u / rx).powi(2) + (v / ry).powi(2) <= 1.0
            }
            Self::Ring { cx, cy, r, inner } => {
                let distance = (x - cx).hypot(y - cy);

                distance <= r && distance >= inner
            }
        }
    }

    fn bounds(&self) -> [f64; 4] {
        match *self {
            Self::Circle { cx, cy, r } | Self::Ring { cx, cy, r, .. } => {
                [cx - r, cy - r, cx + r, cy + r]
            }
            Self::Rect {
                cx,
                cy,
                width,
                height,
            } => [
                cx - width / 2.0,
                cy - height / 2.0,
                cx + width / 2.0,
                cy + height / 2.0,
            ],
            Self::Ellipse { cx, cy, rx, ry, .. } => {
                let reach = rx.max(ry);

                [cx - reach, cy - reach, cx + reach, cy + reach]
            }
        }
    }

    fn scaled(&self, scale: f64, iou: f64, agree: Option<f64>) -> ShapeFit {
        let iou = round2(iou);

        match *self {
            Self::Circle { cx, cy, r } => ShapeFit::Circle {
                cx: round2(cx * scale),
                cy: round2(cy * scale),
                r: round2(r * scale),
                iou,
            },
            Self::Rect {
                cx,
                cy,
                width,
                height,
            } => ShapeFit::Rect {
                x: round2((cx - width / 2.0) * scale),
                y: round2((cy - height / 2.0) * scale),
                width: round2(width * scale),
                height: round2(height * scale),
                iou,
            },
            Self::Ellipse {
                cx,
                cy,
                rx,
                ry,
                angle,
            } => ShapeFit::Ellipse {
                cx: round2(cx * scale),
                cy: round2(cy * scale),
                rx: round2(rx * scale),
                ry: round2(ry * scale),
                angle: round2(angle),
                iou,
            },
            Self::Ring { cx, cy, r, inner } => ShapeFit::Ring {
                cx: round2(cx * scale),
                cy: round2(cy * scale),
                r: round2(r * scale),
                inner: round2(inner * scale),
                iou,
                agree: agree.map(round2),
            },
        }
    }
}

pub fn annotate(
    doc: &VectorDoc,
    graph: &mut RegionGraph,
    canvas: &Canvas<'_>,
    cancel: &CancelToken,
) -> Result<(), VectorizeError> {
    let mut outlines: Vec<Option<Outline>> = Vec::with_capacity(doc.shapes.len());

    for shape in &doc.shapes {
        checkpoint(cancel)?;
        outlines.push(skia_path(&shape.path).and_then(|path| outline(&path, canvas)));
    }

    for ((region, found), shape) in graph.regions.iter_mut().zip(&outlines).zip(&doc.shapes) {
        region.fit = found.as_ref().and_then(|outline| {
            fit(outline, canvas.scale).or_else(|| ring(&shape.path, outline, canvas))
        });
    }

    checkpoint(cancel)?;
    link_twins(&mut graph.regions, &outlines);

    Ok(())
}

fn outline(path: &Path, canvas: &Canvas<'_>) -> Option<Outline> {
    let rect = path.compute_tight_bounds().unwrap_or_else(|| path.bounds());
    let x0 = (rect.left().floor().max(0.0) as usize).min(canvas.width);
    let y0 = (rect.top().floor().max(0.0) as usize).min(canvas.height);
    let x1 = (rect.right().ceil().max(0.0) as usize).min(canvas.width);
    let y1 = (rect.bottom().ceil().max(0.0) as usize).min(canvas.height);
    let mut mask = Mask::new((x1 - x0) as u32, (y1 - y0) as u32)?;

    mask.fill_path(
        path,
        FillRule::Winding,
        true,
        Transform::from_translate(-(x0 as f32), -(y0 as f32)),
    );

    let width = x1 - x0;
    let height = y1 - y0;
    let inside: Vec<bool> = mask.data().iter().map(|&value| value >= 128).collect();
    let mut area = 0usize;
    let (mut sx, mut sy) = (0.0, 0.0);

    for (index, _) in inside.iter().enumerate().filter(|(_, &on)| on) {
        area += 1;
        sx += (x0 + index % width) as f64 + 0.5;
        sy += (y0 + index / width) as f64 + 0.5;
    }

    if area < MIN_PIXELS {
        return None;
    }

    let (cx, cy) = (sx / area as f64, sy / area as f64);
    let (mut mu20, mut mu02, mut mu11) = (0.0, 0.0, 0.0);

    for (index, _) in inside.iter().enumerate().filter(|(_, &on)| on) {
        let dx = (x0 + index % width) as f64 + 0.5 - cx;
        let dy = (y0 + index / width) as f64 + 0.5 - cy;

        mu20 += dx * dx;
        mu02 += dy * dy;
        mu11 += dx * dy;
    }

    let count = area as f64;

    Some(Outline {
        x0,
        y0,
        width,
        height,
        inside,
        area,
        cx,
        cy,
        mu20: mu20 / count,
        mu02: mu02 / count,
        mu11: mu11 / count,
    })
}

fn fit(shape: &Outline, scale: f64) -> Option<ShapeFit> {
    let candidates = candidates(shape);
    let scored: Vec<(Candidate, f64)> = candidates
        .iter()
        .map(|&candidate| (candidate, iou(shape, &candidate)))
        .collect();
    let best = scored.iter().map(|(_, score)| *score).fold(0.0, f64::max);

    scored
        .into_iter()
        .find(|(_, score)| *score >= best - SIMPLER_SLACK)
        .filter(|(_, score)| *score >= FIT_IOU)
        .map(|(candidate, score)| candidate.scaled(scale, score, None))
}

fn ring(path: &MultiPath, whole: &Outline, canvas: &Canvas<'_>) -> Option<ShapeFit> {
    if path.subpaths.len() < 2 {
        return None;
    }

    let mut parts: Vec<Outline> = path
        .subpaths
        .iter()
        .filter_map(|subpath| {
            let mut alone = MultiPath::new();

            alone.push(subpath.clone());
            skia_path(&alone).and_then(|filled| outline(&filled, canvas))
        })
        .collect();

    parts.sort_by_key(|part| std::cmp::Reverse(part.area));

    if parts.len() < 2 {
        return None;
    }

    if let (Some(outer), Some(hole)) = (disc(&parts[0]), disc(&parts[1])) {
        let concentric = (hole.cx - outer.cx).hypot(hole.cy - outer.cy) <= outer.r * RING_OFFSET;
        let candidate = Candidate::Ring {
            cx: outer.cx,
            cy: outer.cy,
            r: outer.r,
            inner: hole.r,
        };
        let score = iou(whole, &candidate);

        if concentric && hole.r < outer.r && score >= FIT_IOU {
            return Some(candidate.scaled(canvas.scale, score, None));
        }
    }

    let (hole, r, agree) = parts[1..]
        .iter()
        .filter_map(disc)
        .find_map(|hole| outer_edge(whole, hole).map(|(r, agree)| (hole, r, agree)))?;
    let candidate = Candidate::Ring {
        cx: hole.cx,
        cy: hole.cy,
        r,
        inner: hole.r,
    };

    Some(candidate.scaled(canvas.scale, iou(whole, &candidate), Some(agree)))
}

fn disc(part: &Outline) -> Option<Disc> {
    let r = (part.area as f64 / std::f64::consts::PI).sqrt();
    let circle = Candidate::Circle {
        cx: part.cx,
        cy: part.cy,
        r,
    };

    (iou(part, &circle) >= FIT_IOU).then_some(Disc {
        cx: part.cx,
        cy: part.cy,
        r,
    })
}

fn outer_edge(whole: &Outline, hole: Disc) -> Option<(f64, f64)> {
    let reach = (whole.width + whole.height) as f64;
    let ends: Vec<f64> = (0..RING_RAYS)
        .map(|ray| {
            let (sin, cos) = (ray as f64 / RING_RAYS as f64 * std::f64::consts::TAU).sin_cos();
            let mut distance = hole.r + 1.5;

            while distance < reach
                && whole.covers(
                    (hole.cx + distance * cos).floor() as i64,
                    (hole.cy + distance * sin).floor() as i64,
                )
            {
                distance += 0.5;
            }

            distance
        })
        .collect();

    let agreeing = |r: f64| {
        let slack = (r * RING_SLACK).max(RING_SLACK_PIXELS);

        ends.iter()
            .map(|&end| (end - r).abs() <= slack)
            .collect::<Vec<bool>>()
    };
    let count = |r: f64| agreeing(r).into_iter().filter(|&on| on).count();
    let mode = ends
        .iter()
        .copied()
        .max_by(|left, right| count(*left).cmp(&count(*right)).then(right.total_cmp(left)))?;
    let mut close: Vec<f64> = ends
        .iter()
        .zip(agreeing(mode))
        .filter_map(|(&end, on)| on.then_some(end))
        .collect();

    close.sort_by(f64::total_cmp);

    let r = close[close.len() / 2];
    let on = agreeing(r);
    let agree = on.iter().filter(|&&agrees| agrees).count() as f64 / RING_RAYS as f64;

    (r >= hole.r * RING_THICKNESS
        && agree >= RING_AGREEMENT
        && longest_run(&on) as f64 >= RING_RAYS as f64 * RING_ARC)
        .then_some((r, agree))
}

fn longest_run(on: &[bool]) -> usize {
    if on.iter().all(|&agrees| agrees) {
        return on.len();
    }

    let (mut best, mut run) = (0, 0);

    for &agrees in on.iter().chain(on) {
        run = if agrees { run + 1 } else { 0 };
        best = best.max(run);
    }

    best
}

fn candidates(shape: &Outline) -> [Candidate; 3] {
    let (cx, cy) = (shape.cx, shape.cy);
    let half = (shape.mu20 + shape.mu02) / 2.0;
    let spread = (((shape.mu20 - shape.mu02) / 2.0).powi(2) + shape.mu11.powi(2)).sqrt();
    let major = 2.0 * (half + spread).max(0.0).sqrt();
    let minor = 2.0 * (half - spread).max(0.0).sqrt();
    let turned = 0.5
        * (2.0 * shape.mu11)
            .atan2(shape.mu20 - shape.mu02)
            .to_degrees();

    let ellipse = if turned.abs() < UPRIGHT_DEGREES || major - minor < major * ROUND_AXES {
        Candidate::Ellipse {
            cx,
            cy,
            rx: major,
            ry: minor,
            angle: 0.0,
        }
    } else if (turned.abs() - 90.0).abs() < UPRIGHT_DEGREES {
        Candidate::Ellipse {
            cx,
            cy,
            rx: minor,
            ry: major,
            angle: 0.0,
        }
    } else {
        Candidate::Ellipse {
            cx,
            cy,
            rx: major,
            ry: minor,
            angle: turned,
        }
    };

    [
        Candidate::Circle {
            cx,
            cy,
            r: (shape.area as f64 / std::f64::consts::PI).sqrt(),
        },
        Candidate::Rect {
            cx,
            cy,
            width: (12.0 * shape.mu20).sqrt(),
            height: (12.0 * shape.mu02).sqrt(),
        },
        ellipse,
    ]
}

fn iou(shape: &Outline, candidate: &Candidate) -> f64 {
    let [bx0, by0, bx1, by1] = candidate.bounds();
    let x0 = (bx0.floor() as i64).min(shape.x0 as i64);
    let y0 = (by0.floor() as i64).min(shape.y0 as i64);
    let x1 = (bx1.ceil() as i64).max((shape.x0 + shape.width) as i64);
    let y1 = (by1.ceil() as i64).max((shape.y0 + shape.height) as i64);
    let (mut both, mut either) = (0usize, 0usize);

    for y in y0..y1 {
        for x in x0..x1 {
            let on_shape = shape.covers(x, y);
            let on_candidate = candidate.contains(x as f64 + 0.5, y as f64 + 0.5);

            both += usize::from(on_shape && on_candidate);
            either += usize::from(on_shape || on_candidate);
        }
    }

    both as f64 / either.max(1) as f64
}

fn link_twins(regions: &mut [RegionInfo], outlines: &[Option<Outline>]) {
    for later in 1..outlines.len().min(regions.len()) {
        let Some(shape) = &outlines[later] else {
            continue;
        };

        if regions[later].background {
            continue;
        }

        let found = (0..later).find_map(|earlier| {
            let other = outlines[earlier].as_ref()?;
            let alike = regions[earlier].color == regions[later].color
                && !regions[earlier].background
                && similar(other, shape);

            if !alike {
                return None;
            }

            [false, true]
                .into_iter()
                .map(|mirrored| (mirrored, shifted_iou(other, shape, mirrored)))
                .filter(|(_, score)| *score >= TWIN_IOU)
                .max_by(|left, right| left.1.total_cmp(&right.1))
                .map(|(mirrored, score)| TwinOf {
                    id: regions[earlier].id.clone(),
                    iou: round2(score),
                    mirrored,
                })
        });

        regions[later].same = found;
    }
}

fn similar(first: &Outline, second: &Outline) -> bool {
    let close = |a: f64, b: f64| (a - b).abs() <= a.max(b) * TWIN_SIZE + 2.0;

    close(first.area as f64, second.area as f64)
        && close(first.width as f64, second.width as f64)
        && close(first.height as f64, second.height as f64)
}

fn shifted_iou(first: &Outline, second: &Outline, mirrored: bool) -> f64 {
    let mut both = 0usize;

    for (index, _) in first.inside.iter().enumerate().filter(|(_, &on)| on) {
        let x = (first.x0 + index % first.width) as f64 + 0.5;
        let y = (first.y0 + index / first.width) as f64 + 0.5;
        let dx = if mirrored { first.cx - x } else { x - first.cx };
        let tx = (second.cx + dx).floor() as i64;
        let ty = (second.cy + y - first.cy).floor() as i64;

        both += usize::from(second.covers(tx, ty));
    }

    both as f64 / (first.area + second.area - both).max(1) as f64
}

fn round2(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;
    use resvg::tiny_skia::PathBuilder;

    fn canvas_outline(path: Path) -> Outline {
        let opaque = |_: usize| true;
        let canvas = Canvas {
            width: 200,
            height: 200,
            opaque: &opaque,
            scale: 2.0,
        };

        outline(&path, &canvas).expect("outline")
    }

    #[test]
    fn fits_the_simplest_primitive_in_source_pixels() {
        let circle = canvas_outline(PathBuilder::from_circle(60.0, 50.0, 30.0).expect("circle"));
        let rect = canvas_outline(PathBuilder::from_rect(
            resvg::tiny_skia::Rect::from_xywh(10.0, 120.0, 120.0, 40.0).expect("rect"),
        ));
        let oval = canvas_outline(
            PathBuilder::from_oval(
                resvg::tiny_skia::Rect::from_xywh(100.0, 20.0, 80.0, 40.0).expect("oval"),
            )
            .expect("oval"),
        );

        let Some(ShapeFit::Circle { cx, cy, r, iou }) = fit(&circle, 2.0) else {
            panic!("no circle");
        };

        assert!(
            (cx - 120.0).abs() < 1.0 && (cy - 100.0).abs() < 1.0 && (r - 60.0).abs() < 1.5,
            "{cx} {cy} {r}"
        );
        assert!(iou > 0.97);
        assert!(
            matches!(fit(&rect, 1.0), Some(ShapeFit::Rect { width, height, .. }) if (width - 120.0).abs() < 2.0 && (height - 40.0).abs() < 2.0)
        );
        assert!(
            matches!(fit(&oval, 1.0), Some(ShapeFit::Ellipse { rx, ry, angle, .. }) if (rx - 40.0).abs() < 1.5 && (ry - 20.0).abs() < 1.5 && angle == 0.0)
        );
    }

    fn polygon(points: impl Iterator<Item = (f64, f64)>) -> vtracer::ir::SubPath {
        let mut subpath = vtracer::ir::SubPath::new();

        subpath.commands = points
            .enumerate()
            .map(|(index, (x, y))| {
                let point = visioncortex::PointF64::new(x, y);

                if index == 0 {
                    vtracer::ir::PathCmd::MoveTo(point)
                } else {
                    vtracer::ir::PathCmd::LineTo(point)
                }
            })
            .chain(std::iter::once(vtracer::ir::PathCmd::Close))
            .collect();

        subpath
    }

    fn round(radius: f64, clockwise: bool) -> vtracer::ir::SubPath {
        let sign = if clockwise { 1.0 } else { -1.0 };

        polygon((0..64).map(|step| {
            let turn = f64::from(step) / 64.0 * std::f64::consts::TAU * sign;

            (100.0 + radius * turn.cos(), 100.0 + radius * turn.sin())
        }))
    }

    fn ring_of(outer: vtracer::ir::SubPath, hole: vtracer::ir::SubPath) -> Option<ShapeFit> {
        let opaque = |_: usize| true;
        let canvas = Canvas {
            width: 200,
            height: 200,
            opaque: &opaque,
            scale: 1.0,
        };
        let mut path = MultiPath::new();

        path.push(outer);
        path.push(hole);

        let whole = outline(&skia_path(&path).expect("path"), &canvas).expect("outline");

        assert!(fit(&whole, 1.0).is_none());

        ring(&path, &whole, &canvas)
    }

    #[test]
    fn a_disc_with_a_round_hole_is_a_ring() {
        assert!(
            matches!(ring_of(round(40.0, true), round(25.0, false)), Some(ShapeFit::Ring { r, inner, agree: None, .. }) if (r - 40.0).abs() < 1.5 && (inner - 25.0).abs() < 1.5)
        );
    }

    #[test]
    fn a_cog_around_a_round_hole_is_no_ring() {
        let cog = polygon((0..12).flat_map(|tooth| {
            let start = f64::from(tooth) * std::f64::consts::TAU / 12.0;
            let end = start + std::f64::consts::TAU / 24.0;

            [(35.0, start), (45.0, start), (45.0, end), (35.0, end)].map(
                |(radius, turn): (f64, f64)| {
                    (100.0 + radius * turn.cos(), 100.0 + radius * turn.sin())
                },
            )
        }));

        assert!(ring_of(cog, round(20.0, false)).is_none());
    }

    #[test]
    fn a_shape_that_is_no_primitive_has_no_fit() {
        let mut builder = PathBuilder::new();

        builder.move_to(10.0, 10.0);
        builder.line_to(30.0, 10.0);
        builder.line_to(30.0, 90.0);
        builder.line_to(110.0, 90.0);
        builder.line_to(110.0, 110.0);
        builder.line_to(10.0, 110.0);
        builder.close();

        assert!(fit(&canvas_outline(builder.finish().expect("path")), 1.0).is_none());
    }

    #[test]
    fn a_moved_or_mirrored_outline_is_the_same_shape() {
        let wedge = |x: f32, flip: bool| {
            let mut builder = PathBuilder::new();
            let (near, far) = if flip { (x + 40.0, x) } else { (x, x + 40.0) };

            builder.move_to(near, 20.0);
            builder.line_to(far, 20.0);
            builder.line_to(near, 80.0);
            builder.close();

            canvas_outline(builder.finish().expect("wedge"))
        };

        assert!(shifted_iou(&wedge(10.0, false), &wedge(120.0, false), false) > 0.95);
        assert!(shifted_iou(&wedge(10.0, false), &wedge(120.0, true), false) < 0.7);
        assert!(shifted_iou(&wedge(10.0, false), &wedge(120.0, true), true) > 0.95);
    }
}
