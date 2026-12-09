// Daily Quizz: pick topics, shuffle their questions together, answer as many as you like.
// Questions are fetched from the GitHub repo every launch and cached, so the app also works offline.
// No build step and no dependencies. Progress and settings stay in this device's localStorage.
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const RAW = "https://raw.githubusercontent.com/MarcelloMorettoni/daily-quizz/main/";
  // Served over http(s) (GitHub Pages, a local server): load from the same site. In the APK: from GitHub.
  const BASE = location.protocol.startsWith("http") ? "" : RAW;
  const KEY = "daily-quizz:v2";
  const CACHE = "daily-quizz:data";
  const LETTERS = "ABCDEF";
  const PRESETS = [10, 15, 20, 30, 45, 60, 90];
  const native = window.Android || null;

  // ---------- storage ----------
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  const store = read(KEY) || { log: [], settings: {} };
  if (!Array.isArray(store.log)) store.log = [];
  if (!store.log.length) { // carry over answers from the first version of the site
    const old = read("daily-quizz:v1");
    if (old && Array.isArray(old.log)) store.log = old.log.map((e) => ({ t: Date.parse(e.d) || Date.now(), slug: e.slug, id: e.id, correct: !!e.correct }));
  }
  const S = Object.assign({ topics: [], count: 20, timer: false, secs: 30, newFirst: true, missedOnly: false }, store.settings);
  store.settings = S;
  const save = () => { if (store.log.length > 20000) store.log = store.log.slice(-20000); write(KEY, store); };

  // latest result per question id
  function lastResults() {
    const m = new Map();
    for (const e of store.log) m.set(e.id, e.correct);
    return m;
  }

  // ---------- helpers ----------
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function ago(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " days ago";
  }
  function show(id) {
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
    window.scrollTo(0, 0);
  }

  // ---------- questions: cache, bundled copy, GitHub ----------
  let topics = [];
  let dataAt = 0;
  let dataFrom = "";

  function useData(list, at, from) {
    topics = list.filter((t) => t && t.slug && Array.isArray(t.questions) && t.questions.length);
    dataAt = at;
    dataFrom = from;
    if (!S.topics.some((s) => topics.find((t) => t.slug === s))) S.topics = topics.map((t) => t.slug);
    renderSetup();
  }

  async function fetchJSON(path) {
    const r = await fetch(BASE + path + (BASE ? "?t=" + Date.now() : ""), { cache: "no-store" });
    if (!r.ok) throw new Error(path + ": HTTP " + r.status);
    return r.json();
  }

  async function refresh() {
    setSync("Checking GitHub for questions…");
    try {
      const manifest = await fetchJSON("topics/index.json");
      const list = await Promise.all(manifest.topics.map(async (t) => {
        const d = await fetchJSON("topics/" + t.file);
        return { slug: t.slug, title: t.title || d.title, description: d.description || "", questions: d.questions };
      }));
      const at = Date.now();
      write(CACHE, { at, topics: list });
      useData(list, at, "github");
    } catch (err) {
      if (!topics.length) {
        $("err").hidden = false;
        $("err").textContent = "Could not load questions (" + err.message + "). Connect to the internet once so they can be saved for offline use.";
      }
      if (dataFrom !== "bundled") dataFrom = topics.length ? "offline" : "";
      renderSync();
    }
  }

  function setSync(text) { $("sync").textContent = text; }
  function renderSync() {
    const n = topics.reduce((a, t) => a + t.questions.length, 0);
    const what = `${n} questions in ${topics.length} topic${topics.length === 1 ? "" : "s"}`;
    const p = $("sync");
    p.textContent = "";
    if (dataFrom === "github") p.append(`${what}, updated from GitHub ${ago(dataAt)}. `);
    else if (dataFrom === "offline") p.append(`Offline. ${what} saved ${ago(dataAt)}. `);
    else if (dataFrom === "bundled") p.append(`Offline. ${what} from the copy built into the app. `);
    else p.append(`${what}. `);
    const b = el("button", "textbtn", "Refresh");
    b.type = "button";
    b.addEventListener("click", refresh);
    p.append(b);
  }

  // ---------- setup screen ----------
  function selected() { return topics.filter((t) => S.topics.includes(t.slug)); }

  function pool() {
    const last = lastResults();
    let items = selected().flatMap((t) => t.questions.map((q) => ({ t, q })));
    if (S.missedOnly) items = items.filter((x) => last.get(x.q.id) === false);
    return { items, last };
  }

  function renderSetup() {
    renderSync();
    const box = $("topics");
    box.textContent = "";
    const last = lastResults();
    for (const t of topics) {
      const b = el("button", "chip");
      b.type = "button";
      b.setAttribute("aria-pressed", String(S.topics.includes(t.slug)));
      const seen = t.questions.filter((q) => last.has(q.id)).length;
      b.append(el("b", "", t.title), el("span", "", `${seen}/${t.questions.length} seen`));
      b.addEventListener("click", () => {
        S.topics = S.topics.includes(t.slug) ? S.topics.filter((s) => s !== t.slug) : [...S.topics, t.slug];
        save();
        renderSetup();
      });
      box.append(b);
    }
    $("allTopics").textContent = S.topics.length === topics.length ? "Clear" : "Select all";

    for (const b of $("count").children) b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.count));
    $("timerOn").checked = S.timer;
    $("timerSet").classList.toggle("off", !S.timer);
    $("presets").classList.toggle("off", !S.timer);
    $("secs").value = S.secs;
    for (const b of $("presets").children) b.setAttribute("aria-pressed", String(Number(b.dataset.v) === S.secs));
    $("newFirst").checked = S.newFirst;
    $("missedOnly").checked = S.missedOnly;

    const missedN = selected().reduce((a, t) => a + t.questions.filter((q) => last.get(q.id) === false).length, 0);
    $("missedCount").textContent = `(${missedN})`;

    const n = pool().items.length;
    const take = S.count ? Math.min(S.count, n) : n;
    $("avail").textContent = !S.topics.length ? "Pick at least one topic."
      : !n ? (S.missedOnly ? "No missed questions in these topics. Nice." : "No questions in these topics yet.")
      : `${take} of ${n} questions, shuffled${S.timer ? `, ${S.secs} s each` : ""}.`;
    $("start").disabled = !n;
    renderStats(last);
  }

  function renderStats(last) {
    const box = $("stats");
    box.textContent = "";
    if (!store.log.length) { box.append(el("p", "mut", "No answers yet.")); return; }
    const t = el("table", "stable");
    const h = t.createTHead().insertRow();
    for (const c of ["Topic", "Seen", "Right", "Missed"]) h.append(el("th", "", c));
    const body = t.createTBody();
    for (const tp of topics) {
      const ids = tp.questions.map((q) => q.id).filter((id) => last.has(id));
      const right = ids.filter((id) => last.get(id)).length;
      const r = body.insertRow();
      r.append(el("td", "", tp.title), el("td", "num", `${ids.length}/${tp.questions.length}`),
        el("td", "num", ids.length ? Math.round((right / ids.length) * 100) + "%" : "–"), el("td", "num", String(ids.length - right)));
    }
    box.append(t);
    const total = store.log.length;
    const ok = store.log.filter((e) => e.correct).length;
    box.append(el("p", "mut", `${total} answers in total, ${Math.round((ok / total) * 100)}% right. Percentages use your latest answer to each question.`));
  }

  $("allTopics").addEventListener("click", () => {
    S.topics = S.topics.length === topics.length ? [] : topics.map((t) => t.slug);
    save(); renderSetup();
  });
  $("count").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    S.count = Number(b.dataset.v); save(); renderSetup();
  });
  $("timerOn").addEventListener("change", (e) => { S.timer = e.target.checked; save(); renderSetup(); });
  const setSecs = (v) => { S.secs = Math.max(5, Math.min(600, Math.round(Number(v) || 30))); save(); renderSetup(); };
  $("secs").addEventListener("change", (e) => setSecs(e.target.value));
  $("secDown").addEventListener("click", () => setSecs(S.secs - 5));
  $("secUp").addEventListener("click", () => setSecs(S.secs + 5));
  $("presets").append(...PRESETS.map((v) => { const b = el("button", "pill", v + " s"); b.type = "button"; b.dataset.v = v; return b; }));
  $("presets").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setSecs(b.dataset.v); });
  for (const b of [$("secDown"), $("secUp"), $("secs")]) b.addEventListener("focus", () => { if (!S.timer) { S.timer = true; save(); renderSetup(); } });
  $("newFirst").addEventListener("change", (e) => { S.newFirst = e.target.checked; save(); renderSetup(); });
  $("missedOnly").addEventListener("change", (e) => { S.missedOnly = e.target.checked; save(); renderSetup(); });
  $("reset").addEventListener("click", (e) => {
    const b = e.currentTarget;
    if (b.dataset.armed) { store.log = []; save(); delete b.dataset.armed; b.textContent = "Reset progress"; renderSetup(); return; }
    b.dataset.armed = "1"; b.textContent = "Tap again to erase all progress";
    setTimeout(() => { delete b.dataset.armed; b.textContent = "Reset progress"; }, 4000);
  });

  // ---------- session ----------
  let sess = null;   // { items, i, answers, started, retryOf }
  let cur = null;    // { item, perm, answered, review }
  let timer = null;  // { deadline, remaining, raf }

  function startSession(items) {
    if (!items.length) return;
    sess = { items, i: 0, answers: [], started: Date.now() };
    native?.keepAwake?.(true);
    show("quiz");
    renderQuestion();
  }

  function newSession() {
    const { items, last } = pool();
    let order;
    if (S.newFirst) {
      const fresh = shuffle(items.filter((x) => !last.has(x.q.id)));
      const wrong = shuffle(items.filter((x) => last.get(x.q.id) === false));
      const right = shuffle(items.filter((x) => last.get(x.q.id) === true));
      order = fresh.concat(wrong, right);
    } else order = shuffle(items.slice());
    startSession(S.count ? order.slice(0, S.count) : order);
  }

  function renderQuestion(review) {
    stopTimer();
    const item = review ? review.item : sess.items[sess.i];
    const q = item.q;
    const perm = review ? review.perm : shuffle(q.options.map((_, i) => i));
    cur = { item, perm, answered: false, review: !!review };

    $("prog").textContent = review ? "Review" : `${sess.i + 1} / ${sess.items.length}`;
    const right = sess ? sess.answers.filter((a) => a.correct).length : 0;
    $("score").textContent = review ? "" : `${right} right`;
    $("qTopic").textContent = item.t.title;
    $("qDiff").textContent = q.difficulty || "";
    $("qDiff").hidden = !q.difficulty;
    $("qText").textContent = q.question;
    $("result").hidden = true;
    $("dock").hidden = true;
    document.body.classList.remove("docked");

    const list = $("opts");
    list.textContent = "";
    perm.forEach((orig, j) => {
      const li = el("li");
      const b = el("button", "opt");
      b.type = "button";
      b.dataset.j = j;
      b.append(el("span", "k", LETTERS[j]), el("span", "", q.options[orig]));
      b.addEventListener("click", () => answer(j));
      li.append(b);
      list.append(li);
    });
    window.scrollTo(0, 0);

    if (review) reveal(review.choice, review.timedOut);
    else if (S.timer) startTimer(S.secs);
    else { $("tbar").hidden = true; $("tleft").hidden = true; }
  }

  function answer(j, timedOut = false) {
    if (!cur || cur.answered || cur.review) return;
    stopTimer();
    cur.answered = true;
    const q = cur.item.q;
    const correct = !timedOut && cur.perm[j] === q.answer;
    store.log.push({ t: Date.now(), slug: cur.item.t.slug, id: q.id, correct });
    save();
    sess.answers.push({ item: cur.item, perm: cur.perm, choice: timedOut ? null : j, correct, timedOut });
    $("score").textContent = `${sess.answers.filter((a) => a.correct).length} right`;
    reveal(timedOut ? null : j, timedOut);
    native?.vibrate?.(correct ? 0 : 60);
  }

  function reveal(j, timedOut) {
    const q = cur.item.q;
    const ans = cur.perm.indexOf(q.answer);
    for (const b of $("opts").querySelectorAll(".opt")) {
      const k = Number(b.dataset.j);
      b.disabled = true;
      b.classList.add(k === ans ? "right" : k === j ? "wrong" : "dim");
    }
    const ok = j === ans && !timedOut;
    $("verdict").textContent = ok ? "Right." : timedOut ? `Time's up. The answer is ${LETTERS[ans]}.` : `Not quite. The answer is ${LETTERS[ans]}.`;
    $("verdict").className = "verdict " + (ok ? "good" : "bad");
    $("expl").textContent = q.explanation;
    $("tags").textContent = q.tags?.length ? "Tags: " + q.tags.join(", ") : "";

    const figBox = $("figBox");
    figBox.textContent = "";
    const fig = window.Figures?.render(q.figure);
    if (fig) figBox.append(fig);
    const notes = $("notes");
    notes.textContent = "";
    const hasNotes = Array.isArray(q.optionNotes) && q.optionNotes.length === q.options.length;
    if (hasNotes) {
      cur.perm.forEach((orig, k) => {
        const li = el("li", k === ans ? "is-right" : k === j ? "is-yours" : "");
        li.append(el("b", "", LETTERS[k] + (k === ans ? " (answer)" : k === j ? " (your pick)" : "")), el("span", "", q.optionNotes[orig]));
        notes.append(li);
      });
    }
    $("notesH").hidden = !hasNotes;
    $("more").hidden = !fig && !hasNotes;
    $("more").open = !ok;
    $("result").hidden = false;

    $("next").textContent = cur.review ? "Back to results" : sess.i + 1 >= sess.items.length ? "See results" : "Next question";
    $("dock").hidden = false;
    document.body.classList.add("docked");
  }

  function next() {
    if (!cur) return;
    if (cur.review) { show("done"); return; }
    if (!cur.answered) return;
    sess.i++;
    if (sess.i >= sess.items.length) finish();
    else renderQuestion();
  }

  function finish() {
    stopTimer();
    native?.keepAwake?.(false);
    cur = null;
    if (!sess || !sess.answers.length) { sess = null; show("setup"); renderSetup(); return; }
    const a = sess.answers;
    const right = a.filter((x) => x.correct).length;
    const mins = Math.max(1, Math.round((Date.now() - sess.started) / 60000));
    $("doneTitle").textContent = right === a.length ? "Perfect session" : "Session done";
    $("doneScore").textContent = `${right} of ${a.length} right (${Math.round((right / a.length) * 100)}%) in ${mins} min`;

    const by = new Map();
    for (const x of a) {
      const r = by.get(x.item.t.title) || { n: 0, ok: 0 };
      r.n++; if (x.correct) r.ok++;
      by.set(x.item.t.title, r);
    }
    const bt = $("byTopic");
    bt.textContent = "";
    if (by.size > 1) for (const [title, r] of by) {
      const row = el("div", "bt");
      const bar = el("span", "bt-bar");
      const fill = el("i");
      fill.style.width = (r.ok / r.n) * 100 + "%";
      bar.append(fill);
      row.append(el("span", "bt-l", title), bar, el("span", "bt-v", `${r.ok}/${r.n}`));
      bt.append(row);
    }

    const missed = a.filter((x) => !x.correct);
    $("doneMissedBox").hidden = !missed.length;
    $("retry").hidden = !missed.length;
    const ul = $("doneMissed");
    ul.textContent = "";
    for (const x of missed) {
      const li = el("li");
      const b = el("button", "linkish", x.item.q.question);
      b.type = "button";
      b.addEventListener("click", () => { show("quiz"); renderQuestion(x); });
      li.append(b, el("small", "mut", " " + x.item.t.title + (x.timedOut ? ", time ran out" : "")));
      ul.append(li);
    }
    show("done");
  }

  $("next").addEventListener("click", next);
  $("quit").addEventListener("click", () => (cur && cur.review ? show("done") : finish()));
  $("start").addEventListener("click", newSession);
  $("again").addEventListener("click", newSession);
  $("retry").addEventListener("click", () => startSession(shuffle(sess.answers.filter((x) => !x.correct).map((x) => x.item))));
  $("home").addEventListener("click", () => { sess = null; show("setup"); renderSetup(); });

  // ---------- timer (pauses while the app is in the background) ----------
  function startTimer(secs) {
    $("tbar").hidden = false;
    $("tleft").hidden = false;
    timer = { total: secs * 1000, remaining: secs * 1000, deadline: performance.now() + secs * 1000, raf: 0 };
    tick();
  }
  function tick() {
    if (!timer) return;
    const left = Math.max(0, timer.deadline - performance.now());
    timer.remaining = left;
    $("tfill").style.width = (left / timer.total) * 100 + "%";
    $("tbar").classList.toggle("low", left < Math.min(5000, timer.total * 0.25));
    $("tleft").textContent = Math.ceil(left / 1000) + " s";
    if (left <= 0) { timer = null; answer(null, true); return; }
    timer.raf = requestAnimationFrame(tick);
  }
  function stopTimer() {
    if (timer) cancelAnimationFrame(timer.raf);
    timer = null;
  }
  document.addEventListener("visibilitychange", () => {
    if (!timer) return;
    if (document.hidden) { cancelAnimationFrame(timer.raf); timer.paused = true; }
    else if (timer.paused) { timer.paused = false; timer.deadline = performance.now() + timer.remaining; tick(); }
  });

  // ---------- keys and the Android back button ----------
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches("input")) return;
    if ($("quiz").hidden || !cur) return;
    const k = e.key.toUpperCase();
    let j = "1234".indexOf(k);
    if (j < 0) j = "ABCD".indexOf(k);
    if (j >= 0 && j < cur.perm.length && !cur.answered) answer(j);
    else if ((k === "ENTER" || k === "N") && !$("dock").hidden) { e.preventDefault(); next(); }
    else if (k === "E" && !$("result").hidden && !$("more").hidden) $("more").open = !$("more").open;
    else if (k === "ESCAPE") $("quit").click();
  });

  // Called by the Android app on the back button. Returns true when the app handled it.
  window.appBack = () => {
    if (!$("quiz").hidden) { $("quit").click(); return true; }
    if (!$("done").hidden) { $("home").click(); return true; }
    return false;
  };

  // ---------- boot: saved copy first, then fresh questions from GitHub ----------
  const cached = read(CACHE);
  if (cached && Array.isArray(cached.topics)) useData(cached.topics, cached.at, "offline");
  else if (Array.isArray(window.BUNDLED_TOPICS)) useData(window.BUNDLED_TOPICS, window.BUNDLED_AT || 0, "bundled");
  refresh();
})();
