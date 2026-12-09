// Daily Quizzes: pick a topic, get today's question, see the explanation.
// No build step and no dependencies. Progress is kept in this browser's localStorage only.
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const KEY = "daily-quizz:v1";
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  // ---------- dates ----------
  const now = new Date();
  const todayStr = ymd(now);
  const dayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);

  function ymd(d) {
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function addDays(str, n) {
    const [y, m, d] = str.split("-").map(Number);
    return ymd(new Date(y, m - 1, d + n));
  }

  // ---------- seeded order: every topic cycles through all its questions without repeats ----------
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function order(topic) {
    const r = rng(hash(topic.slug));
    const idx = topic.questions.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
  }
  const dailyIndex = (topic) => order(topic)[dayNum % topic.questions.length];

  // ---------- storage ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { log: [] }; } catch { return { log: [] }; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode: progress just isn't kept */ }
  }
  const store = load();
  if (!Array.isArray(store.log)) store.log = [];

  const dailyEntry = (slug, date = todayStr) => store.log.find((e) => e.daily && e.slug === slug && e.d === date);
  const seenIds = (slug) => new Set(store.log.filter((e) => e.slug === slug).map((e) => e.id));

  function streak() {
    const days = new Set(store.log.filter((e) => e.daily).map((e) => e.d));
    let d = days.has(todayStr) ? todayStr : addDays(todayStr, -1);
    let n = 0;
    while (days.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  // ---------- state ----------
  let topics = [];
  let current = null; // { topic, index, daily }

  function renderStats() {
    const total = store.log.length;
    const right = store.log.filter((e) => e.correct).length;
    const s = streak();
    $("stats").innerHTML = "";
    const add = (num, label) => {
      const span = document.createElement("span");
      const b = document.createElement("b");
      b.textContent = num;
      span.append(b, " " + label);
      $("stats").append(span);
    };
    add(s, s === 1 ? "day streak" : "days streak");
    add(total ? Math.round((right / total) * 100) + "%" : "0%", `right of ${total}`);
  }

  function renderTopics() {
    const box = $("topics");
    box.innerHTML = "";
    for (const t of topics) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "topic";
      b.setAttribute("role", "listitem");
      b.setAttribute("aria-pressed", String(current?.topic === t));
      const title = document.createElement("b");
      title.textContent = t.title;
      if (dailyEntry(t.slug)) {
        const done = document.createElement("span");
        done.className = "done";
        done.textContent = dailyEntry(t.slug).correct ? "Done ✓" : "Done";
        title.append(done);
      }
      const sub = document.createElement("span");
      sub.textContent = `${t.questions.length} questions`;
      b.append(title, sub);
      b.addEventListener("click", () => showDaily(t));
      box.append(b);
    }
  }

  function showDaily(topic) {
    current = { topic, index: dailyIndex(topic), daily: true };
    const url = new URL(location.href);
    url.searchParams.set("topic", topic.slug);
    history.replaceState(null, "", url);
    render();
  }

  function showAnother() {
    if (!current) return;
    const { topic } = current;
    const seen = seenIds(topic.slug);
    const shownId = topic.questions[current.index].id;
    let pool = topic.questions.map((q, i) => i).filter((i) => !seen.has(topic.questions[i].id) && topic.questions[i].id !== shownId);
    if (!pool.length) pool = topic.questions.map((q, i) => i).filter((i) => topic.questions[i].id !== shownId);
    if (!pool.length) return;
    current = { topic, index: pool[Math.floor(Math.random() * pool.length)], daily: false };
    render();
  }

  // A question counts as missed when your latest answer to it was wrong.
  function missed(topic) {
    const last = new Map();
    for (const e of store.log) if (e.slug === topic.slug) last.set(e.id, e);
    return [...last.values()].filter((e) => !e.correct).reverse();
  }

  function renderMissed() {
    if (!current) return;
    const list = missed(current.topic);
    const btn = $("missedBtn");
    btn.hidden = !list.length;
    btn.textContent = `Missed questions (${list.length})`;
    if (!list.length) { $("missed").hidden = true; btn.setAttribute("aria-expanded", "false"); }
    const ul = $("missedList");
    ul.innerHTML = "";
    for (const e of list) {
      const i = current.topic.questions.findIndex((q) => q.id === e.id);
      if (i < 0) continue;
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "linkish";
      b.textContent = current.topic.questions[i].question;
      const when = document.createElement("small");
      when.textContent = " " + e.d;
      b.addEventListener("click", () => {
        current = { topic: current.topic, index: i, daily: false, review: e.choice };
        render();
        $("quiz").scrollIntoView({ block: "start" });
      });
      li.append(b, when);
      ul.append(li);
    }
  }

  function render() {
    renderTopics();
    const { topic, index, daily } = current;
    const q = topic.questions[index];
    $("quiz").hidden = false;
    $("qTopic").textContent = topic.title;
    $("qLabel").textContent = daily ? "Today's question" : current.review !== undefined ? "Review" : "Practice";
    $("qDiff").textContent = q.difficulty || "";
    $("qDiff").hidden = !q.difficulty;
    $("qText").textContent = q.question;
    $("today").hidden = daily;
    $("result").hidden = true;

    const list = $("opts");
    list.innerHTML = "";
    q.options.forEach((text, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.dataset.i = i;
      const k = document.createElement("span");
      k.className = "k";
      k.textContent = LETTERS[i];
      const t = document.createElement("span");
      t.textContent = text;
      b.append(k, t);
      b.addEventListener("click", () => answer(i));
      li.append(b);
      list.append(li);
    });

    // Today's question already answered: show the result again instead of asking twice.
    const prev = daily ? dailyEntry(topic.slug) : null;
    if (prev && prev.id === q.id) reveal(prev.choice);
    else if (current.review !== undefined) reveal(current.review);
    renderMissed();
  }

  function answer(choice) {
    if (!current || !$("result").hidden) return;
    const { topic, index, daily } = current;
    const q = topic.questions[index];
    if (!(daily && dailyEntry(topic.slug))) {
      store.log.push({ d: todayStr, slug: topic.slug, id: q.id, choice, correct: choice === q.answer, daily });
      save();
    }
    reveal(choice);
    renderTopics();
    renderStats();
    renderMissed();
  }

  function reveal(choice) {
    const q = current.topic.questions[current.index];
    for (const b of $("opts").querySelectorAll(".opt")) {
      const i = Number(b.dataset.i);
      b.disabled = true;
      if (i === q.answer) b.classList.add("right");
      else if (i === choice) b.classList.add("wrong");
      else b.classList.add("dim");
    }
    const ok = choice === q.answer;
    $("verdict").textContent = ok ? "Right." : `Not quite. The answer is ${LETTERS[q.answer]}.`;
    $("expl").textContent = q.explanation;
    $("tags").textContent = q.tags?.length ? "Tags: " + q.tags.join(", ") : "";

    // Full explanation: illustration plus a note on every option. Opens by itself when you miss.
    const figBox = $("figBox");
    figBox.innerHTML = "";
    const fig = window.Figures?.render(q.figure);
    if (fig) figBox.append(fig);
    const notes = $("notes");
    notes.innerHTML = "";
    const hasNotes = Array.isArray(q.optionNotes) && q.optionNotes.length;
    if (hasNotes) {
      q.optionNotes.forEach((n, i) => {
        const li = document.createElement("li");
        li.className = i === q.answer ? "is-right" : i === choice ? "is-yours" : "";
        const k = document.createElement("b");
        k.textContent = LETTERS[i] + (i === q.answer ? " (answer)" : i === choice ? " (your pick)" : "");
        const t = document.createElement("span");
        t.textContent = n;
        li.append(k, t);
        notes.append(li);
      });
    }
    $("notesH").hidden = !hasNotes;
    $("more").hidden = !fig && !hasNotes;
    $("more").open = !ok;
    $("result").hidden = false;
  }

  // ---------- events ----------
  $("another").addEventListener("click", showAnother);
  $("today").addEventListener("click", () => current && showDaily(current.topic));
  $("missedBtn").addEventListener("click", () => {
    const open = $("missed").hidden;
    $("missed").hidden = !open;
    $("missedBtn").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", (e) => {
    if (!current || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toUpperCase();
    let i = "1234".indexOf(k);
    if (i < 0) i = "ABCD".indexOf(k);
    if (i >= 0 && i < current.topic.questions[current.index].options.length) answer(i);
    else if (k === "N") showAnother();
    else if (k === "E" && !$("result").hidden && !$("more").hidden) $("more").open = !$("more").open;
  });

  // ---------- boot ----------
  $("date").textContent = now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  async function boot() {
    try {
      const manifest = await (await fetch("topics/index.json", { cache: "no-cache" })).json();
      topics = await Promise.all(
        manifest.topics.map(async (t) => {
          const data = await (await fetch(`topics/${t.file}`, { cache: "no-cache" })).json();
          return { ...t, ...data, title: t.title || data.title };
        })
      );
      topics = topics.filter((t) => t.questions?.length);
      renderStats();
      renderTopics();
      const wanted = new URL(location.href).searchParams.get("topic");
      const t = topics.find((x) => x.slug === wanted);
      if (t) showDaily(t);
    } catch (err) {
      $("err").hidden = false;
      $("err").textContent = location.protocol === "file:"
        ? "Open this page through a web server (for example: python3 -m http.server), not as a file."
        : "Could not load the questions: " + err.message;
    }
  }
  boot();
})();
