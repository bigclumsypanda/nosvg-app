# Vectorize fixtures

Pictures for the vectorization engine tests (`src-tauri/src/vectorize`), drawn
for NoSVG and free of third-party rights. The tests rasterize them with resvg
and trace the result as line art (the engine's only setup: the dark shapes of
a picture, each with its exact outline), so they double as sources of known
structure:

- `lineart.svg` — black-and-white line art of a steaming cup: strokes that
  stay one shape each, the three wisps of steam one shape repeated.
- `character.svg` — a flat character on a transparent background: its dark
  details (eyes, brows, mouth) are the shapes, transparency is never one. The
  engine also traces it as a noisy quality-40 JPEG (`character-jpeg`).
- `inked.svg` — a red suit with a black web pattern and blue sleeves outlined
  in ink: dark and intricate enough that line art reads it as one shape.
- `sprite.svg` — a small game sprite, mostly transparent.
- `logo.svg` — a geometric logo: circles, triangles and a bar in two brand
  colors, the case where fitted primitives (a ring, a rectangle) beat traced
  curves.

The evaluation has two halves, each with its own baseline:

- **Engine** — `baseline.json` records what the engine makes of each picture
  (regions, size of the region list, SSIM of the engine's own render against
  the picture); `src-tauri/src/vectorize/evaluation.rs` fails when a change
  makes any of them clearly worse.
- **Product** — `traces/` holds the engine's trace of each picture
  (the Rust evaluation fails while they differ from what the engine traces
  now), and `tests/Application/Agents/Vectorization/VectorizationEvaluation.test.ts`
  runs them through the real `trace_image` and `import_trace` results and the
  automatic import into a frame, rendered in paint order. `product-baseline.json`
  records the text the model reads, the layers and the SSIM of the imported
  layers against the picture; the test fails on more than +20% text, on a
  loop over 3000 tokens, or on SSIM down by more than 0.02.

Rewrite them on purpose, engine first:

```bash
NOSVG_VECTORIZE_UPDATE_BASELINE=1 cargo test --manifest-path src-tauri/Cargo.toml --lib vectorize::evaluation
NOSVG_VECTORIZE_UPDATE_BASELINE=1 pnpm exec vitest run tests/Application/Agents/Vectorization/VectorizationEvaluation.test.ts
```
