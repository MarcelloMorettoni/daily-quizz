// Draws a question's "figure" (see FIGURES.md) as theme-aware HTML/SVG.
// All text from the JSON is set with textContent; "svg" figures are parsed and stripped to a safe subset.
window.Figures = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function s(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = String(text);
    return e;
  }
  const item = (x) => (typeof x === "string" ? { label: x } : x || {});

  // ---------- flow ----------
  function flow(f) {
    const box = h("div", "f-flow");
    const nodes = (f.nodes || []).map(item);
    nodes.forEach((n, i) => {
      if (i > 0) {
        const a = h("div", "f-arrow");
        a.append(h("span", "", (f.edges || [])[i - 1] || ""), h("i", "f-line"));
        box.append(a);
      }
      const nd = h("div", "f-node" + (n.highlight ? " hl" : ""));
      nd.append(h("b", "", n.label));
      if (n.note) nd.append(h("small", "", n.note));
      box.append(nd);
    });
    // Lay out side by side when every label fits, otherwise vertically.
    const fit = () => {
      if (!box.clientWidth) return;
      box.classList.remove("col");
      const tight = box.clientWidth < 520 || box.scrollWidth > box.clientWidth + 1 ||
        [...box.querySelectorAll(".f-node b")].some((b) => b.scrollWidth > b.clientWidth + 1);
      box.classList.toggle("col", tight);
    };
    const flowRO = new ResizeObserver(fit);
    flowRO.observe(box);
    return box;
  }

  // ---------- stack ----------
  function stack(f) {
    const box = h("div", "f-stack");
    for (const l of (f.layers || []).map(item)) {
      const r = h("div", "f-layer" + (l.highlight ? " hl" : ""));
      r.append(h("b", "", l.label));
      if (l.note) r.append(h("span", "", l.note));
      box.append(r);
    }
    return box;
  }

  // ---------- compare ----------
  function compare(f) {
    const wrap = h("div", "f-scroll");
    const t = h("table", "f-table");
    const hl = Number.isInteger(f.highlight) ? f.highlight : -1;
    const head = t.createTHead().insertRow();
    (f.columns || []).forEach((c, i) => {
      const th = h("th", i === hl ? "hl" : "", c);
      head.append(th);
    });
    const body = t.createTBody();
    for (const row of f.rows || []) {
      const tr = body.insertRow();
      row.forEach((c, i) => {
        const cell = h(i === 0 ? "th" : "td", i === hl ? "hl" : "", c);
        if (i === 0) cell.scope = "row";
        tr.append(cell);
      });
    }
    wrap.append(t);
    return wrap;
  }

  // ---------- bars ----------
  function bars(f) {
    const box = h("div", "f-bars");
    const items = f.items || [];
    const max = Math.max(...items.map((i) => Math.abs(Number(i.value) || 0)), 1e-9);
    const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString() : Number(v).toLocaleString(undefined, { maximumFractionDigits: 3 }));
    for (const it of items) {
      const r = h("div", "f-bar" + (it.highlight ? " hl" : ""));
      r.append(h("span", "f-bl", it.label));
      const track = h("span", "f-track");
      const fill = h("span", "f-fill");
      fill.style.width = (Math.abs(Number(it.value) || 0) / max) * 100 + "%";
      track.append(fill);
      r.append(track, h("span", "f-bv", fmt(it.value) + (f.unit ? " " + f.unit : "")));
      box.append(r);
    }
    return box;
  }

  // ---------- formula ----------
  function formula(f) {
    const box = h("div", "f-formula");
    const lines = f.lines || [];
    lines.forEach((l, i) => box.append(h("div", i === lines.length - 1 && lines.length > 1 ? "res" : "", l)));
    return box;
  }

  // ---------- code ----------
  function code(f) {
    const pre = h("pre", "f-code");
    if (f.language) pre.dataset.lang = f.language;
    const hl = new Set(f.highlightLines || []);
    String(f.text || "").split("\n").forEach((line, i) => {
      pre.append(h("span", hl.has(i + 1) ? "ln hl" : "ln", line || " "));
    });
    return pre;
  }

  // ---------- plot ----------
  function nice(lo, hi, count) {
    if (hi === lo) { hi = lo + 1; }
    const raw = (hi - lo) / count;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw) || raw;
    const a = Math.floor(lo / step) * step;
    const b = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let v = a; v <= b + step / 2; v += step) ticks.push(+v.toPrecision(12));
    return { a, b, ticks };
  }
  function tickLabel(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return +(v / 1e6).toPrecision(3) + "M";
    if (a >= 1e4) return +(v / 1e3).toPrecision(3) + "k";
    return String(+v.toPrecision(4));
  }
  function plot(f) {
    const box = h("div", "f-plot");
    const svg = s("svg", { role: "img", "aria-label": f.caption || "plot" });
    box.append(svg);
    const series = (f.series || []).filter((x) => Array.isArray(x.points) && x.points.length);
    const markers = f.markers || [];
    const xs = series.flatMap((x) => x.points.map((p) => p[0])).concat(markers.map((m) => m.x));
    const ys = series.flatMap((x) => x.points.map((p) => p[1])).concat(markers.map((m) => m.y));
    if (!xs.length) return box;

    const legend = series.length > 1 ? h("div", "f-legend") : null;
    if (legend) {
      series.forEach((sr, i) => {
        const k = h("span", "k" + i + (sr.highlight ? " hl" : ""));
        k.append(h("i"), document.createTextNode(sr.label || "series " + (i + 1)));
        legend.append(k);
      });
      box.prepend(legend);
    }

    const draw = () => {
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H) return;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.textContent = "";
      const narrow = W < 420;
      const m = { l: narrow ? 42 : 52, r: 14, t: 12, b: f.xLabel ? 44 : 28 };
      const X = nice(Math.min(...xs), Math.max(...xs), narrow ? 4 : 6);
      // Start the y axis at zero unless the data sits far above it (then zoom in to show the change).
      let ylo = Math.min(...ys);
      const yhi = Math.max(...ys);
      if (ylo >= 0 && ylo < yhi * 0.5) ylo = 0;
      const Y = nice(ylo, yhi, 4);
      const px = (v) => m.l + ((v - X.a) / (X.b - X.a)) * (W - m.l - m.r);
      const py = (v) => H - m.b - ((v - Y.a) / (Y.b - Y.a)) * (H - m.t - m.b);

      const g = s("g", { class: "axis" });
      for (const t of Y.ticks) {
        g.append(s("line", { x1: m.l, x2: W - m.r, y1: py(t), y2: py(t), class: "grid" }));
        g.append(s("text", { x: m.l - 6, y: py(t) + 4, "text-anchor": "end" }, tickLabel(t)));
      }
      X.ticks.forEach((t) => {
        g.append(s("text", { x: px(t), y: H - m.b + 16, "text-anchor": "middle" }, tickLabel(t)));
      });
      g.append(s("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "base" }));
      if (f.xLabel) g.append(s("text", { x: m.l + (W - m.l - m.r) / 2, y: H - 6, "text-anchor": "middle", class: "lab" }, f.xLabel));
      svg.append(g);

      series.forEach((sr, i) => {
        const d = sr.points.map((p, j) => (j ? "L" : "M") + px(p[0]).toFixed(1) + " " + py(p[1]).toFixed(1)).join("");
        svg.append(s("path", { d, class: "line k" + i + (sr.highlight || series.length === 1 ? " hl" : "") }));
      });
      for (const mk of markers) {
        const x = px(mk.x), y = py(mk.y);
        svg.append(s("circle", { cx: x, cy: y, r: 4.5, class: "mk" }));
        if (mk.label) {
          const right = x < W * 0.6;
          svg.append(s("text", { x: x + (right ? 9 : -9), y: y - 8, "text-anchor": right ? "start" : "end", class: "mkl" }, mk.label));
        }
      }
    };
    if (f.yLabel) box.prepend(h("div", "f-ylab", f.yLabel));
    const ro = new ResizeObserver(draw);
    ro.observe(svg);
    return box;
  }

  // ---------- svg (sanitised) ----------
  const OK_TAGS = new Set(["svg", "g", "path", "line", "polyline", "polygon", "rect", "circle", "ellipse", "text", "tspan", "defs", "marker", "title", "use"]);
  function clean(node) {
    for (const child of [...node.children]) {
      if (!OK_TAGS.has(child.localName)) { child.remove(); continue; }
      for (const a of [...child.attributes]) {
        const n = a.name.toLowerCase();
        const v = a.value.trim().toLowerCase();
        const external = (n === "href" || n === "xlink:href") && !v.startsWith("#");
        if (n.startsWith("on") || n === "style" || external || v.startsWith("javascript:") || /url\((?!\s*#)/.test(v)) child.removeAttribute(a.name);
      }
      clean(child);
    }
  }
  function rawSvg(f) {
    const box = h("div", "f-svg");
    const doc = new DOMParser().parseFromString(String(f.svg || ""), "image/svg+xml");
    const root = doc.documentElement;
    if (root.localName !== "svg" || doc.querySelector("parsererror")) {
      box.append(h("p", "f-bad", "This illustration could not be drawn."));
      return box;
    }
    const wrapper = document.createElementNS(NS, "svg");
    wrapper.append(root);
    clean(wrapper);
    for (const a of ["width", "height", "style", "onload"]) root.removeAttribute(a);
    root.setAttribute("role", "img");
    root.setAttribute("aria-label", f.caption || "diagram");
    box.append(document.importNode(root, true));
    return box;
  }

  const TYPES = { flow, stack, compare, bars, formula, code, plot, svg: rawSvg };

  function render(f) {
    if (!f || !TYPES[f.type]) return null;
    const fig = h("figure", "fig fig-" + f.type);
    try { fig.append(TYPES[f.type](f)); }
    catch { fig.append(h("p", "f-bad", "This illustration could not be drawn.")); }
    if (f.caption) fig.append(h("figcaption", "", f.caption));
    return fig;
  }

  return { render, types: Object.keys(TYPES) };
})();
