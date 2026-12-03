use super::source::SourceImage;

const DARK: u8 = 128;

const DARK_FILL_SHARE: f64 = 0.3;

const INK_EDGE: usize = 2;

pub fn line_pixels(image: &SourceImage) -> Vec<bool> {
    let (width, height) = (image.width() as usize, image.height() as usize);
    let pixels = image.rgba.as_raw();
    let luminance: Vec<u8> = (0..width * height)
        .map(|index| {
            let [r, g, b] = [
                pixels[index * 4],
                pixels[index * 4 + 1],
                pixels[index * 4 + 2],
            ];

            ((u32::from(r) * 299 + u32::from(g) * 587 + u32::from(b) * 114) / 1000) as u8
        })
        .collect();
    let dark: Vec<bool> = (0..width * height)
        .map(|index| image.is_opaque(index) && luminance[index] < DARK)
        .collect();
    let line_tone = line_tone(&luminance, &dark);

    if line_tone < DARK {
        let ink: Vec<bool> = (0..width * height)
            .map(|index| dark[index] && luminance[index] < line_tone)
            .collect();
        let edge = dilate(&ink, (width, height), INK_EDGE);

        return (0..width * height)
            .map(|index| ink[index] || (dark[index] && edge[index]))
            .collect();
    }

    dark
}

fn line_tone(luminance: &[u8], dark: &[bool]) -> u8 {
    let mut histogram = [0u64; DARK as usize];

    for (&value, &on) in luminance.iter().zip(dark) {
        if on {
            histogram[value as usize] += 1;
        }
    }

    let total: u64 = histogram.iter().sum();
    let sum: f64 = histogram
        .iter()
        .enumerate()
        .map(|(value, &count)| value as f64 * count as f64)
        .sum();
    let (mut below, mut below_sum) = (0u64, 0f64);
    let mut best = (0f64, DARK, 0f64);

    for split in 1..DARK {
        below += histogram[split as usize - 1];
        below_sum += (split - 1) as f64 * histogram[split as usize - 1] as f64;

        let above = total - below;

        if below == 0 || above == 0 {
            continue;
        }

        let (low, high) = (below_sum / below as f64, (sum - below_sum) / above as f64);
        let spread = below as f64 * above as f64 * (high - low).powi(2);

        if spread > best.0 {
            best = (spread, split, above as f64 / total as f64);
        }
    }

    if best.2 > DARK_FILL_SHARE {
        best.1
    } else {
        DARK
    }
}

pub fn dilate(mask: &[bool], size: (usize, usize), radius: usize) -> Vec<bool> {
    square(mask, size, radius)
}

fn square(mask: &[bool], (width, height): (usize, usize), radius: usize) -> Vec<bool> {
    let pass = |source: &[bool], horizontal: bool| -> Vec<bool> {
        let mut out = vec![false; source.len()];

        for y in 0..height {
            for x in 0..width {
                let (along, length) = if horizontal { (x, width) } else { (y, height) };
                let from = along.saturating_sub(radius);
                let to = (along + radius).min(length - 1);
                let at = |step: usize| {
                    if horizontal {
                        source[y * width + step]
                    } else {
                        source[step * width + x]
                    }
                };

                out[y * width + x] = (from..=to).any(at);
            }
        }

        out
    };

    pass(&pass(mask, true), false)
}

pub fn without_cracks(lines: &[bool], (width, height): (usize, usize), speck: usize) -> Vec<bool> {
    let mut filled = lines.to_vec();
    let mut seen = vec![false; lines.len()];
    let mut stack = Vec::new();

    for start in 0..lines.len() {
        if lines[start] || seen[start] {
            continue;
        }

        let mut hole = vec![start];
        let mut open = false;

        seen[start] = true;
        stack.push(start);

        while let Some(index) = stack.pop() {
            let (x, y) = (index % width, index / width);

            open |= x == 0 || y == 0 || x + 1 == width || y + 1 == height;

            let around = [
                (x > 0).then(|| index - 1),
                (x + 1 < width).then(|| index + 1),
                (y > 0).then(|| index - width),
                (y + 1 < height).then(|| index + width),
            ];

            for next in around.into_iter().flatten() {
                if !lines[next] && !seen[next] {
                    seen[next] = true;
                    hole.push(next);
                    stack.push(next);
                }
            }
        }

        if !open && hole.len() < speck {
            for index in hole {
                filled[index] = true;
            }
        }
    }

    filled
}

pub fn as_picture(image: &SourceImage, lines: &[bool]) -> SourceImage {
    let mut rgba = image.rgba.clone();

    for (index, pixel) in rgba.pixels_mut().enumerate() {
        let tone = if lines[index] { 0 } else { 255 };

        pixel.0 = [tone, tone, tone, pixel.0[3]];
    }

    SourceImage {
        rgba,
        ..image.clone()
    }
}
