use std::fmt::Write;

pub const ADVANCE: f64 = 0.75;

type Stroke = &'static [(f64, f64)];

fn strokes(character: char) -> &'static [Stroke] {
    match character {
        '0' => &[&[(0.0, 0.0), (0.5, 0.0), (0.5, 1.0), (0.0, 1.0), (0.0, 0.0)]],
        '1' => &[&[(0.1, 0.15), (0.25, 0.0), (0.25, 1.0)]],
        '2' => &[&[
            (0.0, 0.0),
            (0.5, 0.0),
            (0.5, 0.5),
            (0.0, 0.5),
            (0.0, 1.0),
            (0.5, 1.0),
        ]],
        '3' => &[
            &[(0.0, 0.0), (0.5, 0.0), (0.5, 1.0), (0.0, 1.0)],
            &[(0.0, 0.5), (0.5, 0.5)],
        ],
        '4' => &[
            &[(0.0, 0.0), (0.0, 0.5), (0.5, 0.5)],
            &[(0.5, 0.0), (0.5, 1.0)],
        ],
        '5' => &[&[
            (0.5, 0.0),
            (0.0, 0.0),
            (0.0, 0.5),
            (0.5, 0.5),
            (0.5, 1.0),
            (0.0, 1.0),
        ]],
        '6' => &[&[
            (0.5, 0.0),
            (0.0, 0.0),
            (0.0, 1.0),
            (0.5, 1.0),
            (0.5, 0.5),
            (0.0, 0.5),
        ]],
        '7' => &[&[(0.0, 0.0), (0.5, 0.0), (0.5, 1.0)]],
        '8' => &[
            &[(0.0, 0.0), (0.5, 0.0), (0.5, 1.0), (0.0, 1.0), (0.0, 0.0)],
            &[(0.0, 0.5), (0.5, 0.5)],
        ],
        '9' => &[&[
            (0.5, 0.5),
            (0.0, 0.5),
            (0.0, 0.0),
            (0.5, 0.0),
            (0.5, 1.0),
            (0.0, 1.0),
        ]],
        'r' => &[
            &[(0.05, 0.35), (0.05, 1.0)],
            &[(0.05, 0.6), (0.25, 0.4), (0.5, 0.4)],
        ],
        _ => &[],
    }
}

pub fn text_path(text: &str, x: f64, y: f64, height: f64) -> String {
    let mut data = String::new();

    for (index, character) in text.chars().enumerate() {
        let left = x + index as f64 * ADVANCE * height;

        for stroke in strokes(character) {
            for (point, &(px, py)) in stroke.iter().enumerate() {
                let command = if point == 0 { 'M' } else { 'L' };
                let _ = write!(
                    data,
                    "{command}{:.2} {:.2}",
                    left + px * height,
                    y + py * height
                );
            }
        }
    }

    data
}

pub fn text_width(text: &str, height: f64) -> f64 {
    (text.chars().count() as f64 * ADVANCE - (ADVANCE - 0.5)) * height
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn places_and_scales_each_glyph() {
        assert_eq!(
            text_path("1", 10.0, 20.0, 10.0),
            "M11.00 21.50L12.50 20.00L12.50 30.00"
        );
        assert!(text_path("r12", 0.0, 0.0, 10.0).contains("M8.50 1.50"));
        assert!((text_width("r12", 10.0) - 20.0).abs() < 1e-9);
        assert!("0123456789r"
            .chars()
            .all(|character| !strokes(character).is_empty()));
    }
}
