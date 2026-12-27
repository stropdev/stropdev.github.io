# stropdev.github.io

The strop.dev site. Static HTML, one stylesheet, one small script, no
trackers and nothing loaded from another origin. `.github/workflows/pages.yml`
deploys every file on every push to `main`. What the site says about the
editor is read from the editor repository (`stropdev/strop`) by `build.py`,
and the frames on the front page are captured from the binary by
`tools/frames.py`; the generated pages are committed.

## Layout

| Path | What it is |
|---|---|
| `src/*.html` | The hand-written pages as page bodies: `index` (landing), `start` (First ten minutes), `neovim` (Coming from Neovim), `engineering`. Each starts with a `key: value` header comment (`title`, `description`, optional `nav`, `class`) and takes `{{slots}}` that `build.py` fills |
| `index.html`, `start.html`, `neovim.html`, `engineering.html` | Generated from `src/` |
| `docs/*.html` | Generated from the editor repo's `docs/*.md`, one page each, plus `docs/index.html`, which groups them by task (`DOC_GROUPS` in `build.py` holds the site's titles and one-liners; a new doc it does not list appears under "More"; `NOT_ON_SITE` names engineering records that stay on GitHub) |
| `changelog.html`, `changelog-all.html` | The last three releases, and all of them, from the editor repo's `CHANGELOG.md` |
| `CHANGELOG.md`, `install.sh` | Vendored copies from the editor repo at the released tag (`install.sh` is what `curl -fsSL https://strop.dev/install.sh` serves) |
| `img/frames/<theme>/*.svg`, `img/frames.json` | The landing page's frames and their manifest (version, captions), written by `tools/frames.py` |
| `assets/site.css`, `assets/site.js`, `assets/favicon.svg` | The site's tokens and the editor's four palettes as CSS custom properties, the palette switcher and copy button, the icon; `fonts/` holds Inter |
| `docs.html` | Meta-refresh stub for an old link |
| `build.py`, `tools/` | The build (`tools/md.py` is its Markdown converter), the frame capture (`frames.py`, `ansi2svg.py`, `fixture/`) and the site checker; Python 3.8+, standard library only |
| `notes/` | Working notes, not part of the site's content |

## Publishing a release

From a checkout of `stropdev/strop` at the released tag (the build refuses a
tree whose `Cargo.toml` version has no `CHANGELOG.md` entry), with the
extracted release binary and `strop-dev` built from that same checkout:

```sh
python3 tools/frames.py /path/to/strop-binary --strop-dev /path/to/strop-dev --repo /path/to/strop
python3 build.py /path/to/strop
python3 tools/check_site.py .
git add -A && git commit -m "Publish strop X.Y.Z"
```

Frames first: `build.py` writes the captions from `img/frames.json`, and
`check_site.py` fails when the frames are of a different version than the
site. Check locally with `python3 -m http.server`, then push `main`.

`build.py` vendors `CHANGELOG.md` and `install.sh`, regenerates every page
and syncs the palette values in `assets/site.css` from
`img/frames.json`. The output is deterministic for a given
source tree and set of frames.

`tools/frames.py` looks beside the binary for `strop-dev` if `--strop-dev`
is omitted. Use a full capture, not `--only`, for publication. Local preview
builds are for review only: repeat all three Python commands with the actual
release binary and tagged editor checkout before publishing.

### What the checker checks

`tools/check_site.py` fails when:

- a page does not parse (balanced tags, unique ids), or an internal link or
  anchor does not resolve;
- a page loads anything from another origin;
- a page written here contains a retired phrase (`STALE` in the script:
  features that were cut, the old demo, the plan ledger, the coined
  phrases). Pages generated from the editor repo's own documents are exempt
  and say so with a `strop-source` meta;
- a key named in `<kbd>` on the landing page or in the walkthrough is not in
  the keymap the binary generates (`docs/vim-compat.html`). Adjacent `<kbd>`
  elements are one chord (`Space` `g` `g`); put a word between keys that are
  separate;
- the screens on the landing page do not match the manifest, a theme is
  missing a capture, or a capture has the wrong version, name or background.

It also prints the contrast ratios of each palette's text tokens.

## The screens on the front page

Every screen is captured separately in Copper, Copper Light, Alder and Carbide.
The first command above needs `tmux`, `git` and the matching editor checkout.
In `src/index.html`, `{{screen:name}}` is the hero image, `{{figure:name}}` a
captioned screen and `{{strip:label|name name}}` a scrollable row. Dimensions,
alt text and captions come from `img/frames.json`.

How it works, and why it is honest:

- `strop headless SCRIPT FILE` is the editor's scripted driver. Its `frame`
  directive prints the cell grid as plain text, with no colour. So each
  scenario runs over the same fixture headless, for the settled text, and
  in each colour scheme in the interactive binary inside a detached
  tmux pane, with the same keys. The pane is captured with colour
  (`tmux capture-pane -e`) only once its text equals the headless frame cell
  for cell; if the two never agree the run fails.
- `tools/ansi2svg.py` turns the capture into an SVG: one rect per background
  run, one text run per style run, each pinned to its cells.
- The editor runs with an empty `HOME` and a `PATH` of `/usr/bin:/bin`, at
  100×30 cells. `strop-dev theme-roles NAME` supplies the compiled colours
  for the page. The capture checks them against the checkout, which also
  supplies the ANSI palettes.

Fixtures, built fresh in a temporary directory on every run:

- the large tree: one two-line stub file per path from the
  Linux kernel file list the editor's ranking tests use
  (`crates/strop-picker/fixtures/linux-*-paths.txt.gz`, in the strop repo
  from 0.60). The stubs say they are stubs, and so does the caption;
- `tools/fixture/project`, a small Rust crate, committed to a git repository
  at a fixed date, then `tools/fixture/changes` copied over it: one file
  staged, two modified, one untracked;
- a separate copy of that project where two branches change the same comment
  and Git reports a merge conflict.

Each `Scenario` in `tools/frames.py` supplies the keys (settling after each
group), the strings the screen must show, its caption and alt text. To recapture
just one while working, add `--only NAME` to the capture command.

## Palettes

`assets/site.css` has two layers. The default is the site's own paper and charcoal, close to
Copper Light and Copper, and follows the system. On top of it sit the four editor themes (Copper, Copper Light, Alder, Carbide) as `:root[data-palette="…"]` blocks. `build.py`
rewrites their values from `img/frames.json`. The switcher on `/` stores a choice in
`localStorage` (`strop-palette`), and a one-line script in each `<head>` applies it before first
paint. Choosing a theme changes the page, the plate behind the first screen and every screen.
Pressing the chosen theme again follows the system.

## The Markdown converter

`tools/md.py` handles exactly the subset the editor repo's documents use —
ATX headings, paragraphs, `-`/`1.` lists with wrapped lines, fenced code,
pipe tables, inline code, links, reference links, bold, italic — and fails
the build on anything else rather than guessing. Relative `*.md` links
become `*.html`; `rfcs/…` and `specs/…` links point to the editor repository.

## DNS (manual, Porkbun)

Apex A records → 185.199.108/109/110/111.153; `www` → CNAME
`stropdev.github.io`. The `CNAME` file here is the Pages half.
