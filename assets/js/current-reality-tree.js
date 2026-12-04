// Current reality tree editor (markup: layouts/_shortcodes/current-reality-tree.html).
//
// Runs entirely in the browser. The page ships an empty frame; this script
// builds the boxes, which you type into
// directly, lays out the tree and draws the arrows.
//
// State is a list of statements, each { t: text, by: causes, u: undesirable }.
// `by` is what the person typed, e.g. "3 + 4, 6": numbers joined by + (or
// "and") must all hold together, and commas (or "or") separate causes that
// are each enough on their own. It's kept in two places:
//   - the URL hash (#t=<base64url JSON>), so the address bar is always a link
//     that reopens the whole tree;
//   - localStorage, so coming back to the page without a link keeps your work.
// Nothing is ever sent to a server.

import { encode, decode, twice, flash } from "./tool-kit.js";

const KEY = "current-reality-tree:v1";

const EXAMPLE = [
  { t: "releases slip past the date we promised", by: "5 + 6", u: true },
  { t: "customers find bugs soon after each release", by: "7", u: true },
  { t: "engineers spend much of the week fighting fires", by: "2", u: true },
  { t: "new engineers take months to become productive", by: "8 + 9", u: true },
  { t: "each release bundles weeks of changes", by: "10" },
  { t: "bugs turn up at the end, when there’s no time left to fix them", by: "10 + 11" },
  { t: "some bugs get through testing", by: "5 + 11" },
  { t: "little of the code has tests a newcomer can lean on", by: "12" },
  { t: "how the system works lives in a few people’s heads", by: "13" },
  { t: "testing happens by hand at the end of each cycle", by: "12" },
  { t: "testing by hand can’t cover every change in a big release", by: "" },
  { t: "writing automated tests is seen as time taken from features", by: "13" },
  { t: "the team is judged on features shipped, not on the health of the product", by: "" },
];

const root = document.querySelector("[data-crt]");
if (root) init(root);

function init(root) {
  const scroller = root.querySelector(".crt-scroll");
  const diagram = root.querySelector(".crt-diagram");
  const nodesEl = root.querySelector(".crt-nodes");
  const layer = root.querySelector(".crt-arrows g");
  const readEl = root.querySelector(".crt-read");
  const rootsEl = root.querySelector(".crt-roots");

  let ents = [];
  let open = -1; // the box being edited, whose controls are showing

  const blank = () => ({ t: "", by: "", u: false });

  // ── State ──────────────────────────────────────────────────────────

  function clean(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((e) => e && typeof e === "object")
      .map((e) => ({
        t: typeof e.t === "string" ? e.t : "",
        by: typeof e.by === "string" ? e.by : "",
        u: e.u === true,
      }));
  }

  const isEmpty = () => ents.every((e) => !e.t.trim() && !e.by.trim() && !e.u);

  function load() {
    const m = location.hash.match(/^#t=(.+)$/);
    if (m) {
      try {
        return clean(JSON.parse(decode(m[1])));
      } catch {}
    }
    try {
      return clean(JSON.parse(localStorage.getItem(KEY)));
    } catch {
      return [];
    }
  }

  function serialise() {
    return JSON.stringify(
      ents.map((e) => {
        const o = { t: e.t };
        if (e.by.trim()) o.by = e.by;
        if (e.u) o.u = true;
        return o;
      })
    );
  }

  let timer;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(saveNow, 250);
  }
  function saveNow() {
    clearTimeout(timer);
    const empty = isEmpty();
    const json = serialise();
    try {
      empty ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, json);
    } catch {}
    history.replaceState(null, "", empty ? location.pathname + location.search : "#t=" + encode(json));
  }

  function write(next) {
    ents = next.length ? next : [blank()];
    open = -1;
    render(true);
    saveNow();
  }

  // ── The tree as a graph ────────────────────────────────────────────

  // "3 + 4, 6" → [[3, 4], [6]] as 1-based numbers, unchecked.
  function groupsOf(str) {
    const groups = [];
    for (const chunk of str.split(/[,;]|\bor\b/i)) {
      const g = [...new Set((chunk.match(/\d+/g) || []).map(Number))];
      if (g.length) groups.push(g);
    }
    return groups;
  }
  const format = (groups) => groups.map((g) => g.join(" + ")).join(", ");

  function graph() {
    const n = ents.length;
    const causes = ents.map((e, j) =>
      groupsOf(e.by)
        .map((g) => g.map((k) => k - 1).filter((i) => i >= 0 && i < n && i !== j))
        .filter((g) => g.length)
    );
    const effects = ents.map(() => []);
    causes.forEach((gs, j) =>
      gs.flat().forEach((i) => effects[i].includes(j) || effects[i].push(j))
    );

    // Rank = longest chain of causes beneath a statement. A loop (which a
    // tree can have) is cut where it closes, so the walk always ends.
    const rank = new Array(n).fill(-1);
    const onStack = new Array(n).fill(false);
    const visit = (i) => {
      if (rank[i] >= 0) return rank[i];
      onStack[i] = true;
      let r = 0;
      for (const c of causes[i].flat()) if (!onStack[c]) r = Math.max(r, visit(c) + 1);
      onStack[i] = false;
      return (rank[i] = r);
    };
    for (let i = 0; i < n; i++) visit(i);

    // Effects that lead nowhere sit on the top row, so the undesirable
    // effects line up where the tree ends.
    const top = Math.max(0, ...rank);
    ents.forEach((e, i) => {
      if (!effects[i].length && (causes[i].length || e.u)) rank[i] = top;
    });

    const reach = (i, seen = new Set()) => {
      for (const j of effects[i]) if (!seen.has(j)) seen.add(j), reach(j, seen);
      return seen;
    };
    const udes = ents.flatMap((e, i) => (e.u ? [i] : []));
    const roots = ents
      .map((_, i) => i)
      .filter((i) => !causes[i].length && effects[i].length)
      .map((i) => ({ i, hits: [...reach(i)].filter((j) => ents[j].u).length }))
      .sort((a, b) => b.hits - a.hits || a.i - b.i);
    const most = roots.length ? roots[0].hits : 0;
    const core = new Set(most ? roots.filter((r) => r.hits === most).map((r) => r.i) : []);

    return { causes, effects, rank, top, udes, roots, core };
  }

  // ── Rendering ──────────────────────────────────────────────────────

  const esc = (s) =>
    s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const said = (i) => ents[i].t.trim().replace(/[.\s]+$/, "");

  function grow(el) {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }

  // Each statement is a box you type into. Its controls (causes, UDE,
  // add cause, remove) show inside the box while it has focus.
  const nodeHTML = (i) => `
    <div class="crt-node" data-node="${i}">
      <span class="crt-tag"></span>
      <textarea data-k="t" rows="1" aria-label="Statement ${i + 1}" placeholder="something that’s true now"></textarea>
      <div class="crt-meta">
        <label class="crt-by">because of <input data-k="by" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. 3 + 4"></label>
        <span class="crt-actions">
          <label class="crt-ude"><input data-k="u" type="checkbox"> UDE</label>
          <button type="button" data-action="cause">Add cause</button>
          <button type="button" data-action="remove">Remove</button>
        </span>
      </div>
    </div>`;

  // Boxes are kept between renders so typing never loses focus; they're
  // rebuilt only when statements are added, removed or replaced.
  function syncNodes(g, rebuild) {
    if (rebuild || nodesEl.children.length !== ents.length) {
      nodesEl.innerHTML = ents.map((_, i) => nodeHTML(i)).join("");
      [...nodesEl.children].forEach((el, i) => {
        el.querySelector('[data-k="t"]').value = ents[i].t;
        el.querySelector('[data-k="by"]').value = ents[i].by;
        el.querySelector('[data-k="u"]').checked = ents[i].u;
      });
    }
    [...nodesEl.children].forEach((el, i) => {
      const tag = tagFor(i, g);
      el.querySelector(".crt-tag").textContent = `${i + 1}${tag ? " · " + tag : ""}`;
      el.classList.toggle("is-ude", ents[i].u);
      el.classList.toggle("is-core", g.core.has(i));
      el.classList.toggle("is-open", i === open);
      grow(el.querySelector("textarea"));
    });
  }

  function render(rebuild = false) {
    const g = graph();
    syncNodes(g, rebuild);
    drawTree(g);
    renderRead(g);
    renderRoots(g);
  }

  function tagFor(i, g) {
    if (ents[i].u) return "UDE";
    if (g.core.has(i)) return "Core problem";
    if (!g.causes[i].length && g.effects[i].length) return "Root cause";
    return "";
  }

  function drawTree(g) {
    const { causes, rank, top } = g;
    const n = ents.length;

    const nodes = [...nodesEl.children];

    // A layered layout. Items 0..n-1 are the statements; an arrow that skips
    // rows gets a waypoint (an item ≥ n) in each row it crosses, so it runs
    // through the gaps between boxes instead of behind them.
    const itemRank = [...rank];
    const up = ents.map(() => []);
    const down = ents.map(() => []);
    const link = (a, b) => (up[a].push(b), down[b].push(a));
    const chains = new Map();
    causes.forEach((gs, j) =>
      gs.flat().forEach((i) => {
        const key = i + ">" + j;
        if (chains.has(key)) return;
        const chain = [];
        if (rank[j] > rank[i]) {
          let prev = i;
          for (let r = rank[i] + 1; r < rank[j]; r++) {
            const v = itemRank.push(r) - 1;
            up.push([]);
            down.push([]);
            chain.push(v);
            link(prev, v);
            prev = v;
          }
          link(prev, j);
        }
        chains.set(key, chain);
      })
    );
    const m = itemRank.length;

    // Order each row by where its neighbours sit, a few passes up and down,
    // to keep arrows from crossing.
    const rows = Array.from({ length: top + 1 }, () => []);
    for (let k = 0; k < m; k++) rows[itemRank[k]].push(k);
    const xpos = new Array(m).fill(0);
    const place = (row) => row.forEach((k, idx) => (xpos[k] = idx - (row.length - 1) / 2));
    rows.forEach(place);
    const sortRow = (row, nbrs) => {
      const key = new Map(
        row.map((k) => {
          const ns = nbrs[k];
          return [k, ns.length ? ns.reduce((s, x) => s + xpos[x], 0) / ns.length : xpos[k]];
        })
      );
      row.sort((a, b) => key.get(a) - key.get(b));
      place(row);
    };
    for (let pass = 0; pass < 6; pass++) {
      for (let r = 1; r <= top; r++) sortRow(rows[r], down);
      for (let r = top - 1; r >= 0; r--) sortRow(rows[r], up);
    }

    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const w = nodes[0] ? nodes[0].offsetWidth : 0;
    const vw = 0.5 * rem;
    const vgap = 3.25 * rem;
    const size = (k) => (k < n ? w : vw);
    const gap = (a, b) => (a < n && b < n ? 1.75 * rem : 0.75 * rem);
    const rowWidth = (row) =>
      row.reduce((s, k, idx) => s + size(k) + (idx ? gap(row[idx - 1], k) : 0), 0);
    const width = Math.max(scroller.clientWidth, ...rows.map(rowWidth));

    const cx = new Array(m);
    const rowTop = new Array(top + 1);
    const rowH = new Array(top + 1);
    const box = new Array(n);
    let y = 0;
    for (let r = top; r >= 0; r--) {
      const row = rows[r];
      const real = row.filter((k) => k < n);
      const h = real.length ? Math.max(...real.map((i) => nodes[i].offsetHeight)) : 0;
      rowTop[r] = y;
      rowH[r] = h;
      let x = (width - rowWidth(row)) / 2;
      row.forEach((k, idx) => {
        if (idx) x += gap(row[idx - 1], k);
        cx[k] = x + size(k) / 2;
        if (k < n) {
          const nh = nodes[k].offsetHeight;
          box[k] = { x, y: y + (h - nh) / 2, w, h: nh };
          nodes[k].style.left = x + "px";
          nodes[k].style.top = box[k].y + "px";
        }
        x += size(k);
      });
      y += h + vgap;
    }
    diagram.style.width = width + "px";
    diagram.style.height = Math.max(0, y - vgap) + "px";

    // Arrows leave the top of a cause and enter the bottom of its effect.
    // Causes that only work together share an ellipse across their arrows.
    const next = (i, j) => cx[chains.get(i + ">" + j)[0] ?? j];
    const outgoing = g.effects.map((js, i) => [...js].sort((a, b) => next(i, a) - next(i, b)));
    const startOf = (i, j) => {
      const list = outgoing[i];
      const k = list.indexOf(j);
      const spread = Math.min(14, (w - 20) / Math.max(1, list.length));
      return { x: cx[i] + (k - (list.length - 1) / 2) * spread, y: box[i].y - 3 };
    };
    const out = [];
    for (let j = 0; j < n; j++) {
      const groups = causes[j];
      const spread = Math.min(26, (w - 20) / Math.max(1, groups.length));
      groups.forEach((grp, gi) => {
        const t = {
          x: cx[j] + (gi - (groups.length - 1) / 2) * spread,
          y: box[j].y + box[j].h + 4,
        };
        const lasts = grp.map((i) => {
          const pts = [startOf(i, j)];
          for (const v of chains.get(i + ">" + j)) {
            const r = itemRank[v];
            pts.push({ x: cx[v], y: rowTop[r] + rowH[r] }, { x: cx[v], y: rowTop[r] });
          }
          pts.push(t);
          out.push(
            `<polyline points="${pts.map((p) => p.x + "," + p.y).join(" ")}" marker-end="url(#crt-head)"/>`
          );
          return pts[pts.length - 2];
        });
        if (grp.length > 1 && lasts.every((s) => s.y > t.y)) {
          const lowest = Math.min(...lasts.map((s) => s.y));
          const ey = t.y + Math.min(1.4 * rem, (lowest - t.y) / 2);
          const xs = lasts.map((s) => s.x + ((t.x - s.x) * (s.y - ey)) / (s.y - t.y));
          const lo = Math.min(...xs);
          const hi = Math.max(...xs);
          out.push(
            `<ellipse class="crt-and" cx="${(lo + hi) / 2}" cy="${ey}" rx="${(hi - lo) / 2 + 9}" ry="6"/>`
          );
        }
      });
    }
    layer.innerHTML = out.join("");
  }

  function renderRead(g) {
    const say = (i) => {
      const s = said(i);
      return s
        ? `<span class="crt-say">${esc(s)}</span>`
        : `<span class="crt-say is-empty">statement ${i + 1}</span>`;
    };
    const order = ents.map((_, j) => j).sort((a, b) => g.rank[a] - g.rank[b] || a - b);
    const lines = [];
    for (const j of order) {
      for (const grp of g.causes[j]) {
        lines.push(`<li>If ${grp.map(say).join(" and ")}, then ${say(j)}.</li>`);
      }
    }
    readEl.innerHTML = lines.length
      ? lines.join("")
      : `<li class="crt-hint">Give a statement its causes and the if–then sentences appear here.</li>`;
  }

  function renderRoots(g) {
    const name = (i) => {
      const s = said(i);
      return s ? esc(s) : `<span class="is-empty">statement ${i + 1}</span>`;
    };
    const items = [];
    if (!g.udes.length) {
      items.push(
        `<li class="crt-hint">Tick “UDE” on the statements you want gone, and this shows which causes lie under them.</li>`
      );
    } else {
      const total = g.udes.length;
      for (const { i, hits } of g.roots) {
        if (!hits) continue;
        items.push(
          `<li class="${g.core.has(i) ? "is-core" : ""}"><span class="crt-say">${name(i)}</span> <span class="crt-count">${i + 1} · leads to ${hits} of ${total} undesirable effect${total === 1 ? "" : "s"}</span></li>`
        );
      }
      const loose = g.udes.filter((i) => !g.causes[i].length);
      if (loose.length) {
        items.push(
          `<li class="crt-hint">Nothing in the tree explains ${loose.map((i) => i + 1).join(", ")} yet.</li>`
        );
      } else if (!items.length) {
        items.push(`<li class="crt-hint">Keep asking why until you reach causes with nothing under them.</li>`);
      }
    }
    rootsEl.innerHTML = items.join("");
  }

  // ── Editing ────────────────────────────────────────────────────────

  // Removing statement k renumbers every reference above it.
  function removeAt(k) {
    ents.splice(k, 1);
    open = -1;
    for (const e of ents) {
      const before = groupsOf(e.by);
      const after = before
        .map((grp) => grp.filter((x) => x !== k + 1).map((x) => (x > k + 1 ? x - 1 : x)))
        .filter((grp) => grp.length);
      if (format(after) !== format(before)) e.by = format(after);
    }
    if (!ents.length) ents.push(blank());
    render(true);
    saveNow();
  }

  function focusNode(i) {
    const ta = nodesEl.querySelector(`[data-node="${i}"] textarea`);
    if (!ta) return;
    ta.focus({ preventScroll: true });
    ta.closest(".crt-node").scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  }

  root.addEventListener("input", (e) => {
    const el = e.target;
    const node = el.closest("[data-node]");
    if (!node || !el.matches("[data-k]")) return;
    const ent = ents[+node.dataset.node];
    if (el.dataset.k === "u") ent.u = el.checked;
    else ent[el.dataset.k] = el.value;
    render();
    save();
  });

  // The open box shows its controls and grows, so the tree is laid out
  // again. It's tracked here rather than with :focus-within because Safari
  // doesn't focus a clicked button, and the controls would vanish mid-click.
  let frame;
  const relayout = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => render());
  };
  const setOpen = (i) => {
    if (i === open) return;
    open = i;
    relayout();
  };
  nodesEl.addEventListener("focusin", (e) => setOpen(+e.target.closest("[data-node]").dataset.node));
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".crt-node")) setOpen(-1);
  });

  // Enter or Escape finishes a statement rather than starting a new line.
  nodesEl.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === "Escape") && e.target.matches('textarea, input[type="text"]')) {
      e.preventDefault();
      e.target.blur();
      setOpen(-1);
    }
  });

  root.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    const node = e.target.closest("[data-node]");
    if (!btn) {
      // A click anywhere on a box, not just its text, starts editing it.
      if (node && !e.target.closest("textarea, input, label")) node.querySelector("textarea").focus();
      return;
    }
    const action = btn.dataset.action;
    const hasWork = !isEmpty();

    if (action === "add") {
      ents.push(blank());
      render(true);
      focusNode(ents.length - 1);
    } else if (action === "cause") {
      const k = +node.dataset.node;
      ents.push(blank());
      const n = ents.length;
      ents[k].by = ents[k].by.trim() ? `${ents[k].by.trim()}, ${n}` : String(n);
      render(true);
      saveNow();
      focusNode(n - 1);
    } else if (action === "remove") {
      const k = +node.dataset.node;
      const ent = ents[k];
      ent.t.trim() || ent.by.trim()
        ? twice(btn, "Press again", () => removeAt(k))
        : removeAt(k);
    } else if (action === "copy") {
      saveNow();
      navigator.clipboard.writeText(location.href).then(
        () => flash(btn, "Copied"),
        () => flash(btn, "Couldn’t copy")
      );
    } else if (action === "example") {
      const go = () => write(clean(EXAMPLE));
      hasWork ? twice(btn, "Press again to replace your tree", go) : go();
    } else if (action === "clear" && hasWork) {
      twice(btn, "Press again to clear", () => write([]));
    }
  });

  window.addEventListener("hashchange", () => write(load()));

  let lastWidth = 0;
  new ResizeObserver(() => {
    if (scroller.clientWidth === lastWidth) return;
    lastWidth = scroller.clientWidth;
    relayout();
  }).observe(scroller);
  document.fonts?.ready.then(relayout);

  root.hidden = false;
  write(load());
}
