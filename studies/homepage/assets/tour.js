'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const themes = all('[data-theme]');
const screens = all('[data-frame]');
const choices = all('[data-select]');
const scenes = all('[data-scene]');
let current = 0;

function scheme(mode) {
  document.documentElement.dataset.mode = mode;
  themes.forEach(button => button.setAttribute('aria-pressed', button.dataset.theme === mode));
  const light = mode === 'light';
  all('[data-palette]').forEach(label => label.textContent = light ? 'Copper Light' : 'Copper');
  screens.forEach(button => {
    button.querySelector('img').src = `assets/frame-${button.dataset.frame}${light ? '-light' : ''}.svg`;
  });
}
themes.forEach(button => button.addEventListener('click', () => scheme(button.dataset.theme)));

function choose(name) {
  current = choices.findIndex(button => button.dataset.select === name);
  choices.forEach((button, n) => button.setAttribute('aria-pressed', n === current));
  scenes.forEach(scene => scene.hidden = scene.dataset.scene !== name);
}
choices.forEach(button => button.addEventListener('click', () => choose(button.dataset.select)));
all('[data-jump]').forEach(link => link.addEventListener('click', () => choose(link.dataset.jump)));
all('[data-step]').forEach(button => button.addEventListener('click', () => {
  const next = (current + Number(button.dataset.step) + choices.length) % choices.length;
  choose(choices[next].dataset.select);
  if (button.closest('.binding')) $('#lesson').scrollIntoView();
}));

const dialog = $('dialog');
if (dialog) {
  const photo = $('.photo');
  const detail = $('#detail');
  const magnify = $('#magnify');
  function zoom(full) {
    photo.classList.toggle('full', full);
    magnify.setAttribute('aria-pressed', full);
    photo.scrollTop = photo.scrollLeft = 0;
  }
  function openCapture() {
    const button = screens[current];
    const img = button.querySelector('img');
    detail.alt = img.alt;
    detail.src = img.src;
    $('#zoomtitle').textContent = button.dataset.name + ' · v0.82.0 Preview';
    zoom(false);
    dialog.showModal();
  }
  all('.screen, .enlarge').forEach(button => button.addEventListener('click', openCapture));
  magnify.addEventListener('click', () => zoom(!photo.classList.contains('full')));
  $('#close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
}

// Only the focused practice button reads keys. Nothing is sent to an editor.
const listen = $('#listen');
if (listen) {
  const feedback = $('#feedback');
  const idle = feedback.textContent;
  const mappings = {' f':'find', ' R':'replace', ' gg':'git', ' ?':'help'};
  let playing = false;
  let prefix = '';
  function practice(on, message) {
    playing = on;
    prefix = '';
    listen.setAttribute('aria-pressed', on);
    listen.querySelector('span').textContent = on ? 'Stop' : 'Try the keys';
    feedback.textContent = message;
  }
  listen.addEventListener('click', () => {
    listen.focus();
    practice(!playing, playing ? idle : 'Press Space to start. Esc cancels.');
  });
  listen.addEventListener('blur', () => practice(false, idle));
  listen.addEventListener('keydown', event => {
    if (!playing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') return practice(false, idle);
    if (event.key.length !== 1) return;
    event.preventDefault();
    if (event.repeat) return;
    prefix += event.key;
    const match = mappings[prefix];
    if (match) {
      choose(match);
      practice(false, screens[current].dataset.name + ' selected.');
      if (window.matchMedia('(max-width: 950px)').matches) $('.display').scrollIntoView({block:'nearest'});
    } else if (prefix === ' ') {
      feedback.textContent = 'Space → f, R, g g or ?';
    } else if (prefix === ' g') {
      feedback.textContent = 'Space g → press g again.';
    } else {
      prefix = '';
      feedback.textContent = 'No match. Start with Space.';
    }
  });
}
