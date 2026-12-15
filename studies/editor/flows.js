// Drawings based on headless grids, not screenshots. Keep each before/after pair
// on the same terminal size and change only the cells under discussion.
function picker({ band, text }, title, count, query, options = {}) {
  const { cols = 48, rows = 12, inset = 0, mode = title, file = 'ledger.rs',
    footer = 'enter  open   ↑↓  move', position = '12%  1:1' } = options;
  const right = cols - inset - 1, bottom = rows - 2;
  const rule = (y, left, body, end) => {
    text(y, inset, left + ' ' + body + ' ' + '─'.repeat(right - inset - body.length - end.length - 2) + end, 'muted');
  };
  rule(inset, '╭', title, ` ${count} ╮`);
  text(inset, inset + 2, title, 'accent', 'bold');
  for (let y = inset + 1; y < bottom; y++) {
    text(y, inset, '│', 'muted');
    text(y, right, '│', 'muted');
  }
  band(inset + 1, inset + 1, right - inset - 1, 'surface');
  text(inset + 1, inset + 2, '❯', 'accent');
  text(inset + 1, inset + 4, query);
  if (!options.withField) text(inset + 1, inset + 4 + query.length, '▏', 'accent');
  rule(bottom, '╰', ' ' + footer, '╯');
  band(bottom + 1, 0, cols, 'dimSurface');
  band(bottom + 1, 0, 10, 'dimMode');
  text(bottom + 1, 1, mode.toUpperCase().padStart(Math.floor((10 + mode.length) / 2) - 1), 'dimLabel', 'bold');
  text(bottom + 1, 12, file, 'dimText');
  text(bottom + 1, cols - position.length - 2, position, 'dimSecondary');
}

function select({ band, text }, row, col = 2, width = 44) {
  band(row, col - 1, width + 2, 'preview');
  text(row, col, '▌', 'accent');
}

function fileRows(grid, concept) {
  const { text } = grid;
  picker(grid, 'files', '2 of 7', 'mod.rs');
  select(grid, 3);
  ['client', 'server'].forEach((parent, i) => {
    text(3 + i, 4, 'mod.rs', 'text', 'bold');
    if (concept) {
      text(3 + i, 18, parent, 'accent', 'bold');
      text(3 + i, 24, '/…/parser/', 'secondary');
    } else text(3 + i, 18, '…red/completecommon/parser/', 'muted');
  });
}

function symbolRows(grid, concept, project) {
  const { text } = grid;
  const name = project ? 'parse' : 'record';
  picker(grid, project ? 'workspace symbols' : 'symbols', project ? '2 of 8' : '2 of 6', name, { mode: 'symbols' });
  select(grid, 3);
  const scopes = project ? ['client/…/mod.rs', 'server/…/mod.rs'] : ['impl Ledger', 'impl Audit'];
  scopes.forEach((scope, i) => {
    text(3 + i, 4, project ? 'fn' : 'meth', 'type');
    text(3 + i, 12, name, 'text', 'bold');
    if (concept) text(3 + i, 21, scope, 'accent');
    text(3 + i, 42, project ? ':1' : i ? ':7' : ':3', 'muted');
  });
}

function searchPreview(grid, concept) {
  const { text, band } = grid;
  picker(grid, 'search', '1 hit · 1 file', 'Find d4c2', {
    cols: 80, rows: 14, footer: 'enter  open   ctrl-t  replace   ctrl-x  drop hit   ctrl-d  drop file'
  });
  text(3, 3, 'jobs.log ' + '─'.repeat(31) + ' 1', 'secondary');
  select(grid, 4, 2, 45);
  text(4, 7, '1', 'muted');
  text(4, 10, '…e: request d4c2 retry after 5s st…');
  band(4, 22, 4, 'raised');
  text(4, 22, 'd4c2', 'accent', 'bold');
  for (let y = 3; y < 12; y++) text(y, 48, '│', 'muted');
  text(3, 50, 'jobs.log:1', 'secondary');
  band(4, 49, 30, 'preview');
  text(4, 49, '▌', 'accent');
  text(4, 52, '1', 'muted');
  text(4, 55, concept ? '…request d4c2 retry af…' : '2026-12-04T12:05:19Z');
  if (concept) {
    band(4, 64, 4, 'raised');
    text(4, 64, 'd4c2', 'accent', 'bold');
  }
}

function bufferRows(grid, concept) {
  const { text } = grid;
  text(0, 0, '▎  1  fn west() {}', 'dimText');
  for (let y = 1; y < 11; y++) text(y, 0, '~', 'faint');
  picker(grid, 'buffers', '3', '', { inset: 1, file: 'west.rs', position: '100%  1:1' });
  text(3, 3, 'language:rust path:src/ glob:"**/*.rs" cas', 'muted');
  select(grid, 5, 3, 42);
  ['west.rs', 'east.rs'].forEach((name, i) => {
    if (concept) {
      text(4 + i, 5, name, 'text', 'bold');
      text(4 + i, 15, '…/reconciliation/reports/', 'muted');
    } else text(4 + i, 5, 'services/billing/src/reconciliation/re…');
  });
  text(6, 5, 'ledger.rs');
}

function reviewGate(grid, concept) {
  const { text, band } = grid;
  picker(grid, 'search', '2 hits · 1 file', 'Find retry AND request', {
    withField: true, footer: concept ? 'tab  edit Find' : 'enter  review   tab  field'
  });
  band(2, 1, 46, 'surface');
  text(2, 2, '❯ With again▏', 'accent');
  text(4, 3, 'note.txt ' + '─'.repeat(30) + ' 2', 'secondary');
  if (concept) {
    text(3, 2, 'With needs one positive term. Found 2.', 'del', 'bold');
    select(grid, 5);
    for (const i of [0, 1]) {
      text(5 + i, 7, '1  retry request');
      text(5 + i, i ? 16 : 10, i ? 'request' : 'retry', 'accent', 'bold');
    }
  } else {
    band(5, 1, 46, 'preview', 2);
    text(5, 2, '╭', 'accent');
    text(6, 2, '╰', 'accent');
    for (const i of [0, 1]) {
      text(5 + i * 2, 7, '1  - retry request');
      text(6 + i * 2, 10, i ? '+ retry again' : '+ again request');
      text(5 + i * 2, i ? 18 : 12, i ? 'request' : 'retry', 'del', 'bold');
      text(6 + i * 2, i ? 18 : 12, 'again', 'add', 'bold');
    }
  }
}

const pickerStudies = {
  files: {
    surface: '04 / Find file', headline: 'Tell the twins apart.', keys: 'Space f → mod.rs',
    note: 'Both paths end in shared/completecommon/parser/mod.rs. Clipping from the left hides the only clue: client or server.',
    constraint: 'Keep the filename fixed. Spend the remaining cells on the first differing directory and fold the shared middle. Ranking and Enter stay the same.',
    before: 'Two mod.rs rows with identical clipped paths.', after: 'The same rows identify client and server before the shared parser folder.',
    draw: fileRows, grid: [48, 12], detail: [17, 2, 29, 4]
  },
  symbols: {
    surface: '05 / File symbols', headline: 'Whose method?', keys: 'Space s → record',
    note: 'Two methods in ledger.rs share a name. The line numbers tell you where they are, but not whether you’re recording a ledger entry or an audit event.',
    constraint: 'Use the enclosing declaration only when the outline can supply it. Never guess from indentation. Keep the line numbers aligned.',
    before: 'Two record methods on lines 3 and 7.', after: 'The record methods are labelled impl Ledger and impl Audit.',
    draw: (grid, concept) => symbolRows(grid, concept, false), grid: [48, 12], detail: [11, 2, 34, 4]
  },
  workspace: {
    surface: '06 / Project symbols', headline: 'Which module?', keys: 'Space S → parse',
    note: 'Two functions called parse. Both on line 1. At this height there’s no file preview, and neither full path fits beside the name.',
    constraint: 'Use the same shortened parents as Find file. Keep the function kind, name and jump target intact. Lowercase s searches just the current file.',
    before: 'Two identical parse functions, both on line 1.', after: 'The project results distinguish client and server paths to mod.rs.',
    draw: (grid, concept) => symbolRows(grid, concept, true), grid: [48, 12], detail: [11, 2, 34, 4]
  },
  grep: {
    surface: '07 / Project search', headline: 'Reveal the match.', keys: 'Space / → d4c2',
    note: 'The result shows the request ID. The preview of that same line shows only a timestamp. Shift the preview just far enough to read the match in context.',
    constraint: 'Ellipses mark clipped text. Keep the source column when the hit already fits. Moving the preview must not move the cursor in the file.',
    before: 'A search for d4c2 shows only a timestamp in the preview.', after: 'The preview now shows request d4c2 retry with the ID highlighted.',
    draw: searchPreview, grid: [80, 14], detail: [48, 2, 31, 4]
  },
  buffers: {
    surface: '08 / Open buffers', headline: 'Name the return trip.', keys: 'Space b → Enter',
    note: 'You’re in west.rs. The selected row would take you back to east.rs, but both paths disappear at the same point before either filename appears.',
    constraint: 'Show names before shared folders. Retain the floating card, recent-buffer order and second-row selection. No extra keystrokes.',
    before: 'Two clipped service paths hide their filenames. The second is selected.', after: 'west.rs and east.rs appear first. The selected row is east.rs.',
    draw: bufferRows, grid: [48, 12], detail: [2, 4, 32, 4]
  },
  review: {
    surface: '09 / Replace', headline: 'Don’t promise two edits.', keys: 'Space R → retry AND request → Tab → again',
    note: 'Both terms matched, but which one should become “again”? Review refuses the ambiguity. Explain it before Enter instead of drawing two impossible edits.',
    constraint: 'Keep both hits visible. Restore the replacement pairs and Review action once there’s exactly one positive term. Enter opens Review, not a write.',
    before: 'Two proposed edits and an Enter review hint for an ambiguous query.', after: 'Two original hits, one diagnostic, and Tab to edit Find. No speculative replacements.',
    draw: reviewGate, grid: [48, 12], detail: [1, 2, 41, 7]
  }
};
