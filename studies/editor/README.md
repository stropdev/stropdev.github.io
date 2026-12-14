# Strop · Copper editor studies

Open `index.html` directly in a modern browser with JavaScript enabled. Keep this folder together. No build, server, downloads or storage are needed.

Choose Copper or Copper Light, then flip between the two views. **Enlarge** lets you scroll across the grid. The close-ups show the same cells in both views.

- **Hunk rail** — Git status with old/new line numbers and a narrower diff tint.
- **Threadline** — a Rust buffer linking the active block, line number and statusline. Both views are illustrations, including the baseline.
- **Paired ink** — search and replace with colour concentrated on the changed names.

These are proposals, not changes to Strop. The four Git and replace SVGs in `reference/` are byte-for-byte copies of the Strop 0.82.0 captures in `stropdev.github.io` at `8121b89` (`img/`); `mark.svg` is from its `assets/`. The gallery clips copies for the close-ups without editing the files.

`plates.js` draws separate 100 × 30 studies using the Copper palettes from `strop-core/src/theme/copper.rs`. Layout references in `strop-view/src/` include `block/gutter.rs`, `diff/status.rs`, `statusline.rs`, `golden/visual-copper-80x24.golden` and `picker/rows/search.rs`. Glyphs depend on the local monospace font.
