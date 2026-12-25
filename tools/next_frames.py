#!/usr/bin/env python3
"""Draw the next release's screens in each of its themes.

    python3 tools/next_frames.py /path/to/strop

The screens are the accepted design mocks from the editor repository
(`docs/rfcs/2026-12-24-flow-by-flow/` and `docs/rfcs/2026-12-25-flow-by-flow-round-two/`),
not captures. They are drawn in Copper. This script maps each colour to its
role in Copper and writes the same screen in every theme, as
`img/next/<theme>/<name>.svg`, plus `img/next/palettes.json` for `build.py`.

When the release ships, `tools/frames.py` captures replace all of this.
"""
import json
import re
import shutil
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
ONE, TWO = "2026-12-24-flow-by-flow", "2026-12-25-flow-by-flow-round-two"
CELL, ROW, PAD = 8.4, 17.5, 12.0

# name -> (folder, mock, crop in cells: column, row, columns, rows; None = whole screen)
FRAMES = {
    "code": (ONE, "code", None),
    "find-1": (ONE, "find-1", None), "find-2": (ONE, "find-2", None), "find-4": (ONE, "find-4", None),
    "replace-1": (ONE, "replace-1", None), "replace-2": (ONE, "replace-2", None),
    "replace-3": (ONE, "replace-3", None), "replace-4": (ONE, "replace-4", None),
    "open-1": (TWO, "open-1", None), "open-3": (TWO, "open-3", None), "open-4": (TWO, "open-4", None),
    "jumps-1": (TWO, "jumps-1", None), "jumps-2": (TWO, "jumps-2", None),
    "completion-1": (ONE, "completion-1", None), "completion-2": (ONE, "completion-2", None),
    "completion-3": (ONE, "completion-3", None),
    "conflict-1": (TWO, "conflict-1", None), "conflict-2": (TWO, "conflict-2", None),
    "modeline": (ONE, "modeline-new-100", None),
    "keys": (ONE, "keys-space-new", (0, 19.12, 100, 10.9)),
    "hover": (ONE, "hover-new", (25.72, 18.06, 64.5, 9.9)),
    "hunk": (TWO, "hunk-1", (0, 1, 74, 13)),
    "undo": (TWO, "undo-1", (0, 0, 74, 13)),
    "search": (ONE, "search", (0, 15, 74, 13)),
    "folder": (TWO, "folder-1", (0, 0, 74, 13)),
    "remote": (TWO, "remote-1", (0, 0, 78, 13)),
}
THEMES = {"copper": "COPPER", "copper-light": "COPPER_LIGHT", "alder": "ALDER", "carbide": "CARBIDE"}
# Blends in the mocks that are not palette entries: (over, under, share of `over`).
BLENDS = {
    "#4d4944": ("fg.muted", "bg.base", .38), "#5a6e64": ("mode.insert", "bg.base", .4),
    "#38352f": ("bg.raised", "bg.base", 1), "#76726b": ("fg.muted", "bg.base", .75),
    "#b5afa5": ("fg.secondary", "bg.base", .85), "#625e59": ("fg.muted", "bg.base", .55),
}
# One Copper colour can hold several roles. Text takes the syntax role, boxes the mode role.
TEXT = {"#b5decc": "syn.type", "#a9c3cf": "syn.keyword", "#a4d3bd": "diff.add", "#eeb480": "diag.warning",
        "#efebe3": "fg.text", "#d0cabf": "fg.secondary", "#968f85": "fg.muted", "#b9cf9b": "syn.string"}
BOX = {"#b5decc": "mode.insert", "#a9c3cf": "mode.visual", "#eeb480": "mode.pending"}


def theme(text: str, const: str) -> dict:
    body = re.search(r"pub const " + const + r": Theme = Theme \{(.*?)\n\};", text, re.S)
    if not body:
        raise SystemExit(f"no theme {const}")
    out, group = {}, ""
    for line in body[1].splitlines():
        if m := re.match(r"    (\w+): \w+ \{", line):
            group = m[1]
        elif m := re.match(r"        (?:r#)?(\w+): hex\(0x([0-9a-fA-F]{6})\)", line):
            out[f"{group}.{m[1]}"] = "#" + m[2].lower()
        elif m := re.match(r"    accent: hex\(0x([0-9a-fA-F]{6})\)", line):
            out["accent"] = "#" + m[1].lower()
    return out


def mix(a: str, b: str, share: float) -> str:
    pick = lambda c, i: int(c[i:i + 2], 16)
    return "#" + "".join(f"{round(pick(a, i) * share + pick(b, i) * (1 - share)):02x}" for i in (1, 3, 5))


def recolour(svg: str, copper: dict, to: dict, name: str) -> str:
    roles = {}
    for role, value in copper.items():
        roles.setdefault(value, role)

    def colour(value: str, text: bool) -> str:
        special = (TEXT if text else BOX).get(value)
        if special:
            return to[special]
        if value in BLENDS:
            over, under, share = BLENDS[value]
            return mix(to[over], to[under], share)
        if value not in roles:
            raise SystemExit(f"{name}: {value} is not a Copper colour")
        return to[roles[value]]

    def tag(m: re.Match) -> str:
        text = m[1] in ("text", "tspan", "g")
        return re.sub(r'(fill|stroke)="(#[0-9a-f]{6})"', lambda c: f'{c[1]}="{colour(c[2], text)}"', m[0])

    return re.sub(r"<(\w+)[^>]*>", tag, svg)


def crop(svg: str, box) -> str:
    if box is None:
        return svg
    col, row, cols, rows = box
    x, y, w, h = PAD + col * CELL - 6, PAD + row * ROW - 1, cols * CELL + 12, rows * ROW + 2
    if col == 0:
        x, w = 4, cols * CELL + 14
    return re.sub(r'viewBox="[^"]*" width="[^"]*" height="[^"]*"',
                  f'viewBox="{x:.1f} {y:.1f} {w:.1f} {h:.1f}" width="{w:.1f}" height="{h:.1f}"', svg, count=1)


def main() -> None:
    repo = Path(sys.argv[1])
    rfcs = repo / "docs/rfcs"
    drafts = (rfcs / ONE / "palettes.md").read_text(encoding="utf-8")
    carbide = (repo / "crates/strop-core/src/theme/carbide.rs").read_text(encoding="utf-8")
    palettes = {t: theme(carbide if t == "carbide" else drafts, c) for t, c in THEMES.items()}
    out = SITE / "img/next"
    shutil.rmtree(out, ignore_errors=True)
    sizes = {}
    for name, (folder, mock, box) in FRAMES.items():
        source = (rfcs / folder / f"{mock}.svg").read_text(encoding="utf-8")
        source = re.sub(r"<(title|desc)[^>]*>.*?</\1>\n?", "", source, flags=re.S)
        source = source.replace(' role="img" aria-labelledby="t d"', "")
        for t, to in palettes.items():
            svg = crop(recolour(source, palettes["copper"], to, name), box)
            path = out / t / f"{name}.svg"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(svg, encoding="utf-8")
        w, h = re.search(r'width="([\d.]+)" height="([\d.]+)"', svg).groups()
        sizes[name] = [round(float(w)), round(float(h))]
    (out / "palettes.json").write_text(json.dumps({"themes": palettes, "sizes": sizes}, indent=1) + "\n",
                                       encoding="utf-8")
    print(f"{len(FRAMES)} screens in {len(THEMES)} themes")


if __name__ == "__main__":
    main()
