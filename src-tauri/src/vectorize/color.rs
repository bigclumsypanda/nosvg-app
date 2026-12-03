use palette::color_difference::Ciede2000;
use palette::{FromColor, Lab, Srgb};
use visioncortex::Color;

pub fn lab(color: Color) -> Lab {
    let rgb = Srgb::new(color.r, color.g, color.b)
        .into_format::<f32>()
        .into_linear();

    Lab::from_color(rgb)
}

pub fn delta_e(left: Lab, right: Lab) -> f32 {
    left.difference(right)
}

pub fn hex(color: Color) -> String {
    format!("#{:02x}{:02x}{:02x}", color.r, color.g, color.b)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rgb(r: u8, g: u8, b: u8) -> Color {
        Color::new(r, g, b)
    }

    #[test]
    fn names_colors_and_measures_their_difference() {
        let ink = lab(rgb(20, 20, 24));
        let shadow = lab(rgb(35, 35, 38));
        let navy = lab(rgb(40, 60, 150));

        assert!(delta_e(ink, shadow) < delta_e(navy, ink));
        assert_eq!(hex(rgb(255, 8, 16)), "#ff0810");
    }
}
