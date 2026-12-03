# Render regression fixtures

These three documents are intentionally small, bounded inputs for the
canonical `resvg` renderer. They are source fixtures, not generated artwork:
each semantic layer and reference is named so a review can see why a change
affects a render.

| Fixture      | Viewport | Maximum input | Maximum pixels | Intended coverage                                        |
| ------------ | -------: | ------------: | -------------: | -------------------------------------------------------- |
| `small.svg`  |  160×120 |        24 KiB |         19,200 | One complete feature probe and subtree export            |
| `medium.svg` |  512×384 |        64 KiB |        196,608 | Nested panels, repeated effects and parameters           |
| `large.svg`  | 1024×768 |       128 KiB |        786,432 | Representative editor board, without an OOM-sized raster |

`baselines/*.png` are canonical outputs from the pinned engine in
`manifest.json`. Regression tests decode those PNGs and check dimensions,
mean channel error, luminance error, maximum channel drift and changed-pixel
ratio. Repeated canonical renders must also be byte-identical.

The performance harness never renders all fixtures concurrently. The `large`
fixture is deliberately not a large-memory test: unsafe target dimensions are
rejected before pixmap allocation using the native renderer's explicit pixel
and memory limits.
