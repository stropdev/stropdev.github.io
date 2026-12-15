const studies = {
  ...pickerStudies,
  git: {
    capture: 'git',
    surface: '01 / Git status',
    headline: 'Follow the hunk.',
    note: 'Move the red and green bands into the gutter. Old and new line numbers sit beside the signs, leaving the code on plain paper. A copper band keeps the selected file in sight.',
    constraint: 'Cost: eight fewer columns for code. On a narrow screen, keep the signs and drop the numbers first.',
    before: 'Pre-release Git status capture. The diff for src/ledger.rs has one red and five green rows.',
    after: 'Git status concept. Two number columns track the deletion at line 25 and additions on lines 25–29.',
    draw: hunkRail,
    detail: [0, 11, 30, 4]
  },
  code: {
    surface: '02 / Source buffer',
    headline: 'Keep your place.',
    note: 'Give the current line number and statusline position matching copper backgrounds. A fine bracket in the indentation traces just the block around the cursor.',
    constraint: 'No new columns. The bracket borrows an indent cell, leaving the sign column free for diagnostics. Both views are drawn examples, not captures.',
    before: 'Baseline illustration. A Rust source buffer with indent guides, an accented line number and a normal-mode statusline.',
    after: 'Source buffer concept. Copper marks link line 16 to position 16:13 on the statusline. A bracket surrounds the if block.',
    draw: threadline,
    detail: [0, 14, 30, 4]
  },
  replace: {
    capture: 'replace',
    surface: '03 / Search & replace',
    headline: 'Isolate the edit.',
    note: 'Tint the old and new names instead of the whole sentence. The Find and With fields use the same two inks. A small bracket joins the selected pair.',
    constraint: 'The signs stay visible without colour. The bracket uses the existing marker cell on each row, so the file preview keeps its width.',
    before: 'Pre-release replacement capture. Seven hits in five files, with deletion and addition lines and a README preview.',
    after: 'Replace concept. Only total_cents and sum_cents are tinted within each pair. The preview marks line 8 of README.md.',
    draw: pairedInk,
    detail: [17, 7, 30, 4]
  }
};

const byId = id => document.getElementById(id);
const screenBox = byId('screen');
let selected;
let theme = 'light';
let view = 'after';
let frames;

function reference(study) {
  if (!study.capture) return drawPlate(study.draw, theme, study.before, false, study.grid);
  const img = document.createElement('img');
  img.className = 'frame';
  img.width = 864;
  img.height = 549;
  img.src = `reference/frame-${study.capture}${theme === 'light' ? '-light' : ''}.svg`;
  img.alt = study.before;
  return img;
}

// Clip both views to the same cell window. The reference itself is always an untouched image.
function detail(side, [col, row, columns, rows]) {
  const crop = byId(side);
  const image = frames[side].cloneNode(true);
  const width = columns * 8.4, height = rows * 17.5;
  crop.style.aspectRatio = `${width} / ${height}`;
  image.style.width = `${frameWidth() / width * 100}%`;
  image.style.left = `${-(12 + col * 8.4) / width * 100}%`;
  image.style.top = `${-(12 + row * 17.5) / height * 100}%`;
  image.setAttribute('aria-hidden', 'true');
  crop.replaceChildren(image);
}

function frameWidth() {
  return (studies[selected].grid?.[0] ?? 100) * 8.4 + 24;
}

function showView() {
  const { capture, grid = [100, 30] } = studies[selected];
  const baseline = capture ? 'Early capture' : 'Baseline mock';
  document.querySelector('[data-view=before]').textContent = baseline;
  byId('before-label').textContent = baseline;
  byId('source').textContent = view === 'after' ? 'Concept mock' : baseline;
  byId('size').textContent = `${grid.join(' × ')} · ${theme === 'light' ? 'Copper Light' : 'Copper'}`;
  const left = screenBox.scrollLeft;
  screenBox.replaceChildren(frames[view]);
  screenBox.scrollLeft = left;
}

function showStudy() {
  const study = studies[selected];
  for (const key of ['surface', 'headline', 'note', 'constraint']) byId(key).textContent = study[key];
  byId('keys').hidden = !study.keys;
  byId('keys').textContent = study.keys || '';
  frames = { before: reference(study), after: drawPlate(study.draw, theme, study.after, true, study.grid) };
  detail('before', study.detail);
  detail('after', study.detail);
  showView();
}

function wireGroup(key, choose) {
  const buttons = document.querySelectorAll(`button[data-${key}]`);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const peer of buttons) peer.setAttribute('aria-pressed', String(peer === button));
      choose(button.dataset[key]);
    });
  }
}

wireGroup('theme', value => {
  theme = value;
  document.documentElement.dataset.theme = theme;
  showStudy();
});
function focusDetail() {
  const column = studies[selected].detail[0];
  screenBox.scrollLeft = screenBox.classList.contains('large') ? column * 8.4 * screenBox.scrollWidth / frameWidth() : 0;
}

function openStudy() {
  const key = location.hash.slice(1);
  selected = Object.hasOwn(studies, key) ? key : 'files';
  for (const button of document.querySelectorAll('[data-study]')) {
    button.setAttribute('aria-pressed', String(button.dataset.study === selected));
  }
  showStudy();
  focusDetail();
}
wireGroup('study', value => { location.hash = value; });
window.addEventListener('hashchange', openStudy);
wireGroup('view', value => {
  view = value;
  showView();
});
byId('zoom').addEventListener('click', event => {
  const enlarged = screenBox.classList.toggle('large');
  event.currentTarget.setAttribute('aria-pressed', String(enlarged));
  event.currentTarget.lastElementChild.textContent = enlarged ? 'Fit screen' : 'Enlarge';
  focusDetail();
});
openStudy();
