# Strop · Copper editor studies

Open `index.html` directly in a modern browser with JavaScript enabled. Keep this folder together. No build, server, downloads or storage are needed.

Choose Copper or Copper Light, then flip between the two views. **Enlarge** lets you scroll across the grid. The close-ups show the same cells in both views.

## Picker studies · 04–09

Both views are **drawings**, not release screenshots. The baselines follow `strop 0.82.0` development `headless` frames. `flows.js` uses a 48 × 12 terminal except for Search preview (80 × 14). Open `index.html#workspace`, for example, to link directly to a study.

Reproduce the examples in a temporary Git project. Use `resize 48 12`, then `settle` after opening the file, opening the picker and typing the query, before `frame`. Use the syntax outline without a language server.

- **Find file** (`#files`) — `Space f`, `mod.rs`. Create `client/shared/completecommon/parser/mod.rs` and `server/shared/completecommon/parser/mod.rs`, both with `pub fn parse() {}` on line 1.
- **File symbols** (`#symbols`) — `Space s`, `record` in `ledger.rs`. Define `struct Ledger;` and `struct Audit;`, each immediately followed by a three-line impl with `fn record() {}` on lines 3 and 7 respectively.
- **Project symbols** (`#workspace`) — `Space S`, `parse` across the two `mod.rs` files. The proposed path is abbreviated, not a new symbol name.
- **Search preview** (`#grep`) — `Space /`, `d4c2` in a project with `jobs.log` containing `2026-12-04T12:05:19Z    gateway-03    staging    pipeline: request d4c2 retry after 5s status=pending`. Resize to 80 × 14 first.
- **Buffers** (`#buffers`) — from `ledger.rs` edit `services/billing/src/reconciliation/reports/east.rs`, then its sibling `west.rs`, then `Space b`.
- **Review gate** (`#review`) — remove `jobs.log`. With `retry request` in `note.txt`, use `Space R`, `retry AND request`, Tab, `again`. Review refuses two positive terms; the proposed view makes the refusal visible before Enter.

## Original studies · 01–03

- **Hunk rail** — Git status with old/new line numbers and a narrower diff tint.
- **Threadline** — a Rust buffer linking the active block, line number and statusline. Both views are illustrations, including the baseline.
- **Paired ink** — search and replace with colour concentrated on the changed names.

These preserve the original comparison, not the current release UI. The four Git and replace SVGs in `reference/` are byte-for-byte copies of the pre-release Strop 0.82.0 captures in `stropdev.github.io` at `8121b89` (`img/`); `mark.svg` is from its `assets/`. The gallery clips copies for the close-ups without editing the files.

`plates.js` draws separate 100 × 30 studies using the Copper palettes from `strop-core/src/theme/copper.rs`. Layout references in `strop-view/src/` include `block/gutter.rs`, `diff/status.rs`, `statusline.rs`, `golden/visual-copper-80x24.golden` and `picker/rows/search.rs`. Glyphs depend on the local monospace font.
