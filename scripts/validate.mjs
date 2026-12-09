#!/usr/bin/env node
// Checks topics/index.json and every topic file it lists. Exits 1 on any error.
// Usage: node scripts/validate.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "topics");
const errors = [];
const warnings = [];
const DIFFS = new Set(["easy", "medium", "hard"]);

// Figure rules mirror FIGURES.md and figures.js.
const label = (x) => (typeof x === "string" ? x : x && x.label);
function checkFigure(f) {
  const e = [];
  const str = (v) => typeof v === "string" && v.trim().length > 0;
  if (!f || typeof f !== "object") return ["must be an object"];
  if (!str(f.caption)) e.push("needs a caption");
  switch (f.type) {
    case "flow":
      if (!Array.isArray(f.nodes) || f.nodes.length < 2 || f.nodes.length > 6) e.push("flow needs 2-6 nodes");
      else if (f.nodes.some((n) => !str(label(n)))) e.push("flow node without a label");
      else if (!Array.isArray(f.edges) || f.edges.length !== f.nodes.length - 1) e.push("flow needs nodes.length - 1 edges");
      break;
    case "stack":
      if (!Array.isArray(f.layers) || f.layers.length < 2 || f.layers.some((l) => !str(label(l)))) e.push("stack needs 2+ labelled layers");
      break;
    case "compare":
      if (!Array.isArray(f.columns) || f.columns.length < 2) e.push("compare needs 2+ columns");
      else if (!Array.isArray(f.rows) || !f.rows.length || f.rows.some((r) => !Array.isArray(r) || r.length !== f.columns.length)) e.push("every compare row needs columns.length cells");
      break;
    case "bars":
      if (!Array.isArray(f.items) || f.items.length < 2 || f.items.some((i) => !str(i.label) || typeof i.value !== "number" || i.value < 0)) e.push("bars need 2+ items with label and non-negative value");
      break;
    case "plot":
      if (!Array.isArray(f.series) || !f.series.length || f.series.length > 3) e.push("plot needs 1-3 series");
      else for (const s of f.series) {
        if (!Array.isArray(s.points) || s.points.length < 2 || s.points.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) { e.push("plot points must be [x, y] number pairs"); break; }
        if (s.points.some((p, i) => i && p[0] < s.points[i - 1][0])) e.push("plot x values must increase");
      }
      if (f.markers && (!Array.isArray(f.markers) || f.markers.some((m) => !Number.isFinite(m.x) || !Number.isFinite(m.y)))) e.push("plot markers need numeric x and y");
      break;
    case "formula":
      if (!Array.isArray(f.lines) || f.lines.length < 1 || f.lines.some((l) => !str(l))) e.push("formula needs lines");
      break;
    case "code":
      if (!str(f.text)) e.push("code needs text");
      else if (f.text.split("\n").length > 24) e.push("code is too long (24 lines max)");
      break;
    case "svg":
      if (!str(f.svg) || !/^\s*<svg[\s>]/.test(f.svg) || !/<\/svg>\s*$/.test(f.svg)) e.push("svg must be one <svg>...</svg> element");
      else {
        if (!/viewBox=/.test(f.svg)) e.push("svg needs a viewBox");
        if (/<(script|style|foreignObject|image|iframe)\b/i.test(f.svg) || /\son\w+=/i.test(f.svg)) e.push("svg contains a forbidden element or attribute");
      }
      break;
    default:
      e.push(`unknown type "${f.type}"`);
  }
  return e;
}

function read(file) {
  try { return JSON.parse(readFileSync(join(dir, file), "utf8")); }
  catch (e) { errors.push(`${file}: ${e.message}`); return null; }
}

const manifest = read("index.json");
if (!manifest || !Array.isArray(manifest.topics)) {
  errors.push("index.json: needs a \"topics\" array");
} else {
  const listed = new Set();
  const slugs = new Set();
  for (const t of manifest.topics) {
    const where = `index.json (${t.slug ?? "?"})`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug ?? "")) errors.push(`${where}: slug must be lowercase kebab-case`);
    if (slugs.has(t.slug)) errors.push(`${where}: duplicate slug`);
    slugs.add(t.slug);
    if (!t.title) errors.push(`${where}: missing title`);
    if (!t.file) { errors.push(`${where}: missing file`); continue; }
    listed.add(t.file);

    const data = read(t.file);
    if (!data) continue;
    if (data.slug !== t.slug) errors.push(`${t.file}: slug "${data.slug}" does not match index.json "${t.slug}"`);
    if (!Array.isArray(data.questions) || !data.questions.length) { errors.push(`${t.file}: needs a non-empty "questions" array`); continue; }

    const ids = new Set();
    const texts = new Set();
    const answerSpread = [0, 0, 0, 0, 0, 0];
    let missingFig = 0;
    data.questions.forEach((q, n) => {
      const at = `${t.file} #${n + 1} (${q.id ?? "no id"})`;
      if (typeof q.id !== "string" || !q.id.startsWith(t.slug + "-")) errors.push(`${at}: id must start with "${t.slug}-"`);
      if (ids.has(q.id)) errors.push(`${at}: duplicate id`);
      ids.add(q.id);
      if (typeof q.question !== "string" || q.question.trim().length < 10) errors.push(`${at}: question text missing or too short`);
      const key = (q.question || "").trim().toLowerCase();
      if (texts.has(key)) errors.push(`${at}: same question text appears twice`);
      texts.add(key);
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) errors.push(`${at}: needs 2 to 6 options`);
      else {
        if (q.options.some((o) => typeof o !== "string" || !o.trim())) errors.push(`${at}: empty option`);
        if (new Set(q.options.map((o) => String(o).trim().toLowerCase())).size !== q.options.length) errors.push(`${at}: duplicate options`);
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) errors.push(`${at}: answer must be a 0-based index into options`);
        else answerSpread[q.answer]++;
      }
      if (typeof q.explanation !== "string" || q.explanation.trim().length < 20) errors.push(`${at}: explanation missing or too short`);
      if (q.optionNotes !== undefined && (!Array.isArray(q.optionNotes) || q.optionNotes.length !== (q.options || []).length || q.optionNotes.some((x) => typeof x !== "string" || !x.trim())))
        errors.push(`${at}: optionNotes must have one non-empty note per option`);
      if (q.figure !== undefined) for (const e of checkFigure(q.figure)) errors.push(`${at}: figure ${e}`);
      else missingFig++;
      if (q.difficulty !== undefined && !DIFFS.has(q.difficulty)) errors.push(`${at}: difficulty must be easy, medium or hard`);
      if (q.tags !== undefined && (!Array.isArray(q.tags) || q.tags.some((x) => typeof x !== "string"))) errors.push(`${at}: tags must be an array of strings`);
    });

    const n = data.questions.length;
    const spread = answerSpread.slice(0, 4);
    if (n >= 20 && Math.max(...spread) > n * 0.4) warnings.push(`${t.file}: correct answers lean on one position (${spread.join("/")} for A/B/C/D)`);
    if (missingFig) warnings.push(`${t.file}: ${missingFig} question(s) have no figure`);
    console.log(`${t.slug}: ${n} questions, answers A/B/C/D = ${spread.join("/")}`);
  }

  for (const f of readdirSync(dir)) {
    if (f.endsWith(".json") && f !== "index.json" && !listed.has(f)) warnings.push(`${f} is not listed in index.json, so the site won't show it`);
  }
}

for (const w of warnings) console.warn("warning: " + w);
if (errors.length) {
  for (const e of errors) console.error("error: " + e);
  console.error(`\n${errors.length} error(s)`);
  process.exit(1);
}
console.log("All topic files are valid.");
