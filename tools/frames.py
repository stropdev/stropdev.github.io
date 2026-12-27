#!/usr/bin/env python3
"""Render the landing page's frames from a strop binary.

    python3 tools/frames.py /path/to/strop --repo /path/to/strop-checkout

Every frame is the released binary's own screen. For each scenario the
script below runs over the same fixture:

1. through `strop headless SCRIPT FILE`, the editor's scripted driver, which
   settles its own work and prints the cell grid as plain text;
2. in a detached tmux pane in each of the four themes, with the same
   keys, until the pane's text equals the headless frame cell for cell.

The headless frame has no colour, so the colours come from the pane
(`tmux capture-pane -e`) and `ansi2svg` turns that into an SVG. A scenario
fails if any pane disagrees; nothing is drawn or retouched.

Fixtures, built fresh in a temporary directory:

- `tree/`  one stub file per line of the picker's Linux fixture (the Linux kernel's file
  list, the fixture the editor's own ranking tests use:
  `crates/strop-picker/fixtures/linux-*-paths.txt.gz` in the strop repo);
- `tally/` `tools/fixture/project` committed to a git repository at a fixed
  date, then `tools/fixture/changes` copied over it: one file staged, two
  modified, one untracked;
- `merge/` the same project with a real Git merge conflict in the ledger.

The matching strop-dev supplies compiled theme roles. The capture manifest
records the screen files, dimensions, captions and alt text used by build.py.

Needs tmux and git. Python 3.8+, standard library only.
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ansi2svg  # noqa: E402

SITE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(SITE))
from build import PALETTES, read_palette, read_facts  # noqa: E402
FIXTURE = SITE / "tools" / "fixture"
COLS, ROWS = 100, 30


@dataclass(frozen=True)
class Scenario:
    name: str
    keys: Tuple[str, ...]
    expect: Tuple[str, ...]
    caption: str
    alt: str
    project: str = "tally"
    file: Optional[str] = "src/ledger.rs"

    @property
    def script(self) -> str:
        return "settle\n" + "".join(f"keys {keys}\nsettle\n" for keys in self.keys)


FIND = ("<space>f", "sched.h")
REPLACE = ("<space>R", "total_cents", "<tab>sum_cents")
JUMPS = ("18G^", ":e src/main.rs<cr>", "10G", ":e src/report.rs<cr>")
COMPLETE = ("18G^olet count = self.en<c-n>",)
SCENARIOS = [
    Scenario("code", ("18G^",), ("impl Ledger", "self.entries.push(entry);", "18:9"),
             "", "Rust source for a ledger. The cursor is on self.entries.push(entry) at line 18, column 9."),
    Scenario("find", FIND, ("files", "sched.h", "kernel/sched/sched.h", "{paths:,}", "A stub"),
             "<kbd>Space</kbd> <kbd>f</kbd>, then <code>sched.h</code>. This tree has the Linux kernel’s "
             "{paths:,} file paths, with a two-line stub in place of each file.",
             "File finder with sched.h typed. The selected file, kernel/sched/sched.h, is previewed on the right.",
             "tree", None),
    Scenario("find-path", FIND + ("<space>include/linux",), ("sched.h include/linux", "include/linux/sched.h", "{paths:,}"),
             "Add <code>include/linux</code> to narrow the list. <kbd>Enter</kbd> opens the selected file.",
             "The finder now has include/linux/sched.h selected and shows a preview of that stub.", "tree", None),
    Scenario("replace", REPLACE[:2], ("Find total_cents", "With", "7 hits", "5 files"),
             "<kbd>Space</kbd> <kbd>R</kbd>, then <code>total_cents</code>. Seven matches in five files.",
             "Project search for total_cents, with hits grouped by file and a preview of the first match."),
    Scenario("replace-with", REPLACE, ("Find total_cents", "With sum_cents", "sum_cents(&self)"),
             "Press <kbd>Tab</kbd> and type <code>sum_cents</code>. <kbd>Ctrl-X</kbd> leaves one match out.",
             "Each match has a minus line for total_cents and a plus line for sum_cents."),
    Scenario("review", REPLACE + ("<cr>",), ("7 matches included", "Enter applies", "+++ b/README.md", "sum_cents"),
             "<kbd>Enter</kbd> in With opens the diff. Press <kbd>Enter</kbd> again to write the files or <kbd>q</kbd> to cancel.",
             "The replacement review shows the proposed edits, starting with README.md. No files have been written."),
    Scenario("buffers", JUMPS + ("<space>b",), ("BUFFERS", "src/ledger.rs", "src/main.rs", "src/report.rs"),
             "<kbd>Space</kbd> <kbd>b</kbd> lists open buffers. <kbd>Enter</kbd> takes you back to the previous one.",
             "Three open Rust files. The previous buffer, src/main.rs, is selected and previewed."),
    Scenario("jumps", JUMPS + ("<space>j",), ("JUMPS", "src/main.rs:10", "src/ledger.rs:18"),
             "<kbd>Space</kbd> <kbd>j</kbd> lists the places you jumped from, down to the line.",
             "Jump list with the previous position in src/main.rs selected and line 10 marked in the preview."),
    Scenario("complete", COMPLETE, ("let count = self.en", "word   entry", "word   entries", "ctrl-y"),
             "In Insert mode, press <kbd>Ctrl-N</kbd> after <code>en</code> to see words from the buffer.",
             "The completion menu offers entry and entries under the partial word en."),
    Scenario("complete-next", COMPLETE + ("<tab>",), ("let count = self.entries", "word   entries", "ctrl-y"),
             "<kbd>Tab</kbd> previews the next word in the line. <kbd>Ctrl-Y</kbd> accepts it.",
             "The menu now highlights entries and the line previews self.entries."),
    Scenario("git", ("<space>gg",), ("git status", "Staged", "Unstaged", "Untracked"),
             "<kbd>Space</kbd> <kbd>g</kbd> <kbd>g</kbd> opens Git status. <kbd>]c</kbd> moves to the next file.",
             "Git status with one staged file, two unstaged files and an untracked notes.md.", file="README.md"),
    Scenario("git-diff", ("<space>gg", "]c]c="), ("git status", "@@", "is_empty", "src/ledger.rs"),
             "Press <kbd>=</kbd> on a file to open its diff. Old and new line numbers sit beside the patch.",
             "The expanded diff of src/ledger.rs adds an is_empty method and changes a comment.", file="README.md"),
    Scenario("conflict", ("<space>gg", "s"), ("Conflicts", "src/ledger.rs", "conflict at line 25", "not staged"),
             "Press <kbd>s</kbd> on an unresolved file. Git status names the first conflict instead of staging it.",
             "Git status warns of a conflict at line 25 in src/ledger.rs. Pressing s again would stage the markers.",
             "merge", "README.md"),
    Scenario("markers", ("<space>gg", "<cr>", "25Gzz"), ("<<<<<<< HEAD", "=======", ">>>>>>> amounts"),
             "<kbd>Enter</kbd> opens the file. Here, <code>25G</code> goes to the line in the warning.",
             "Git conflict markers around two versions of a comment and the new is_empty method.", "merge", "README.md"),
    Scenario("keys", ("<space>",), ("PENDING", "file finder", "help buffer"),
             "Press <kbd>Space</kbd> and wait. The card shows what can follow.",
             "A list of Space commands over the Rust file, including the file finder, project search and Git."),
    Scenario("help", ("<space>?",), ("Move  Edit  Visual  Leader", "━ Move", "h j k l"),
             "<kbd>Space</kbd> <kbd>?</kbd> opens help. Search it with <kbd>/</kbd>.",
             "Help lists sections at the top and movement keys with their descriptions below.", file="README.md"),
    Scenario("search", ("/entries<cr>n",), ("2/7", "18:14", "self.entries.push"),
             "Search for <code>/entries</code>. The stronger highlight follows the match as you press <kbd>n</kbd>.",
             "The second of seven matches for entries is highlighted in the push method."),
    Scenario("hunk", ("]c", "<space>gp"), ("git hunk", "@@", "is_empty"),
             "<kbd>Space</kbd> <kbd>g</kbd> <kbd>p</kbd> opens the current change in a read-only buffer.",
             "A Git hunk for src/ledger.rs with the old and new line numbers beside the code."),
]


STUB_C = ("/* SPDX-License-Identifier: GPL-2.0 */\n"
          "/* A stub. This fixture has the kernel's file paths, not its sources. */\n")
STUB_OTHER = ("# SPDX-License-Identifier: GPL-2.0\n"
              "# A stub. This fixture has the kernel's file paths, not its sources.\n")
C_LIKE = (".c", ".h", ".S", ".dts", ".dtsi", ".rs", ".cc", ".cpp", ".lds")

KEY_NAMES = {"space": " ", "cr": "Enter", "esc": "Escape", "tab": "Tab", "bs": "BSpace", "lt": "<"}


def run(cmd: List[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, check=True, capture_output=True, text=True, **kw)


# --------------------------------------------------------------------------- fixtures

def build_tree(root: Path, paths_file: Path) -> int:
    opener = gzip.open if paths_file.suffix == ".gz" else open
    made = set()
    count = 0
    with opener(paths_file, "rt", encoding="utf-8") as lines:
        for line in lines:
            rel = line.rstrip("\n")
            if not rel or rel.startswith("/") or ".." in rel.split("/"):
                continue
            path = root / rel
            if path.parent not in made:
                path.parent.mkdir(parents=True, exist_ok=True)
                made.add(path.parent)
            path.write_text(STUB_C if rel.endswith(C_LIKE) else STUB_OTHER, encoding="utf-8")
            count += 1
    if count == 0:
        raise SystemExit(f"{paths_file}: no paths")
    return count


def build_tally(root: Path, *, merge: bool = False) -> None:
    shutil.copytree(FIXTURE / "project", root)
    env = dict(os.environ, GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_SYSTEM=os.devnull,
               GIT_AUTHOR_DATE="2026-03-02T09:00:00Z", GIT_COMMITTER_DATE="2026-03-02T09:00:00Z")
    git = ["git", "-C", str(root), "-c", "user.name=Dana Reyes", "-c", "user.email=dana@example.com"]
    run(git + ["init", "-q", "-b", "main"], env=env)
    run(git + ["add", "-A"], env=env)
    run(git + ["commit", "-q", "-m", "Sum a ledger and print a report"], env=env)
    shutil.copytree(FIXTURE / "changes", root, dirs_exist_ok=True)
    run(git + ["add", "src/report.rs"], env=env)

    if merge:
        run(git + ["commit", "-qam", "Report empty ledgers"], env=env)
        run(git + ["checkout", "-qb", "amounts", "HEAD~1"], env=env)
        ledger = root / "src/ledger.rs"
        text = ledger.read_text(encoding="utf-8").replace("The sum of every entry.", "Sum the amounts in the ledger.")
        ledger.write_text(text, encoding="utf-8")
        run(git + ["commit", "-qam", "Describe the total"], env=env)
        run(git + ["checkout", "-q", "main"], env=env)
        result = subprocess.run(git + ["merge", "amounts"], env=env, capture_output=True)
        if result.returncode != 1 or not run(git + ["ls-files", "-u", "src/ledger.rs"], env=env).stdout:
            raise SystemExit("the merge fixture did not produce a conflict in src/ledger.rs")


def editor_env(home: Path) -> Dict[str, str]:
    """A hermetic environment: an empty home, no language servers on PATH, truecolor."""
    home.mkdir(parents=True)
    return {
        "HOME": str(home), "XDG_CONFIG_HOME": str(home / "config"), "XDG_STATE_HOME": str(home / "state"),
        "XDG_CACHE_HOME": str(home / "cache"), "XDG_DATA_HOME": str(home / "data"),
        "PATH": "/usr/bin:/bin", "TERM": "xterm-256color", "COLORTERM": "truecolor", "LANG": "C.UTF-8",
        "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_SYSTEM": os.devnull,
    }


# --------------------------------------------------------------------------- the two runs

def grid_text(text: str) -> List[str]:
    lines = [line.rstrip() for line in text.split("\n")]
    while lines and not lines[-1]:
        lines.pop()
    return lines


def headless_frame(binary: Path, script: str, cwd: Path, file: Optional[str], work: Path, tag: str) -> List[str]:
    path = work / f"{tag}.keys"
    path.write_text(f"resize {COLS} {ROWS}\n{script}frame\n", encoding="utf-8")
    cmd = [str(binary), "headless", str(path)] + ([file] if file else [])
    done = subprocess.run(cmd, cwd=cwd, env=editor_env(work / f"home-headless-{tag}"),
                          capture_output=True, text=True)
    if done.returncode != 0:
        raise SystemExit(f"{tag}: strop headless failed ({done.returncode}):\n{done.stderr.strip()}")
    lines = done.stdout.split("\n")
    if not lines or not lines[0].startswith("─── frame"):
        raise SystemExit(f"{tag}: unexpected headless output: {lines[:1]}")
    return grid_text("\n".join(lines[1:]))


class Pane:
    """The interactive binary in a detached tmux pane of exactly COLS×ROWS cells."""

    def __init__(self, binary: Path, cwd: Path, file: Optional[str], env: Dict[str, str], socket: str, theme: str):
        self.tmux = ["tmux", "-L", socket, "-f", os.devnull]
        command = ["env", "-i"] + [f"{k}={v}" for k, v in env.items()]
        command += [str(binary), "--theme", theme] + ([file] if file else [])
        run(self.tmux + ["new-session", "-d", "-s", "frame", "-x", str(COLS), "-y", str(ROWS),
                         "-c", str(cwd)] + command)

    def text(self) -> List[str]:
        return grid_text(run(self.tmux + ["capture-pane", "-p", "-t", "frame"]).stdout)

    def ansi(self) -> str:
        return run(self.tmux + ["capture-pane", "-e", "-p", "-t", "frame"]).stdout

    def stable(self, quiet: float = 0.4, timeout: float = 30.0) -> List[str]:
        """Wait until the screen has text and has not changed for `quiet` seconds."""
        deadline = time.monotonic() + timeout
        last, since = None, time.monotonic()
        while time.monotonic() < deadline:
            now = self.text()
            if now != last:
                last, since = now, time.monotonic()
            elif now and time.monotonic() - since >= quiet:
                return now
            time.sleep(0.05)
        raise SystemExit("the pane never settled")

    def keys(self, text: str) -> None:
        for token in re.findall(r"<[^<>\s]+>|[^<]+|<", text):
            m = re.fullmatch(r"<([^<>]+)>", token)
            if not m:
                run(self.tmux + ["send-keys", "-t", "frame", "-l", token])
                continue
            name = m.group(1).lower()
            if name in KEY_NAMES:
                key = KEY_NAMES[name]
                literal = len(key) == 1
                run(self.tmux + ["send-keys", "-t", "frame"] + (["-l", key] if literal else [key]))
            elif re.fullmatch(r"c-.", name):
                run(self.tmux + ["send-keys", "-t", "frame", "C-" + name[2]])
            else:
                raise SystemExit(f"key {token} has no tmux spelling here")

    def drive(self, script: str) -> None:
        self.stable()
        for line in script.splitlines():
            verb, _, rest = line.partition(" ")
            if verb == "keys":
                self.keys(rest)
            elif verb == "settle":
                self.stable()
            elif verb == "wait":
                time.sleep(int(rest) / 1000)
            elif verb:
                raise SystemExit(f"script verb {verb!r} is not driven in the pane")

    def until(self, want: List[str], timeout: float = 30.0) -> None:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            if self.text() == want:
                return
            time.sleep(0.1)
        got = self.text()
        rows = [f"  row {i + 1}:\n    headless {a!r}\n    pane     {b!r}"
                for i, (a, b) in enumerate(zip(want + [""] * ROWS, got + [""] * ROWS)) if a != b]
        raise SystemExit("the pane does not show the headless frame:\n" + "\n".join(rows[:8]))

    def close(self) -> None:
        subprocess.run(self.tmux + ["kill-server"], capture_output=True)


def capture(binary, cwd, scene, work, want, theme, colours, title, alt):
    env = editor_env(work / f"home-pane-{scene.name}-{theme}")
    pane = Pane(binary, cwd, scene.file, env, f"strop-frames-{os.getpid()}", theme)
    try:
        pane.drive(scene.script)
        pane.until(want)
        ansi = pane.ansi()
    finally:
        pane.close()
    grid = ansi2svg.parse(ansi, COLS, ROWS, colours["ansi16"])
    return ansi2svg.render(grid, cols=COLS, font_size=14.0, default_fg=colours["fg", "text"],
                           default_bg=colours["bg", "base"], title=title, desc=alt, pad=12.0)


# --------------------------------------------------------------------------- main

def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("binary", type=Path, help="the strop binary to capture")
    ap.add_argument("--repo", type=Path, required=True,
                    help="strop checkout matching the binary, for the file list and palettes")
    ap.add_argument("--strop-dev", type=Path, help="matching strop-dev (default: beside strop)")
    ap.add_argument("--out", type=Path, default=SITE / "img", help="where the SVGs and frames.json go")
    ap.add_argument("--only", choices=[s.name for s in SCENARIOS], action="append", help="render only this scenario (repeatable)")
    ap.add_argument("--keep", action="store_true", help="keep the temporary fixtures and print their path")
    args = ap.parse_args(argv)
    binary = args.binary.resolve()
    for tool in ("tmux", "git"):
        if not shutil.which(tool):
            raise SystemExit(f"{tool} is required")
    version = run([str(binary), "--version"]).stdout.split()[-1]
    repo = args.repo.resolve()
    if version != read_facts(repo).version:
        raise SystemExit(f"strop {version} does not match {repo}")
    dev = args.strop_dev.resolve() if args.strop_dev else binary.with_name("strop-dev")
    palette = repo / "crates/strop-core/src/theme"
    themes, roles = {}, {}
    for theme in PALETTES:
        colours = read_palette(palette / f"{theme.split('-')[0]}.rs", theme.upper().replace("-", "_"))
        compiled = json.loads(run([str(dev), "theme-roles", theme]).stdout)
        if compiled != {key[1]: value for key, value in colours.items() if key != "ansi16"}:
            raise SystemExit(f"{theme}: strop-dev does not match the theme in {repo}")
        themes[theme] = colours
        roles[theme] = compiled

    manifest_path = args.out / "frames.json"
    frames = {}
    if args.only and manifest_path.exists():
        previous = json.loads(manifest_path.read_text(encoding="utf-8"))
        if previous["version"] != version or previous.get("themes") != roles:
            raise SystemExit("version or palettes changed; capture all scenes without --only")
        frames = previous["frames"]
    work = Path(tempfile.mkdtemp(prefix="strop-frames-"))
    try:
        scenes = [s for s in SCENARIOS if not args.only or s.name in args.only]
        facts = {}
        if any(s.project == "tree" for s in scenes):
            paths, = (repo / "crates/strop-picker/fixtures").glob("linux-*-paths.txt.gz")
            facts["paths"] = build_tree(work / "tree", paths)
        build_tally(work / "tally")
        if any(s.project == "merge" for s in scenes):
            build_tally(work / "merge", merge=True)
        for scene in scenes:
            name = scene.name
            cwd = work / scene.project
            want = headless_frame(binary, scene.script, cwd, scene.file, work, name)
            screen = "\n".join(want)
            for expected in scene.expect:
                if expected.format(**facts) not in screen:
                    raise SystemExit(f"{name}: expected {expected!r} in strop {version}:\n{screen}")
            alt = scene.alt.format(**facts)
            title = f"strop {version}: {name}"
            files = {}
            for theme, colours in themes.items():
                svg = capture(binary, cwd, scene, work, want, theme, colours, title, alt)
                out = args.out / "frames" / theme / f"{name}.svg"
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_text(svg, encoding="utf-8")
                files[theme] = f"img/{out.relative_to(args.out)}"
                print(f"wrote {out} ({len(svg)} bytes)", file=sys.stderr)
            width, height = re.search(r'width="([\d.]+)" height="([\d.]+)"', svg).groups()
            frames[name] = {"files": files, "width": round(float(width)), "height": round(float(height)),
                            "caption": scene.caption.format(**facts), "alt": alt}
        order = [s.name for s in SCENARIOS if s.name in frames]
        manifest = {"version": version, "cols": COLS, "rows": ROWS, "palettes": list(themes), "themes": roles,
                    "frames": {n: frames[n] for n in order}}
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"wrote {manifest_path} (strop {version})", file=sys.stderr)
    finally:
        if args.keep:
            print(f"fixtures kept in {work}", file=sys.stderr)
        else:
            shutil.rmtree(work, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
