pub const FAR: u32 = u32::MAX / 2;

pub fn chamfer(distance: &mut [u32], width: usize, height: usize) {
    let relax = |distance: &mut [u32], index: usize, from: usize, cost: u32| {
        let candidate = distance[from].saturating_add(cost);

        if candidate < distance[index] {
            distance[index] = candidate;
        }
    };

    for y in 0..height {
        for x in 0..width {
            let index = y * width + x;

            if x > 0 {
                relax(distance, index, index - 1, 3);
            }
            if y > 0 {
                relax(distance, index, index - width, 3);
            }
            if x > 0 && y > 0 {
                relax(distance, index, index - width - 1, 4);
            }
            if x + 1 < width && y > 0 {
                relax(distance, index, index - width + 1, 4);
            }
        }
    }

    for y in (0..height).rev() {
        for x in (0..width).rev() {
            let index = y * width + x;

            if x + 1 < width {
                relax(distance, index, index + 1, 3);
            }
            if y + 1 < height {
                relax(distance, index, index + width, 3);
            }
            if x + 1 < width && y + 1 < height {
                relax(distance, index, index + width + 1, 4);
            }
            if x > 0 && y + 1 < height {
                relax(distance, index, index + width - 1, 4);
            }
        }
    }
}

pub fn inside_distance(mask: &[bool], width: usize, height: usize) -> Vec<f32> {
    let mut distance: Vec<u32> = mask
        .iter()
        .map(|&inside| if inside { FAR } else { 0 })
        .collect();

    chamfer(&mut distance, width, height);

    distance
        .into_iter()
        .map(|value| value.min(FAR) as f32 / 3.0)
        .collect()
}

pub fn neighbors8(index: usize, width: usize, height: usize) -> impl Iterator<Item = usize> {
    let (x, y) = ((index % width) as i64, (index / width) as i64);

    [
        (-1, -1),
        (0, -1),
        (1, -1),
        (-1, 0),
        (1, 0),
        (-1, 1),
        (0, 1),
        (1, 1),
    ]
    .into_iter()
    .filter_map(move |(dx, dy)| {
        let (nx, ny) = (x + dx, y + dy);

        (nx >= 0 && ny >= 0 && (nx as usize) < width && (ny as usize) < height)
            .then(|| ny as usize * width + nx as usize)
    })
}
