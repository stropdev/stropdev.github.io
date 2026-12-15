// Mock drawings only. Match the capture grid so flipping views keeps the same scale.
const palettes = {
  light: {
    base: '#f7f4ed', surface: '#efebe1', raised: '#e2ddd1', cursorline: '#f1ede4', preview: '#f1ddc9',
    text: '#1d2320', secondary: '#464d47', muted: '#636b64', faint: '#a39f96', guide: '#d9d5ca',
    accent: '#9a4a1e', onAccent: '#ffffff', keyword: '#57448a', type: '#2f6f83', change: '#3b6e8f',
    add: '#2f6548', del: '#963329', addBg: '#e0ebdf', delBg: '#f4dfda', warning: '#855c0e',
    // The picker dims the underlying statusline. Sampled from frame-replace-light.svg.
    dimMode: '#9cb3a2', dimLabel: '#f9f8f4', dimSurface: '#f2efe7', dimMuted: '#b3b6af',
    dimText: '#949590', dimWarning: '#c2af88', dimSecondary: '#a6a8a1'
  },
  dark: {
    base: '#201e1c', surface: '#2a2826', raised: '#35322f', cursorline: '#262422', preview: '#443426',
    text: '#efebe3', secondary: '#c3bdb3', muted: '#9c968d', faint: '#625d57', guide: '#403d39',
    accent: '#e08a52', onAccent: '#1f130b', keyword: '#b5a5e4', type: '#7fb4d6', change: '#7fb4d6',
    add: '#8ccba6', del: '#eb958d', addBg: '#25372e', delBg: '#402b28', warning: '#e0b04e',
    dimMode: '#506b59', dimLabel: '#1e1813', dimSurface: '#232220', dimMuted: '#57534e',
    dimText: '#7c7975', dimWarning: '#755f32', dimSecondary: '#68655f'
  }
};

function drawPlate(draw, theme, label, concept, [cols, rows] = [100, 30]) {
  const palette = palettes[theme];
  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }
  const cell = 8.4, line = 17.5;
  const width = cols * cell + 24, height = rows * line + 24;
  const frame = svg('svg', {
    viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, class: 'frame',
    'font-size': 14, 'font-family': 'ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, "Liberation Mono", monospace'
  });
  frame.append(svg('rect', { width, height, rx: 6, fill: palette.base }));
  function band(row, col, width, color, rows = 1) {
    frame.append(svg('rect', {
      x: 12 + col * cell, y: 12 + row * line, width: width * cell, height: rows * line, fill: palette[color]
    }));
  }
  function text(row, col, value, color = 'text', weight = 'normal') {
    if (!value) return;
    const run = svg('text', {
      x: 12 + col * cell, y: 25.3 + row * line, fill: palette[color], 'font-weight': weight,
      textLength: value.length * cell, lengthAdjust: 'spacingAndGlyphs'
    });
    run.textContent = value.replaceAll(' ', '\u00a0');
    frame.append(run);
  }
  function path(row, col, name, weight = 'normal') {
    const split = name.lastIndexOf('/') + 1;
    text(row, col, name.slice(0, split), 'secondary');
    text(row, col + split, name.slice(split), 'text', weight);
  }
  draw({ band, text, path }, concept);
  return frame;
}

function normalMode({ band, text }) {
  band(29, 0, 10, 'accent');
  band(29, 10, 90, 'surface');
  text(29, 2, 'NORMAL', 'onAccent', 'bold');
  text(29, 12, 'main', 'muted');
}

function hunkRail({ band, text, path }) {
  text(0, 2, 'Head:', 'muted');
  text(0, 8, 'main', 'accent', 'bold');
  for (const [row, heading, count] of [[2, 'Staged', '1'], [5, 'Unstaged', '2'], [22, 'Untracked', '1']]) {
    const active = row === 5;
    text(row, 0, '─', active ? 'muted' : 'faint');
    text(row, 2, heading, active ? 'text' : 'secondary', 'bold');
    text(row, heading.length + 3, '─'.repeat(94 - heading.length), active ? 'muted' : 'faint');
    text(row, 98, count, 'secondary');
  }
  band(7, 0, 99, 'preview');
  text(7, 0, '▌', 'accent');
  for (const [row, name, added, removed] of [
    [3, 'src/report.rs', 3, 0], [6, 'README.md', 2, 0], [7, 'src/ledger.rs', 5, 1], [23, 'notes.md', 4, 0]
  ]) {
    text(row, 2, row === 23 ? '?' : 'M', row === 23 ? 'muted' : 'change');
    path(row, 4, name, row === 7 ? 'bold' : 'normal');
    text(row, 94, `+${added}`, 'add');
    text(row, 97, `-${removed}`, 'del');
  }
  band(8, 0, 99, 'surface');
  text(8, 0, '│', 'faint');
  text(8, 2, '@@', 'muted');
  text(8, 5, '-22,7', 'del');
  text(8, 11, '+22,11', 'add');
  text(8, 18, '@@', 'muted');
  let oldLine = 22, newLine = 22;
  [
    '         &self.entries',
    '     }',
    ' ',
    '-    /// The sum of every entry.',
    '+    pub fn is_empty(&self) -> bool {',
    '+        self.entries.is_empty()',
    '+    }',
    '+',
    '+    /// The sum of every entry, in cents.',
    '     pub fn total_cents(&self) -> i64 {',
    '         self.entries.iter().map(|entry| entry.cents).sum()',
    '     }'
  ].forEach((line, i) => {
    const row = 9 + i, sign = line[0];
    const ink = sign === '+' ? 'add' : sign === '-' ? 'del' : 'muted';
    band(row, 1, 10, ink === 'muted' ? 'surface' : `${ink}Bg`);
    text(row, 0, '│', 'faint');
    if (sign !== '+') text(row, 2, String(oldLine++), ink);
    if (sign !== '-') text(row, 5, String(newLine++), ink);
    text(row, 8, sign, ink, 'bold');
    text(row, 11, line.slice(1), ink === 'muted' ? 'secondary' : 'text');
  });
  for (let row = 24; row < 29; row++) text(row, 0, '~', 'faint');
  normalMode({ band, text });
  text(29, 18, 'git status');
  text(29, 29, '[RO]', 'warning');
  text(29, 89, '33%', 'muted');
  text(29, 95, '8:1', 'secondary');
}

// An illustrative buffer, not a capture. The two drawings share every source cell.
function threadline({ band, text, path }, concept) {
  const lines = [
    '//! Keep the ledger in whole cents.',
    '',
    'pub struct Entry {',
    '    pub label: String,',
    '    pub cents: i64,',
    '}',
    '',
    'pub struct Ledger {',
    '    entries: Vec<Entry>,',
    '}',
    '',
    'impl Ledger {',
    '    /// Add an entry unless it would leave the balance unchanged.',
    '    pub fn record(&mut self, entry: Entry) {',
    '        if entry.cents != 0 {',
    '            self.entries.push(entry);',
    '        }',
    '    }',
    '',
    '    pub fn is_empty(&self) -> bool {',
    '        self.entries.is_empty()',
    '    }',
    '',
    '    /// The sum of every entry, in cents.',
    '    pub fn total_cents(&self) -> i64 {',
    '        self.entries.iter().map(|entry| entry.cents).sum()',
    '    }',
    '}'
  ];
  band(15, 0, 99, 'cursorline');
  if (concept) band(15, 1, 4, 'accent');
  lines.forEach((line, row) => {
    const current = row === 15;
    text(row, 1, String(row + 1).padStart(3), current ? (concept ? 'onAccent' : 'accent') : 'muted',
      current && concept ? 'bold' : 'normal');
    const start = line.search(/\S/);
    if (start === -1) return;
    for (let indent = 0; indent < start; indent += 4) {
      if (concept && row === 15 && indent === 8) continue;
      text(row, 6 + indent, '│', 'guide');
    }
    if (concept && row >= 14 && row <= 16) text(row, 12, '╭│╰'[row - 14], 'accent');
    if (line.trimStart().startsWith('//')) {
      text(row, 6 + start, line.slice(start), 'muted');
      return;
    }
    for (const match of line.matchAll(/\w+|[^\s\w]+/g)) {
      const token = match[0];
      let ink = 'text';
      if (['pub', 'struct', 'impl', 'fn', 'mut', 'if'].includes(token)) ink = 'keyword';
      else if (/^[A-Z]|^(bool|i64)$/.test(token)) ink = 'type';
      else if (/^\W/.test(token)) ink = 'secondary';
      else if (token === '0') ink = 'warning';
      else if (line[match.index + token.length] === '(') ink = 'accent';
      const col = 6 + match.index;
      if (current && match.index === start) {
        band(row, col, 1, 'text');
        text(row, col, token[0], 'base');
        text(row, col + 1, token.slice(1), ink);
      } else {
        text(row, col, token, ink);
      }
    }
  });
  text(28, 0, '~', 'faint');
  normalMode({ band, text });
  path(29, 18, 'src/ledger.rs');
  text(29, 33, 'impl Ledger › record', 'secondary');
  text(29, 89, '57%', 'muted');
  if (concept) band(29, 92, 8, 'accent');
  text(29, 93, '16:13', concept ? 'onAccent' : 'secondary', concept ? 'bold' : 'normal');
}

function pairedInk({ band, text, path }) {
  band(0, 2, 96, 'surface', 29);
  text(0, 2, '╭', 'muted');
  text(0, 4, 'search', 'text', 'bold');
  text(0, 11, '─'.repeat(68) + ' 7 hits · 5 files ╮', 'muted');
  for (let row = 1; row <= 27; row++) {
    text(row, 2, '│', 'muted');
    text(row, 97, '│', 'muted');
    if (row >= 4) text(row, 59, '│', 'faint');
  }
  text(1, 4, '❯ Find', 'muted');
  text(2, 4, '❯ With', 'accent');
  text(2, 20, '▏', 'accent');
  for (const [row, name, count] of [
    [4, 'README.md', '1'], [7, 'src/ledger.rs', '1'], [10, 'src/main.rs', '1'],
    [13, 'src/report.rs', '2'], [18, 'tests/report.rs', '2']
  ]) {
    path(row, 5, name, 'bold');
    text(row, 6 + name.length, '─'.repeat(49 - name.length), 'faint');
    text(row, 56, count, 'secondary');
  }
  band(5, 4, 54, 'raised', 2);
  text(5, 4, '╭', 'accent');
  text(6, 4, '╰', 'accent');
  const pairs = [
    [5, '8', '…whole cents; `', '` never goes thro…', '` never goes throug…'],
    [8, '30', '    pub fn ', '(&self) -> i64 {'],
    [11, '22', '…:money(ledger.', '()));'],
    [14, '24', "… the ledger's ", ', in whole percen…', ', in whole percent.'],
    [16, '26', '    match ledger.', '() {'],
    [19, '12', 'fn ', '_sums_every_entry() {'],
    [21, '13', '…_eq!(sample().', '(), 303900);']
  ];
  for (const [offset, word, ink, sign] of [[0, 'total_cents', 'del', '-'], [1, 'sum_cents', 'add', '+']]) {
    band(1 + offset, 11, word.length, `${ink}Bg`);
    text(1 + offset, 11, word, ink, 'bold');
    for (const [first, number, prefix, suffix, longer] of pairs) {
      const row = first + offset, col = 14 + prefix.length;
      if (!offset) text(row, 10 - number.length, number, 'secondary');
      text(row, 12, sign, ink, 'bold');
      text(row, 14, prefix, 'secondary');
      band(row, col, word.length, `${ink}Bg`);
      text(row, col, word, ink, 'bold');
      text(row, col + word.length, offset && longer ? longer : suffix, 'secondary');
    }
  }
  path(4, 61, 'README.md', 'bold');
  text(4, 70, ':8', 'secondary');
  band(12, 60, 36, 'preview');
  text(12, 60, '▌', 'accent');
  for (let n = 1; n <= 10; n++) text(n + 4, 62, String(n).padStart(2), n === 8 ? 'accent' : 'muted');
  text(5, 66, '# tally', 'accent', 'bold');
  text(7, 66, 'Reads a ledger, one entry per');
  text(9, 70, '2026-03-02  groceries   -4', 'add');
  text(10, 70, '2026-03-03  salary     310', 'add');
  text(12, 66, 'Amounts are kept as whole cent');
  text(14, 66, 'An empty ledger prints `');
  text(14, 90, 'no ent', 'add');
  text(28, 2, '╰', 'muted');
  for (const [col, key, hint] of [
    [5, 'enter', 'review'], [21, 'tab', 'field'], [34, 'ctrl-t', 'replace'],
    [52, 'ctrl-x', 'drop hit'], [71, 'ctrl-d', 'drop file ────────╯']
  ]) {
    band(28, col - 1, key.length + 2, 'raised');
    text(28, col, key, 'accent', 'bold');
    text(28, col + key.length + 2, hint, 'muted');
  }
  band(29, 0, 10, 'dimMode');
  band(29, 10, 90, 'dimSurface');
  text(29, 2, 'SEARCH', 'dimLabel', 'bold');
  text(29, 12, 'main', 'dimMuted');
  text(29, 16, '*', 'dimWarning');
  text(29, 19, 'README.md', 'dimText');
  text(29, 78, 'Spaces:2', 'dimMuted');
  text(29, 89, '10%', 'dimMuted');
  text(29, 95, '1:1', 'dimSecondary');
}
