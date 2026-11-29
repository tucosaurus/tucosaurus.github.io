// Evaporating cloud editor (markup: layouts/_shortcodes/evaporating-cloud.html).
//
// State is a flat object of field -> text. It's kept in two places:
//   - the URL hash (#c=<base64url JSON>), so the address bar is always a link
//     that reopens the whole cloud;
//   - localStorage, so coming back to the page without a link keeps your work.
// Nothing is ever sent to a server.

const KEY = "evaporating-cloud:v1";

const EXAMPLE = {
  a: "keep customers paying for the product",
  b: "respond quickly to what customers ask for",
  c: "keep the product stable",
  d: "release every change as soon as it’s ready",
  dp: "hold releases until they’ve been thoroughly tested",
  ab: "customers leave for tools that keep up with what they need",
  bd: "customers notice when a change waits for the next release",
  ac: "customers stop trusting a product that breaks",
  cdp: "only thorough testing before a release catches the bugs that matter",
  ddp: "thorough testing takes longer than customers are willing to wait",
  injection:
    "Ship small changes behind feature flags and turn them on for a few customers first. Testing happens in production with little risk, and nothing waits for a big release.",
};

const root = document.querySelector("[data-ec]");
if (root) init(root);

function init(root) {
  const diagram = root.querySelector(".ec-diagram");
  const layer = root.querySelector(".ec-arrows g");
  const fields = new Map();
  const boxes = {};
  root.querySelectorAll("[data-field]").forEach((el) => fields.set(el.dataset.field, el));
  root.querySelectorAll("[data-box]").forEach((el) => (boxes[el.dataset.box] = el));

  // ── State ──────────────────────────────────────────────────────────

  function read() {
    const s = {};
    fields.forEach((el, k) => {
      if (el.value.trim()) s[k] = el.value;
    });
    return s;
  }

  function write(s) {
    fields.forEach((el, k) => {
      el.value = typeof s[k] === "string" ? s[k] : "";
    });
    fields.forEach(grow);
    render();
    saveNow();
  }

  function load() {
    const m = location.hash.match(/^#c=(.+)$/);
    if (m) {
      try {
        return JSON.parse(decode(m[1]));
      } catch {}
    }
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  }

  let timer;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(saveNow, 250);
  }
  function saveNow() {
    clearTimeout(timer);
    const s = read();
    const empty = Object.keys(s).length === 0;
    try {
      empty ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
    const url = empty ? location.pathname + location.search : "#c=" + encode(JSON.stringify(s));
    history.replaceState(null, "", url);
  }

  // ── Rendering ──────────────────────────────────────────────────────

  function grow(el) {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }

  function render() {
    root.querySelectorAll("[data-say]").forEach((el) => {
      const v = fields.get(el.dataset.say).value.trim();
      el.textContent = v || el.dataset.placeholder;
      el.classList.toggle("is-empty", !v);
    });
    draw();
  }

  // Arrows run between box edges along the line joining their centres, so
  // they follow whatever arrangement the CSS grid gives (wide or stacked).
  function draw() {
    const o = diagram.getBoundingClientRect();
    const rect = (id) => {
      const r = boxes[id].getBoundingClientRect();
      return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    };
    const centre = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const exit = (r, toward, gap) => {
      const c = centre(r);
      const dx = toward.x - c.x;
      const dy = toward.y - c.y;
      const len = Math.hypot(dx, dy) || 1;
      const s = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
      return { x: c.x + dx * s + (dx / len) * gap, y: c.y + dy * s + (dy / len) * gap };
    };
    const segment = (from, to) => {
      const a = rect(from);
      const b = rect(to);
      return [exit(a, centre(b), 6), exit(b, centre(a), 6)];
    };

    let out = "";
    for (const [from, to] of [["b", "a"], ["c", "a"], ["d", "b"], ["dp", "c"]]) {
      const [p, q] = segment(from, to);
      out += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" marker-end="url(#ec-head)"/>`;
    }
    const [p, q] = segment("d", "dp");
    out += `<path class="ec-conflict" d="${zigzag(p, q)}"/>`;
    layer.innerHTML = out;
  }

  // ── Events ─────────────────────────────────────────────────────────

  root.addEventListener("input", (e) => {
    if (!e.target.matches("[data-field]")) return;
    grow(e.target);
    render();
    save();
  });

  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const hasWork = Object.keys(read()).length > 0;

    if (action === "copy") {
      saveNow();
      navigator.clipboard.writeText(location.href).then(
        () => flash(btn, "Copied"),
        () => flash(btn, "Couldn’t copy")
      );
    } else if (action === "example") {
      hasWork ? twice(btn, "Press again to replace your cloud", () => write(EXAMPLE)) : write(EXAMPLE);
    } else if (action === "clear" && hasWork) {
      twice(btn, "Press again to clear", () => write({}));
    }
  });

  // Destructive buttons need a second press within three seconds, instead of
  // a confirm() dialog.
  function twice(btn, prompt, action) {
    const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
    clearTimeout(btn._reset);
    if (btn.dataset.armed) {
      delete btn.dataset.armed;
      btn.textContent = label;
      action();
      return;
    }
    btn.dataset.armed = "1";
    btn.textContent = prompt;
    btn._reset = setTimeout(() => {
      delete btn.dataset.armed;
      btn.textContent = label;
    }, 3000);
  }

  function flash(btn, text) {
    const label = btn.dataset.label || (btn.dataset.label = btn.textContent);
    btn.textContent = text;
    clearTimeout(btn._reset);
    btn._reset = setTimeout(() => (btn.textContent = label), 2000);
  }

  window.addEventListener("hashchange", () => write(load()));

  let frame;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      fields.forEach(grow);
      draw();
    });
  }).observe(diagram);
  document.fonts?.ready.then(() => {
    fields.forEach(grow);
    draw();
  });

  write(load());
}

function zigzag(p, q) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const steps = Math.max(4, Math.round(len / 8));
  let d = `M${p.x},${p.y}`;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const s = (i % 2 ? 1 : -1) * 4;
    d += ` L${p.x + dx * t + nx * s},${p.y + dy * t + ny * s}`;
  }
  return d + ` L${q.x},${q.y}`;
}

// UTF-8 safe base64url, so the hash survives any text.
function encode(str) {
  let bin = "";
  new TextEncoder().encode(str).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decode(str) {
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
