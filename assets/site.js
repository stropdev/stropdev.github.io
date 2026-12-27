// strop.dev — three behaviours, no framework: the theme switcher, the arrows
// under a row of screens and the copy button. Every page works without this file; the <head> applies a stored
// palette before first paint so there is no flash.
document.documentElement.classList.add("js");

(function () {
  var KEY = "strop-palette";
  var PALETTES = ["copper", "copper-light", "alder", "carbide"];
  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-set-palette]"));

  var appearance = document.querySelector("[data-appearance]");
  var preference = window.matchMedia("(prefers-color-scheme: dark)");

  function isDark() {
    return getComputedStyle(document.documentElement).colorScheme === "dark";
  }

  function current() {
    return document.documentElement.dataset.palette || null;
  }

  function reflect() {
    var name = current();
    var dark = isDark();
    var label = dark ? "Switch to Copper Light" : "Switch to Copper (dark)";
    appearance.setAttribute("aria-label", label);
    appearance.title = label;
    // Every screen follows the theme of the page.
    var shown = name || (dark ? "copper" : "copper-light");
    document.querySelectorAll("img[data-screen]").forEach(function (img) {
      var source = img.parentNode.querySelector("source");
      var file = "img/frames/" + shown + "/" + img.dataset.screen + ".svg";
      if (source) source.remove();
      if (img.getAttribute("src") !== file) img.src = file;
    });
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.setPalette === shown ? "true" : "false");
    });
  }

  function set(name) {
    if (name && PALETTES.indexOf(name) === -1) name = null;
    if (name) {
      document.documentElement.dataset.palette = name;
    } else {
      delete document.documentElement.dataset.palette;
    }
    try {
      if (name) localStorage.setItem(KEY, name); else localStorage.removeItem(KEY);
    } catch (_) {}
    reflect();
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      // Pressing the chosen theme again returns to the system preference.
      set(button.dataset.setPalette === current() ? null : button.dataset.setPalette);
    });
  });

  appearance.addEventListener("click", function () {
    set(isDark() ? "copper-light" : "copper");
  });
  preference.addEventListener("change", reflect);
  if (current() && PALETTES.indexOf(current()) === -1) set(null);
  reflect();
})();

// Arrows and a counter under each row of screens. The row scrolls without them.
document.querySelectorAll("[data-strip]").forEach(function (strip) {
  var items = strip.children;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var nav = document.createElement("div");
  nav.className = "strip-nav";
  function arrow(text, label, step) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", function () {
      var to = items[Math.max(0, Math.min(items.length - 1, at() + step))];
      strip.scrollTo({ left: to.offsetLeft - items[0].offsetLeft, behavior: still.matches ? "auto" : "smooth" });
    });
    nav.appendChild(b);
    return b;
  }
  function at() {
    if (strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2) return items.length - 1;
    return Math.round(strip.scrollLeft / (items[0].offsetWidth + 20));
  }
  var back = arrow("←", "Previous screen", -1);
  var next = arrow("→", "Next screen", 1);
  var count = document.createElement("span");
  nav.appendChild(count);
  function update() {
    var i = at();
    back.disabled = i === 0;
    next.disabled = i === items.length - 1;
    count.textContent = (i + 1) + " of " + items.length;
  }
  strip.after(nav);
  strip.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
});

(function () {
  var button = document.querySelector("[data-copy]");
  var status = document.querySelector("[data-copy-status]");
  if (!button) return;
  button.addEventListener("click", function () {
    var text = button.getAttribute("data-copy");
    var done = function () {
      if (status) status.textContent = "copied";
      window.setTimeout(function () { if (status) status.textContent = ""; }, 1800);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () {
        if (status) status.textContent = "select the command and copy it";
      });
    } else if (status) {
      status.textContent = "select the command and copy it";
    }
  });
})();
