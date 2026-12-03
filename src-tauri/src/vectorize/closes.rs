use std::collections::{HashSet, VecDeque};

use super::graph::NO_REGION;

const MAX_LENGTH_SHARE: f64 = 0.25;

const BACKGROUND_GAP_SHARE: f64 = 0.03;

const MIN_PART_SHARE: f64 = 0.004;

const FLOOD_SHARE: f64 = 0.25;

const MAX_TRIES: usize = 8;

const SAME_TARGET: f64 = 6.0;

pub struct CloseField<'a> {
    pub labels: &'a [u32],
    pub is_area: &'a [bool],
    pub line: &'a [bool],
    pub size: (usize, usize),
}

impl CloseField<'_> {
    fn area_at(&self, index: usize) -> Option<u32> {
        let label = self.labels[index];

        if label == NO_REGION {
            return None;
        }

        self.is_area
            .get(label as usize)
            .copied()
            .unwrap_or(false)
            .then_some(label)
    }

    pub fn suggest(
        &self,
        end: usize,
        direction: [f64; 2],
        half_width: f64,
        (area, background): (u32, bool),
    ) -> Option<[f64; 4]> {
        let (width, height) = self.size;
        let (ex, ey) = ((end % width) as f64, (end / width) as f64);
        let share = if background {
            BACKGROUND_GAP_SHARE
        } else {
            MAX_LENGTH_SHARE
        };
        let reach = share * width.max(height) as f64;
        let own = 2.0 * half_width + 3.0;
        let mut targets: Vec<(f64, usize)> = Vec::new();
        let (x0, x1) = (
            (ex - reach).max(0.0) as usize,
            ((ex + reach) as usize).min(width - 1),
        );
        let (y0, y1) = (
            (ey - reach).max(0.0) as usize,
            ((ey + reach) as usize).min(height - 1),
        );

        for y in y0..=y1 {
            for x in x0..=x1 {
                let index = y * width + x;

                if !self.line[index] {
                    continue;
                }

                let (dx, dy) = (x as f64 - ex, y as f64 - ey);
                let distance = dx.hypot(dy);

                if distance <= own
                    || distance > reach
                    || dx * direction[0] + dy * direction[1] < -0.25 * distance
                {
                    continue;
                }

                targets.push((distance, index));
            }
        }

        targets.sort_by(|left, right| left.0.total_cmp(&right.0));

        let mut tried: Vec<(f64, f64)> = Vec::new();

        for &(_, target) in &targets {
            if tried.len() >= MAX_TRIES {
                break;
            }

            let (tx, ty) = ((target % width) as f64, (target / width) as f64);

            if tried
                .iter()
                .any(|&(x, y)| (x - tx).hypot(y - ty) < SAME_TARGET)
                || !self.crosses_only(area, (ex, ey), (tx, ty), half_width)
            {
                continue;
            }

            tried.push((tx, ty));

            if self.splits((ex, ey), (tx, ty)) {
                return Some([ex, ey, tx, ty]);
            }
        }

        None
    }

    fn crosses_only(
        &self,
        area: u32,
        (ax, ay): (f64, f64),
        (bx, by): (f64, f64),
        half_width: f64,
    ) -> bool {
        let width = self.size.0;
        let length = (bx - ax).hypot(by - ay);
        let steps = length.ceil() as usize;

        (0..=steps).all(|step| {
            let along = length * step as f64 / steps.max(1) as f64;

            if along <= half_width + 1.0 || length - along <= 3.0 {
                return true;
            }

            let t = along / length;
            let (x, y) = ((ax + (bx - ax) * t).round(), (ay + (by - ay) * t).round());
            let index = y as usize * width + x as usize;

            !self.line[index] && self.area_at(index) == Some(area)
        })
    }

    fn splits(&self, (ax, ay): (f64, f64), (bx, by): (f64, f64)) -> bool {
        let (width, height) = self.size;
        let mut cut = HashSet::new();
        let steps = (bx - ax).abs().max((by - ay).abs()).ceil() as usize;

        for step in 0..=steps {
            let t = step as f64 / steps.max(1) as f64;
            let (x, y) = (
                (ax + (bx - ax) * t).round() as i64,
                (ay + (by - ay) * t).round() as i64,
            );

            for (dx, dy) in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)] {
                let (nx, ny) = (x + dx, y + dy);

                if nx >= 0 && ny >= 0 && (nx as usize) < width && (ny as usize) < height {
                    cut.insert(ny as usize * width + nx as usize);
                }
            }
        }

        let open = |index: usize| {
            !cut.contains(&index) && !self.line[index] && self.labels[index] != NO_REGION
        };
        let length = (bx - ax).hypot(by - ay).max(1.0);
        let normal = (-(by - ay) / length, (bx - ax) / length);
        let middle = ((ax + bx) / 2.0, (ay + by) / 2.0);
        let side = |sign: f64| {
            (2..=8).find_map(|distance| {
                let (x, y) = (
                    (middle.0 + sign * normal.0 * f64::from(distance)).round(),
                    (middle.1 + sign * normal.1 * f64::from(distance)).round(),
                );
                let inside = x >= 0.0 && y >= 0.0 && (x as usize) < width && (y as usize) < height;

                inside
                    .then(|| y as usize * width + x as usize)
                    .filter(|&index| open(index))
            })
        };
        let (Some(first), Some(second)) = (side(1.0), side(-1.0)) else {
            return false;
        };
        let min = ((width * height) as f64 * MIN_PART_SHARE) as usize;
        let cap = ((width * height) as f64 * FLOOD_SHARE) as usize;

        let flood = |from: usize, to: usize| -> Option<usize> {
            let mut seen = HashSet::from([from]);
            let mut queue = VecDeque::from([from]);

            while let Some(index) = queue.pop_front() {
                if index == to {
                    return None;
                }

                if seen.len() >= cap {
                    return Some(cap);
                }

                let (x, y) = (index % width, index / width);
                let around = [
                    (x > 0).then(|| index - 1),
                    (x + 1 < width).then(|| index + 1),
                    (y > 0).then(|| index - width),
                    (y + 1 < height).then(|| index + width),
                ];

                for next in around.into_iter().flatten() {
                    if open(next) && seen.insert(next) {
                        queue.push_back(next);
                    }
                }
            }

            Some(seen.len())
        };

        match flood(first, second) {
            None => false,
            Some(size) if size < cap => {
                size >= min && flood(second, first).is_some_and(|other| other >= min)
            }
            Some(_) => flood(second, first).is_some_and(|other| other >= min && other < cap),
        }
    }
}
