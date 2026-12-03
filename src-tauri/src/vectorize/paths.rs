use std::fmt::Write;

use visioncortex::PointF64;
use vtracer::ir::{MultiPath, PathCmd};

pub fn path_data(path: &MultiPath, scale: f64) -> String {
    let mut data = String::new();

    for subpath in &path.subpaths {
        for command in &subpath.commands {
            match command {
                PathCmd::MoveTo(point) => push(&mut data, 'M', &[*point], scale),
                PathCmd::LineTo(point) => push(&mut data, 'L', &[*point], scale),
                PathCmd::CubicTo(first, second, end) => {
                    push(&mut data, 'C', &[*first, *second, *end], scale)
                }
                PathCmd::Close => data.push('Z'),
            }
        }
    }

    data
}

fn push(data: &mut String, command: char, points: &[PointF64], scale: f64) {
    data.push(command);

    for (index, point) in points.iter().enumerate() {
        if index > 0 {
            data.push(' ');
        }

        let _ = write!(
            data,
            "{} {}",
            number(point.x * scale),
            number(point.y * scale)
        );
    }
}

pub(super) fn number(value: f64) -> String {
    let rounded = (value * 100.0).round() / 100.0;
    let text = format!("{rounded:.2}");
    let trimmed = text.trim_end_matches('0').trim_end_matches('.');

    if trimmed == "-0" {
        "0".to_string()
    } else {
        trimmed.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use vtracer::ir::SubPath;

    #[test]
    fn writes_scaled_absolute_commands() {
        let mut subpath = SubPath::new();
        subpath.commands = vec![
            PathCmd::MoveTo(PointF64::new(1.0, 2.0)),
            PathCmd::LineTo(PointF64::new(3.25, 2.0)),
            PathCmd::CubicTo(
                PointF64::new(1.0, 1.0),
                PointF64::new(2.0, 2.0),
                PointF64::new(0.0, 0.0),
            ),
            PathCmd::Close,
        ];
        let mut path = MultiPath::new();
        path.push(subpath);

        assert_eq!(path_data(&path, 2.0), "M2 4L6.5 4C2 2 4 4 0 0Z");
    }
}
