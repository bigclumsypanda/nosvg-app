# Landing page notes

Not deployed: only `site/www` is published.

## Preview

`node site/preview.mjs` serves `site/www` at http://127.0.0.1:4317/nosvg-app/, the same base path GitHub Pages uses.
The page calls `https://api.github.com/repos/bigclumsypanda/nosvg-app/releases/latest` for file names and sizes; without it every download link points at the Releases page.

## SVG gotchas (khe-svg notes, kept here instead of in the skill)

- `<use>` clones are not matched by a descendant selector that starts at the host (`.potion .pt-liquid`); the exploded view rendered every layer black. Part classes (`.pt-*`, `.pl`) are therefore unscoped; colors still reach the clone through inherited custom properties.
- JetBrains Mono turns `--` into a ligature, so `--transport` read as a dash. `code` and `pre` set `font-variant-ligatures: none`.
- Prettier reflows inline SVG in `index.html`. Run the SVG gate after formatting: `node <khe-svg>/scripts/svg-check.mjs site/www/index.html --gate`.

## Taste calls

- The artboard checkerboard stays light in dark mode, as the app's `--artboard` does; the potion is an asset with its own colors, not themed.
- Motion: the hero assembles once (under 2.5 s, no loop); the export stack spreads with scroll only where `animation-timeline` exists. Reduced motion shows the finished states.
