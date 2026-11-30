// Fluent - speaking & listening coach. ASCII only.
(function () {
  "use strict";
  var C = window.COURSE;
  C.lex = C.lex || []; C.fa = C.fa || {}; C.extra = C.extra || {}; C.sstories = C.sstories || []; C.structs = C.structs || []; C.pairs = C.pairs || {};
  var KEY = "fluent.v1";
  var DAYS = 112;
  var INT = [0, 1, 3, 7, 14, 30, 60, 120];
  var main = document.getElementById("main");
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ---------- dates ----------
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseISO(s) { var p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
  function today() { return iso(new Date()); }
  function niceDate(s) { return parseISO(s).toLocaleDateString("en-GB", {weekday: "short", day: "numeric", month: "short"}); }

  // ---------- state ----------
  // Start the whole course again: day 1 = start, no learnt words, no logs, no practice-lab history. Settings, own words, pictures and recordings stay.
  function wipe(s, start) { s.start = start; s.srs = {}; s.log = {}; s.done = {}; delete s.lab; }
  var S = (function () {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    s = s || {};
    var def = {start: today(), srs: {}, own: [], log: {}, done: {}, img: {}, imgUrl: {}, voice: "", accent: "uk",
      goal: 180, target: 200, fa: true, auto: true};
    Object.keys(def).forEach(function (k) { if (s[k] === undefined) s[k] = def[k]; });
    if (!s.v || s.v < 3) { if (s.target < 200) s.target = 200; if (s.goal < 180) s.goal = 180; s.v = 3; }
    if (!s.r1) { wipe(s, "2026-11-30"); s.r1 = 1; }   // one-time fresh start asked for on 30 Nov 2026
    return s;
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Storage is full - export a backup"); } }
  save();

  function courseToday() { return Math.max(0, Math.min(DAYS - 1, diffDays(S.start, today()))); }
  var VIEW = courseToday();
  function dayInfo(i) {
    var week = Math.floor(i / 7) + 1;
    return {i: i, week: week, dow: (i % 7) + 1, W: C.weeks[week - 1]};
  }

  // ---------- words & study queue ----------
  function key(p) { return String(p).toLowerCase().trim(); }
  var WORDS = {}, QUEUE = [];
  function catOf(i) {
    var c = (C.extraCats || []).filter(function (x) { return i >= x[0] && i < x[1]; })[0];
    return c ? c[2] : "Phrase";
  }
  function put(w) {
    var k = key(w.p);
    if (WORDS[k]) return false;
    w.fa = w.fa || C.fa[k] || "";
    WORDS[k] = w;
    return true;
  }
  function srcName(s) {
    return String(s || "").split(",").map(function (x) {
      return x === "O" ? "Oxford 5000" : x === "T" ? "TOEFL" : x.charAt(0) === "E" ? "4000 Essential " + x.slice(1) : x;
    }).join(" / ");
  }
  (function buildQueue() {
    var oxi = 0;
    for (var i = 0; i < DAYS; i++) {
      var di = dayInfo(i), day = [];
      var ch = C.words[di.week];
      if (ch && di.dow <= 6) ch.slice((di.dow - 1) * 6, di.dow * 6).forEach(function (s) {
        var p = s.split("|");
        day.push({p: p[0], d: p[1] || "", e: p[2] || "", q: p[3] || p[0], wk: di.week, plan: i, type: "chunk", cat: "Everyday chunk"});
      });
      (C.extra[di.week] || []).forEach(function (s, j) {
        if (j % 7 !== di.dow - 1) return;
        var p = s.split("|");
        day.push({p: p[0], d: p[1] || "", e: p[2] || "", q: p[0], wk: di.week, plan: i, type: "extra", cat: catOf(j)});
      });
      while (day.length < S.target && oxi < C.lex.length) {
        var o = C.lex[oxi++], d0 = (o.d && o.d[0]) || [];
        day.push({p: o.w, d: d0[1] || "", e: d0[2] || "", q: o.w, defs: o.d || [], pos: o.p, lv: o.l, ipa: o.i, au: o.a,
          fa: o.f, uk: o.uk, h: o.h, wk: di.week, plan: i, type: "ox", cat: srcName(o.s)});
      }
      day.forEach(function (w) { if (put(w)) QUEUE.push(key(w.p)); });
    }
  })();
  function syncOwn() { S.own.forEach(function (o) { o.own = true; o.type = "own"; o.cat = "My word"; WORDS[key(o.p)] = o; }); }
  syncOwn();

  var STOP = "a an the be to of on in up out for with is it i i'm i'll i've do does you your this that have has get got some someone something my at by and or can't don't what how's it's been (someone) (finance) ...".split(" ");
  function headword(p) {
    var ws = String(p).toLowerCase().replace(/[^a-z' -]/g, " ").split(" ").filter(function (w) { return w && STOP.indexOf(w) < 0; });
    ws.sort(function (a, b) { return b.length - a.length; });
    return ws[0] || String(p).toLowerCase();
  }
  function stem(p) { var h = headword(p); return h.slice(0, Math.max(4, h.length - 2)); }

  // ---------- SRS ----------
  // b: 0-1 learning, 2-4 getting there, 5+ known. Triage: new -> b0, rarely used -> b1, known -> b6.
  function triage(k, kind) {
    var b = kind === "known" ? 6 : kind === "rare" ? 1 : 0;
    S.srs[k] = {b: b, due: addDays(today(), kind === "known" ? INT[6] : 1), n: 0, added: today(), t: kind};
    save();
  }
  function addCard(k) {
    if (!S.srs[k]) { S.srs[k] = {b: 0, due: addDays(today(), 1), n: 0, added: today(), t: "new"}; save(); }
  }
  function grade(k, g) {
    var c = S.srs[k] || (S.srs[k] = {b: 0, n: 0, added: today(), t: "new"});
    c.n++;
    // g: 0 again, 1 hard, 2 good, 3 easy
    if (g === 0) { c.b = 0; c.due = today(); }
    else {
      c.b = g === 1 ? Math.max(1, c.b) : Math.min(INT.length - 1, c.b + g - 1);
      c.due = addDays(today(), g === 1 ? Math.max(1, Math.floor(INT[c.b] / 2)) : INT[c.b]);
    }
    c.last = today();
    save();
  }
  function dueKeys() {
    var t = today();
    return Object.keys(S.srs).filter(function (k) { return WORDS[k] && S.srs[k].due <= t; })
      .sort(function (a, b) { return S.srs[a].b - S.srs[b].b || (S.srs[a].due < S.srs[b].due ? -1 : 1); });
  }
  function status(k) {
    var c = S.srs[k];
    if (!c) return "not seen";
    return c.b >= 5 ? "known" : c.b >= 2 ? "getting there" : "learning";
  }
  function newToday() { var t = today(); return Object.keys(S.srs).filter(function (k) { return S.srs[k].added === t; }); }
  function learnToday() {
    var t = today();
    return Object.keys(S.srs).filter(function (k) { return WORDS[k] && S.srs[k].added === t && S.srs[k].t !== "known"; });
  }
  function nextUnseen() { for (var i = 0; i < QUEUE.length; i++) if (!S.srs[QUEUE[i]]) return QUEUE[i]; return null; }
  function seenCount() { return QUEUE.filter(function (k) { return S.srs[k]; }).length; }

  // ---------- time log ----------
  var active = null;
  function addTime(ms) {
    if (ms <= 0) return;
    var d = today(), L = S.log[d] = S.log[d] || {ms: 0};
    L.ms += Math.min(ms, 3600000);
    save();
  }
  function startBlock(id) { stopBlock(); active = {id: id, t0: Date.now(), paused: document.hidden}; }
  function stopBlock() { if (active && !active.paused) addTime(Date.now() - active.t0); active = null; }
  document.addEventListener("visibilitychange", function () {
    if (!active) return;
    if (document.hidden) { if (!active.paused) addTime(Date.now() - active.t0); active.paused = true; }
    else { active.t0 = Date.now(); active.paused = false; }
  });
  function todayMs() {
    var ms = (S.log[today()] || {}).ms || 0;
    if (active && !active.paused) ms += Date.now() - active.t0;
    return ms;
  }
  setInterval(function () {
    document.getElementById("clock").textContent = Math.floor(todayMs() / 60000) + " min";
  }, 1000);

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var toastT;
  function toast(m) {
    var t = document.getElementById("toast");
    t.textContent = m; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2600);
  }
  function setHead(title, sub, back) {
    document.getElementById("ttl").textContent = title;
    document.getElementById("sub").textContent = sub || "";
    document.getElementById("back").hidden = !back;
    document.title = title === "Fluent" ? "Fluent" : title + " - Fluent";
  }
  document.getElementById("back").onclick = function () {
    if (history.length > 1) history.back(); else location.hash = "#today";
  };
  function pick(arr, n, seed) {
    var out = [];
    if (!arr || !arr.length) return out;
    for (var j = 0; j < n && j < arr.length; j++) out.push(arr[(seed + j) % arr.length]);
    return out;
  }
  function claudeLink(task, said) {
    return "https://claude.ai/new?q=" + encodeURIComponent(
      "I live in the UK and I'm practising spoken British English. Below is a transcript of me speaking (it comes from speech recognition, so ignore punctuation and capital letters). " +
      "The task was: " + task + "\n\nPlease: 1) list my grammar, tense and word-choice mistakes with corrections and a one-line reason; " +
      "2) rewrite my answer the way a fluent British speaker would say it, keeping my ideas; 3) give me 6 more advanced words or phrases I could have used, with an example each; " +
      "4) score my fluency, accuracy and range out of 10.\n\nTranscript: \"" + said + "\"");
  }

  // ---------- speech out ----------
  var voices = [];
  function loadVoices() { if (window.speechSynthesis) voices = speechSynthesis.getVoices() || []; }
  loadVoices();
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = loadVoices;
  function enVoices() { return voices.filter(function (v) { return /^en/i.test(v.lang || ""); }); }
  function gbVoice() {
    var gb = function (v) { return (v.lang || "").replace("_", "-").toLowerCase() === "en-gb"; };
    if (S.voice) { var f = voices.filter(function (v) { return v.name === S.voice; })[0]; if (f) return f; }
    return voices.filter(function (v) { return gb(v) && /google/i.test(v.name); })[0] || voices.filter(gb)[0] || enVoices()[0] || null;
  }
  function speak(text, rate, onend) {
    if (!window.speechSynthesis) { toast("No speech voice on this device"); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text), v = gbVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-GB";
    u.rate = rate || 1;
    if (onend) u.onend = onend;
    speechSynthesis.speak(u);
  }
  function playUrl(u) { var a = new Audio(u); a.play().catch(function () { toast("Could not play audio"); }); }
  function accentOf(u) {
    if (!u) return "";
    if (u.indexOf("-uk") >= 0) return "UK";
    if (u.indexOf("-us") >= 0) return "US";
    if (u.indexOf("-au") >= 0) return "AU";
    return "";
  }

  // ---------- dictionary (for phrases and own words) ----------
  var dictMem = {};
  function parseDict(j, word) {
    var ph = [], ex = [], def = "";
    j.forEach(function (e) {
      (e.phonetics || []).forEach(function (p) { ph.push(p); });
      (e.meanings || []).forEach(function (m) {
        (m.definitions || []).forEach(function (d) {
          if (!def) def = d.definition;
          if (d.example && ex.length < 4) ex.push(d.example);
        });
      });
    });
    var uk = ph.filter(function (p) { return p.audio && p.audio.indexOf("-uk") >= 0; })[0];
    var any = ph.filter(function (p) { return p.audio; })[0];
    var txt = (uk && uk.text) || (ph.filter(function (p) { return p.text; })[0] || {}).text || j[0].phonetic || "";
    return {word: word, ipa: txt, audio: (uk || any || {}).audio || "", ex: ex, def: def};
  }
  function dict(phrase, cb) {
    var k = key(phrase);
    if (dictMem[k] !== undefined) return cb(dictMem[k]);
    var cands = [k.replace(/[^a-z' -]/g, " ").trim()], hw = headword(phrase);
    if (cands.indexOf(hw) < 0) cands.push(hw);
    (function next(i) {
      if (i >= cands.length) { dictMem[k] = null; return cb(null); }
      fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(cands[i]))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && j.length) { var res = parseDict(j, cands[i]); dictMem[k] = res; cb(res); } else next(i + 1); })
        .catch(function () { next(i + 1); });
    })(0);
  }

  // ---------- pictures ----------
  var imgMem = {};
  function wikiImages(q, cb) {
    fetch("https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" + encodeURIComponent("filetype:bitmap " + q) +
      "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json&origin=*")
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var pages = (j.query && j.query.pages) || {};
        cb(Object.keys(pages).map(function (k) { return pages[k]; }).sort(function (a, b) { return a.index - b.index; })
          .map(function (p) { var ii = (p.imageinfo || [])[0] || {}; return {src: ii.thumburl, by: "Wikimedia Commons", link: ii.descriptionurl}; })
          .filter(function (x) { return x.src; }));
      })
      .catch(function () { cb([]); });
  }
  function images(q, cb) {
    if (imgMem[q]) return cb(imgMem[q]);
    fetch("https://api.openverse.org/v1/images/?q=" + encodeURIComponent(q) + "&page_size=12&mature=false")
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        var l = (j.results || []).map(function (r) { return {src: r.thumbnail || r.url, by: (r.creator ? r.creator + " / " : "") + "Openverse", link: r.foreign_landing_url}; });
        if (!l.length) throw 0;
        imgMem[q] = l; cb(l);
      })
      .catch(function () { wikiImages(q, function (l) { imgMem[q] = l; cb(l); }); });
  }
  function fillImage(box) {
    var k = box.getAttribute("data-img"), w = WORDS[k];
    if (!w) return;
    if (S.imgUrl[k]) { box.innerHTML = '<img alt="" src="' + esc(S.imgUrl[k]) + '">'; return; }
    images(w.q || w.p, function (l) {
      if (!l.length) { box.innerHTML = '<div class="none">No picture found</div>'; return; }
      var n = (S.img[k] || 0) % l.length, it = l[n];
      box.innerHTML = '<img alt="" loading="lazy" src="' + esc(it.src) + '"><a class="cap" target="_blank" rel="noopener" href="' + esc(it.link || "#") + '">' + esc(it.by) + "</a>";
      box.querySelector("img").onerror = function () { S.img[k] = n + 1; if (n + 1 < l.length) fillImage(box); else box.innerHTML = '<div class="none">No picture found</div>'; };
    });
  }
  function fillAll() {
    Array.prototype.forEach.call(main.querySelectorAll(".mean[data-k]"), function (el) { liveFill(WORDS[el.getAttribute("data-k")], el); });
    Array.prototype.forEach.call(main.querySelectorAll("[data-img]"), fillImage);
    Array.prototype.forEach.call(main.querySelectorAll("[data-ipa]"), function (el) {
      var k = el.getAttribute("data-ipa"), w = WORDS[k];
      if (w && w.type === "ox") { el.innerHTML = pron(w); return; }
      dict(w ? w.p : k, function (r) {
        if (!r) { el.innerHTML = ""; return; }
        var same = key(r.word) === key(w ? w.p : k);
        el.innerHTML = (r.ipa && same ? '<span class="ipa">' + esc(r.ipa) + "</span> " : "") +
          (r.audio && same ? '<button class="btn sm" data-a="audio" data-u="' + esc(r.audio) + '">&#128264; ' + accentOf(r.audio) + " recording</button>" : "");
      });
    });
  }
  function pron(w) {
    return (w.ipa ? '<span class="ipa">' + esc(w.ipa) + "</span> " : "") +
      (w.au ? '<button class="btn sm" data-a="audio" data-u="' + esc(w.au) + '">&#128264; ' + accentOf(w.au) + " recording</button>" : "");
  }

  // ---------- YouGlish ----------
  var yg = {ready: false, q: []}, ygN = 0;
  window.onYouglishAPIReady = function () { yg.ready = true; var q = yg.q; yg.q = []; q.forEach(function (f) { f(); }); };
  function withYG(f) {
    if (yg.ready) return f();
    yg.q.push(f);
    if (!document.getElementById("ygjs")) {
      var s = document.createElement("script");
      s.id = "ygjs"; s.async = true; s.src = "https://youglish.com/public/emb/widget.js";
      s.onerror = function () { toast("Could not load YouGlish"); };
      document.head.appendChild(s);
    }
  }
  function ygLink(q, accent) { return "https://youglish.com/pronounce/" + encodeURIComponent(q) + "/english/" + (accent || "uk"); }
  function ygMount(box, q, cover) {
    var id = "ygw" + (++ygN), vh = Math.round(Math.max(280, box.clientWidth || 340) * 0.62);
    box.innerHTML = '<div id="' + id + '"></div>' + (cover ? '<div class="cover" data-a="uncover" style="top:0;height:' + vh + 'px;bottom:auto">Audio only - listen with the buttons below</div>' +
      '<div class="cover" data-a="uncover" style="top:' + (vh + 46) + 'px;height:auto">Captions hidden - tap to show</div>' : "");
    withYG(function () {
      try {
        var w = new window.YG.Widget(id, {width: Math.max(280, box.clientWidth || 340), components: 72, events: {}});
        w.fetch(q, "english", S.accent || "uk");
      } catch (e) {
        box.innerHTML = '<a class="btn" target="_blank" rel="noopener" href="' + ygLink(q, S.accent) + '">Open on YouGlish</a>';
      }
    });
  }

  // ---------- compare & analyse speech ----------
  var NUM = {zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
    eleven: "11", twelve: "12", twenty: "20", thirty: "30", forty: "40", fifty: "50", hundred: "100"};
  function toks(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/'/g, "").split(" ")
      .filter(function (w) { return w; }).map(function (w) { return NUM[w] || w; });
  }
  function compare(target, said) {
    var pool = {}, hits = 0, total = 0;
    toks(said).forEach(function (w) { pool[w] = (pool[w] || 0) + 1; });
    var html = String(target).split(" ").map(function (tok) {
      var w = toks(tok)[0];
      if (!w) return esc(tok);
      total++;
      if (pool[w]) { pool[w]--; hits++; return '<span class="hit">' + esc(tok) + "</span>"; }
      return '<span class="miss">' + esc(tok) + "</span>";
    }).join(" ");
    return {html: html, pct: total ? Math.round(hits * 100 / total) : 0};
  }
  function verdict(p) {
    if (p >= 90) return '<span class="score" style="color:var(--good)">' + p + "% - excellent</span>";
    if (p >= 70) return '<span class="score" style="color:var(--good)">' + p + "% - good, check the red words</span>";
    if (p >= 45) return '<span class="score" style="color:var(--warn)">' + p + "% - getting there, listen again</span>";
    return '<span class="score" style="color:var(--bad)">' + p + "% - listen slowly and try again</span>";
  }
  var PAST = {}, PP = {};
  ("be:was,were:been|become:became:become|begin:began:begun|break:broke:broken|bring:brought:brought|build:built:built|buy:bought:bought|" +
   "catch:caught:caught|choose:chose:chosen|come:came:come|cost:cost:cost|cut:cut:cut|do:did:done|draw:drew:drawn|drink:drank:drunk|" +
   "drive:drove:driven|eat:ate:eaten|fall:fell:fallen|feel:felt:felt|fight:fought:fought|find:found:found|fly:flew:flown|forget:forgot:forgotten|" +
   "get:got:got,gotten|give:gave:given|go:went:gone|grow:grew:grown|have:had:had|hear:heard:heard|hold:held:held|keep:kept:kept|know:knew:known|" +
   "leave:left:left|lend:lent:lent|lose:lost:lost|make:made:made|mean:meant:meant|meet:met:met|pay:paid:paid|ride:rode:ridden|ring:rang:rung|" +
   "rise:rose:risen|run:ran:run|say:said:said|see:saw:seen|sell:sold:sold|send:sent:sent|sing:sang:sung|sit:sat:sat|sleep:slept:slept|" +
   "speak:spoke:spoken|spend:spent:spent|stand:stood:stood|steal:stole:stolen|swim:swam:swum|take:took:taken|teach:taught:taught|tell:told:told|" +
   "think:thought:thought|throw:threw:thrown|understand:understood:understood|wake:woke:woken|wear:wore:worn|win:won:won|write:wrote:written|" +
   "lead:led:led|light:lit:lit|lie:lay:lain|shoot:shot:shot|forgive:forgave:forgiven|hide:hid:hidden|bite:bit:bitten|beat:beat:beaten|" +
   "oversleep:overslept:overslept|burn:burnt,burned:burnt,burned|smell:smelt,smelled:smelt,smelled|learn:learnt,learned:learnt,learned|dream:dreamt,dreamed:dreamt,dreamed|put::put|let::let|set::set|hit::hit|read::read|shut::shut|quit::quit|hurt::hurt|spread::spread").split("|").forEach(function (v) {
    var p = v.split(":");
    (p[1] || "").split(",").forEach(function (x) { if (x) PAST[x] = 1; });
    p[2].split(",").forEach(function (x) { PP[x] = 1; });
  });
  var AUX = {am: 1, is: 1, are: 1, was: 1, were: 1, will: 1, would: 1, can: 1, could: 1, should: 1, must: 1, might: 1, may: 1, have: 1, has: 1, had: 1,
    did: 1, do: 1, does: 1, "don't": 1, "doesn't": 1, "didn't": 1, "can't": 1, "won't": 1};
  var SKIP = {not: 1, just: 1, already: 1, never: 1, ever: 1, really: 1, always: 1, also: 1, recently: 1, finally: 1, actually: 1, probably: 1, completely: 1, totally: 1, still: 1, even: 1, nearly: 1, only: 1};
  function tenses(said) {
    var t = String(said).toLowerCase().replace(/[^a-z' ]+/g, " ").split(" ").filter(function (w) { return w; }), f = {};
    var BE = {am: 1, is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, being: 1};
    var DET = {the: 1, a: 1, an: 1, my: 1, your: 1, his: 1, her: 1, our: 1, their: 1, school: 1, work: 1, bed: 1, church: 1, town: 1, london: 1, glasgow: 1};
    function pp(w) { return !!w && (!!PP[w] || (w.length > 4 && w.slice(-2) === "ed")); }
    function ing(w) { return !!w && w.length > 4 && w.slice(-3) === "ing"; }
    function nxt(i) { var j = i + 1; while (j < t.length && SKIP[t[j]]) j++; return j; }
    var all = " " + t.join(" ") + " ";
    for (var i = 0; i < t.length; i++) {
      var w = t[i], j = nxt(i), n = t[j], n2 = t[nxt(j)], a = w.replace("n't", ""), prev = t[i - 1] || "";
      if ((a === "was" || a === "were") && ing(n)) f.pc = 1;
      else if (a === "was" || a === "were" || a === "did" || (PAST[w] && w !== "had")) f.ps = 1;
      if (w === "had" && !pp(n) && n !== "been" && n !== "to") f.ps = 1;
      if (w.length > 4 && w.slice(-2) === "ed" && !AUX[prev] && !BE[prev] && !/'(ve|d|s|m|re)$/.test(prev) && prev !== "get" && prev !== "got") f.ps = 1;
      var have = a === "have" || a === "has" || /'ve$/.test(w), had = a === "had" || /'d$/.test(w);
      if (have && n === "been" && ing(n2)) f.prpc = 1;
      else if (have && (pp(n) || n === "been") && prev !== "would" && prev !== "should" && prev !== "must" && prev !== "might" && prev !== "could" && prev !== "may") f.prp = 1;
      if (had && n === "been" && ing(n2)) f.ppc = 1;
      else if (had && (pp(n) || n === "been")) f.pp = 1;
      if ((/^(would|wouldn't|could|might)$/.test(w) || /'d$/.test(w)) && n === "have" && pp(n2)) f.c3 = 1;
      else if ((a === "would" || (/'d$/.test(w) && !pp(n))) && n && !pp(n)) f.wd = 1;
      if (w === "used" && t[i + 1] === "to") f.ut = 1;
      if (a === "will" || /'ll$/.test(w) || w === "won't") f.wl = 1;
      if (w === "going" && t[i + 1] === "to" && t[i + 2] && !DET[t[i + 2]]) f.gt = 1;
      if (w === "gonna") f.gt = 1;
      if ((a === "am" || a === "is" || a === "are" || /'(m|re|s)$/.test(w)) && ing(n) && n !== "going") f.presc = 1;
      if ((a === "should" || a === "shouldn't") && n === "have") f.sh = 1;
      if (w === "wish") f.sh = 1;
      if (/^(must|might|may|mustn't)$/.test(w) && n === "have" && pp(n2)) f.md = 1;
      if (BE[a] && pp(n) && !ing(n)) f.pv = 1;
      if (/^(said|told|asked|explained|mentioned|shouted|replied|promised|admitted)$/.test(w) && i > 0) f.rs = 1;
      if (/^(i|you|we|they|people|he|she|it)$/.test(w) && n && !AUX[n] && !PAST[n] && !BE[n] && n.slice(-2) !== "ed" && !/'/.test(n)) f.pres = 1;
      if (/^(do|does|don't|doesn't)$/.test(w)) f.pres = 1;
    }
    if (all.indexOf(" if ") >= 0 && (f.wd || f.c3)) { if (f.wd && !f.c3) f.c2 = 1; }
    return f;
  }
  var TENSES = [["pres", "Present simple"], ["presc", "Present continuous"]].concat((C.structs || []).map(function (s) { return [s[0], s[1]]; }));
  function analyse(said, opts) {
    opts = opts || {};
    var f = tenses(said), low = " " + String(said).toLowerCase().replace(/[^a-z' ]+/g, " ") + " ", ts = toks(said);
    var h = '<div class="ana"><div class="small muted">Tenses I heard:</div><div class="chips">' + TENSES.filter(function (x) {
      return !opts.want || opts.want.indexOf(x[0]) >= 0 || f[x[0]];
    }).map(function (x) {
      return '<span class="' + (f[x[0]] ? "yes" : "no") + '">' + (f[x[0]] ? "&#10003; " : "&#10007; ") + x[1] + "</span>";
    }).join("") + "</div>";
    if (opts.words && opts.words.length) {
      var used = opts.words.filter(function (k) { var s = stem(WORDS[k] ? WORDS[k].p : k); return ts.some(function (x) { return x.indexOf(s.replace(/'/g, "")) === 0; }); });
      h += '<div class="small muted">Today\'s words used: <b>' + used.length + "</b> of " + opts.words.length + '</div><div class="chips">' +
        opts.words.map(function (k) { return '<span class="' + (used.indexOf(k) >= 0 ? "yes" : "") + '">' + esc(WORDS[k] ? WORDS[k].p : k) + "</span>"; }).join("") + "</div>";
    }
    if (opts.links && opts.links.length) {
      var lu = opts.links.filter(function (p) { return low.indexOf(" " + key(p).replace("...", "").replace(/[^a-z' ]/g, " ").replace(/ +/g, " ").trim() + " ") >= 0; });
      h += '<div class="small muted">Linking phrases used: <b>' + lu.length + "</b>" + (lu.length ? " - " + esc(lu.join(", ")) : "") + "</div>";
    }
    return h + "</div>";
  }

  // ---------- speech in (recognition) ----------
  var rec = null;
  function srStart(btn, out, opts, done) {
    if (!SR) { out.innerHTML = '<div class="tr muted">Speech recognition needs Chrome (Android or desktop).</div>'; return; }
    if (rec) { rec.stopped = true; try { rec.r.stop(); } catch (e) {} return; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    var st = {text: "", sess: "", stopped: false, t0: Date.now()};
    rec = st;
    var tr = document.createElement("div");
    tr.className = "tr"; tr.textContent = "Listening... speak now";
    out.innerHTML = ""; out.appendChild(tr);
    var label = btn.innerHTML;
    btn.classList.add("rec"); btn.innerHTML = "&#9632; Stop";
    function run() {
      var r = new SR();
      st.r = r; r.lang = "en-GB"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
      r.onresult = function (e) {
        var fin = "", tmp = "";
        for (var i = 0; i < e.results.length; i++) {
          if (e.results[i].isFinal) fin += e.results[i][0].transcript + " ";
          else tmp += e.results[i][0].transcript + " ";
        }
        st.sess = fin;
        tr.textContent = (st.text + " " + fin + tmp).trim();
      };
      r.onerror = function (e) {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") { st.stopped = true; toast("Microphone permission is blocked"); }
        else if (e.error !== "no-speech" && e.error !== "aborted") toast("Speech: " + e.error);
      };
      r.onend = function () {
        st.text = (st.text + " " + st.sess).trim(); st.sess = "";
        if (opts.long && !st.stopped && Date.now() - st.t0 < 600000 && rec === st) { try { run(); return; } catch (e) {} }
        finish();
      };
      r.start();
    }
    function finish() {
      if (rec === st) rec = null;
      btn.classList.remove("rec"); btn.innerHTML = label;
      if (!st.text) tr.textContent = "(Nothing heard - try again, a bit closer to the mic.)";
      if (done) done(st.text, (Date.now() - st.t0) / 1000, out);
    }
    run();
  }

  // ---------- audio recording ----------
  var mrec = null;
  function recToggle(btn, out, onBlob) {
    if (mrec) { mrec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast("Recording is not supported here"); return; }
    navigator.mediaDevices.getUserMedia({audio: true}).then(function (stream) {
      var chunks = [], m = new MediaRecorder(stream), label = btn.innerHTML, t0 = Date.now();
      mrec = m;
      btn.classList.add("rec"); btn.innerHTML = "&#9632; Stop recording";
      m.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      m.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        mrec = null; btn.classList.remove("rec"); btn.innerHTML = label;
        var secs = Math.round((Date.now() - t0) / 1000), blob = new Blob(chunks, {type: m.mimeType || "audio/webm"});
        var d = document.createElement("div");
        d.className = "small muted"; d.textContent = "Your recording (" + secs + "s):";
        var a = document.createElement("audio");
        a.controls = true; a.src = URL.createObjectURL(blob); a.style.width = "100%";
        out.appendChild(d); out.appendChild(a);
        if (onBlob) onBlob(blob, secs);
      };
      m.start();
    }).catch(function () { toast("Microphone permission is blocked"); });
  }
  function stopMedia() {
    if (rec) { rec.stopped = true; try { rec.r.abort(); } catch (e) {} rec = null; }
    if (mrec) { try { mrec.stop(); } catch (e) {} }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }

  // ---------- recordings store ----------
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open("fluent", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("rec", {keyPath: "id", autoIncrement: true}); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function store(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var q = fn(d.transaction("rec", mode).objectStore("rec"));
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  function recSave(kind, title, blob, secs) {
    store("readwrite", function (s) { return s.add({kind: kind, title: title, date: today(), week: dayInfo(VIEW).week, secs: secs, blob: blob}); })
      .then(function () { toast("Saved to Progress"); })
      .catch(function () { toast("Could not save the recording"); });
  }

  // ---------- UI pieces ----------
  function bSay(text, rate, label) {
    return '<button class="btn sm" data-a="say" data-r="' + rate + '" data-t="' + esc(text) + '">' + label + "</button>";
  }
  function practice(text) {
    return '<div class="rx"><div class="btns">' + bSay(text, 1, "&#9654; Listen") + bSay(text, 0.7, "Slow") +
      '<button class="btn sm" data-a="sr" data-t="' + esc(text) + '">&#127908; Say it</button>' +
      '<button class="btn sm" data-a="rec">&#9679; Record</button></div><div class="out"></div></div>';
  }
  // A speaking box. opts: save (kind), title, task (for Claude), ana ("story"/"tense"), want (tense ids), words, links
  var BOX = {}, boxN = 0;
  function talkBox(opts) {
    opts = opts || {};
    var id = "bx" + (++boxN);
    BOX[id] = opts;
    return '<div class="rx" data-box="' + id + '"><div class="btns">' +
      '<button class="btn sm p" data-a="srlong">&#127908; Speak (see your words)</button>' +
      '<button class="btn sm" data-a="rec"' + (opts.save ? ' data-save="' + opts.save + '" data-title="' + esc(opts.title || "") + '"' : "") + ">&#9679; Record" + (opts.save ? " & save" : "") + "</button>" +
      '</div><div class="out"></div></div>';
  }
  function badges(w) {
    var h = "";
    if (w.lv) w.lv.split(",").filter(function (x, i, a) { return a.indexOf(x) === i; }).forEach(function (l) { h += '<span class="lv ' + l + '">' + l + "</span>"; });
    if (w.pos) h += w.pos.split(",").map(function (p) { return '<span class="pos">' + esc(p) + "</span>"; }).join("");
    h += '<span class="pos cat">' + esc(w.cat || "") + "</span>";
    return h;
  }
  function meaning(w, showFa) {
    var h = "";
    if (w.defs && w.defs.length) {
      w.defs.forEach(function (d) {
        h += '<div class="def"><span class="dp">' + esc(d[0]) + "</span> " + esc(d[1]) + "</div>" +
          (d[2] ? '<div class="ex">' + esc(d[2]) + " " + bSay(d[2], 0.95, "&#9654;") + "</div>" : "");
      });
    } else if (w.d) {
      h += '<div class="def">' + esc(w.d) + "</div>" + (w.e ? '<div class="ex">' + esc(w.e) + " " + bSay(w.e, 0.95, "&#9654;") + "</div>" : "");
    } else h += '<div class="def muted">No definition found - tap Practise for more.</div>';
    if (w.h) h += '<div class="small muted">Sense: ' + esc(w.h) + "</div>";
    if (w.uk) h += '<div class="small"><span class="tag t2">UK spelling: ' + esc(w.uk) + "</span></div>";
    if (w.fa && showFa) h += '<div class="fa" dir="rtl">' + esc(w.fa) + "</div>";
    else if (showFa) h += '<div class="small"><a target="_blank" rel="noopener" href="https://translate.google.com/?sl=en&tl=fa&op=translate&text=' + encodeURIComponent(cleanQ(w.p)) + '">Persian meaning (Google Translate)</a></div>';
    return h;
  }
  // Fill a missing meaning from the online dictionary (data not bundled for this word).
  function liveFill(w, el) {
    if ((w.defs && w.defs.length) || w.d || !el) return;
    dict(w.p, function (r) {
      if (!r || !r.def) return;
      w.d = r.def; w.e = w.e || r.ex[0] || "";
      if (!w.ipa && key(r.word) === key(w.p)) { w.ipa = r.ipa; w.au = r.audio; }
      if (document.body.contains(el)) el.innerHTML = meaning(w, S.fa);
    });
  }
  function wordCard(w) {
    var k = key(w.p);
    return '<div class="card">' +
      '<div class="img" data-img="' + esc(k) + '"><div class="none">Loading picture...</div></div>' +
      '<div class="badges">' + badges(w) + "</div>" +
      '<div class="word">' + esc(w.p) + "</div>" +
      '<div data-ipa="' + esc(k) + '" class="small"></div>' +
      '<div class="mean" data-k="' + esc(k) + '">' + meaning(w, S.fa) + "</div>" + practice(w.p) +
      '<div class="btns"><button class="btn sm" data-a="yg" data-q="' + esc(cleanQ(w.p)) + '">&#127916; Real video</button>' +
      '<button class="btn sm" data-a="imgnext" data-k="' + esc(k) + '">Another picture</button></div><div class="yg"></div></div>';
  }
  function cleanQ(p) { return String(p).replace(/[(][^)]*[)]/g, "").replace("...", "").replace("?", "").trim(); }
  function doneBtn(id) {
    var d = S.done[VIEW + ":" + id];
    return '<div class="card center">' + (d ? '<div class="muted small">Marked as done.</div>' : "") +
      '<button class="btn g" data-a="done" data-id="' + id + '">&#10003; ' + (d ? "Done - back to today" : "Mark as done") + "</button></div>";
  }
  function ring(p, label, sub) {
    var r = 36, c = 2 * Math.PI * r, v = Math.max(0.001, Math.min(1, p));
    return '<div class="ringw"><svg width="92" height="92" viewBox="0 0 92 92"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#14b8a6"/></linearGradient></defs>' +
      '<circle cx="46" cy="46" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="9"/>' +
      '<circle cx="46" cy="46" r="' + r + '" fill="none" stroke="url(#rg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (c * v).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 46 46)"/></svg>' +
      '<div class="ringt"><b>' + label + "</b><span>" + sub + "</span></div></div>";
  }
  function linkPool(week) {
    var out = [];
    for (var wk = 1; wk <= Math.min(week, 4); wk++) (C.extra[wk] || []).slice(130, 160).forEach(function (s) { out.push(s.split("|")[0]); });
    return out;
  }
  function dayChips(n) {
    var l = learnToday();
    if (!l.length) l = QUEUE.filter(function (k) { return WORDS[k].plan === VIEW; });
    return l.slice(0, n || 12);
  }

  // ---------- blocks ----------
  var BL = {
    words: {n: "New words", ic: "&#9733;", d: "Sort today's 200 words, learn the new ones, then review."},
    struct: {n: "Sentence structures", ic: "&#9998;", d: "Today's story in 16+ structures, a gap drill, a picture retell and a conversation - a new story every day."},
    sound: {n: "Sound & shadowing", ic: "&#9835;", d: "This week's sound, minimal pairs, and 12 sentences to shadow."},
    story: {n: "Stories & analysis", ic: "&#128214;", d: "Tell a memory, then analyse past, present and future."},
    talk: {n: "Topics & role-play", ic: "&#128172;", d: "Two-minute talk on a topic, then a real-life conversation."}
  };
  function dayBlocks() { return [["words", 70], ["struct", 35], ["sound", 25], ["story", 25], ["talk", 25]]; }
  function dayComplete(i) { return dayBlocks(dayInfo(i).dow).every(function (b) { return S.done[i + ":" + b[0]]; }); }

  // ---------- views ----------
  var ACT = {};
  function vToday() {
    var di = dayInfo(VIEW), W = di.W, ct = courseToday();
    setHead("Fluent", "Week " + di.week + " - Day " + di.dow + " - " + W.theme);
    var bl = dayBlocks(di.dow), done = bl.filter(function (b) { return S.done[VIEW + ":" + b[0]]; }).length;
    var mins = Math.floor(todayMs() / 60000), ph = C.phases[Math.floor((di.week - 1) / 4)];
    var nt = newToday().length, due = dueKeys().length, seen = seenCount();
    var next = bl.filter(function (b) { return !S.done[VIEW + ":" + b[0]]; })[0];
    var h = (installEvt ? '<div class="card install"><div><b>Install Fluent as an app</b><div class="small muted">Opens in its own window, works offline, icon on your home screen or desktop.</div></div><button class="btn p" data-a="install">Install</button></div>' : "") +
      '<div class="card hero"><div class="dnav">' +
      '<button class="btn sm ghost" data-a="prev"' + (VIEW <= 0 ? " disabled" : "") + ">&#8592;</button>" +
      '<div class="center"><b>Day ' + (VIEW + 1) + " of " + DAYS + '</b><div class="small muted">' + niceDate(addDays(S.start, VIEW)) + "</div></div>" +
      '<button class="btn sm ghost" data-a="next"' + (VIEW >= DAYS - 1 ? " disabled" : "") + ">&#8594;</button></div>" +
      (VIEW !== ct ? '<div class="small center" style="margin:4px 0">You are looking at another day. <a href="#" data-a="gotoday">Back to today</a></div>' : "") +
      '<div class="herorow">' + ring(mins / S.goal, mins + "", "of " + S.goal + " min") +
      '<div class="tiles"><div class="tile"><b>' + nt + '</b><span>new words<br>of ' + S.target + "</span></div>" +
      '<div class="tile"><b>' + due + '</b><span>reviews due</span></div><div class="tile"><b>' + streak() + '</b><span>day streak</span></div></div></div>' +
      '<div class="bar thin"><i style="width:' + Math.round(seen * 100 / Math.max(1, QUEUE.length)) + '%"></i></div><div class="small muted">' + seen + " of " + QUEUE.length + " course words sorted &middot; " + done + "/" + bl.length + " parts done today</div>" +
      (next ? '<a class="btn p wide" href="#b/' + next[0] + '">Continue: ' + BL[next[0]].n + " &#8594;</a>" : '<div class="center small" style="margin-top:8px">&#127881; All parts done - keep going with more words or a longer talk if you like.</div>') +
      "</div>";
    h += '<div class="card"><div class="small muted">Phase ' + ph.n + ": " + esc(ph.name) + '</div><h2 style="margin:2px 0 6px">' + esc(W.theme) + "</h2>" +
      '<span class="tag">' + esc(W.grammar) + '</span><span class="tag t2">Sound: ' + esc(W.sound) + "</span></div>";
    bl.forEach(function (b) {
      var B = BL[b[0]], d = S.done[VIEW + ":" + b[0]], extra = "";
      if (b[0] === "words") extra = nt + "/" + S.target + " &middot; " + due + " to review";
      h += '<a class="card block' + (d ? " done" : "") + '" href="#b/' + b[0] + '"><div class="ic">' + B.ic + '</div><div class="bd"><div class="nm">' + B.n +
        (extra ? ' <span class="pill">' + extra + "</span>" : "") + '</div><div class="small muted">~' + b[1] + " min &middot; " + B.d + "</div></div>" +
        (d ? '<div class="ok">&#10003;</div>' : '<div class="chev">&#8250;</div>') + "</a>";
    });
    var LB = lab(), lf = GR.structs[labFocus()];
    h += '<a class="card block" href="#lab/go"><div class="ic">&#9998;</div><div class="bd"><div class="nm">Practice lab <span class="pill">' + ((LB.day || {})[today()] || 0) + ' today</span></div>' +
      '<div class="small muted">Endless new sentences and stories. Now learning: ' + esc(lf.n) + '</div></div><div class="chev">&#8250;</div></a>';
    main.innerHTML = h;
  }
  ACT.prev = function () { if (VIEW > 0) { VIEW--; vToday(); } };
  ACT.next = function () { if (VIEW < DAYS - 1) { VIEW++; vToday(); } };
  ACT.gotoday = function () { VIEW = courseToday(); vToday(); };

  // Review
  function vReview() {
    var queue = dueKeys(), pos = 0, right = 0, total = queue.length;
    function card() {
      if (pos >= queue.length) {
        main.innerHTML = segs("review") + '<div class="card center"><div class="flash">' + (total ? "Review finished" : "Nothing due right now") + "</div>" +
          (total ? '<div class="muted">' + right + " of " + total + " remembered first time.</div>" : '<div class="muted">Words you sort as new come back here the next day.</div>') + "</div>" + doneBtn("words");
        return;
      }
      var k = queue[pos], w = WORDS[k], first = true;
      var ex = (w.defs && w.defs[0] && w.defs[0][2]) || w.e;
      main.innerHTML = segs("review") + '<div class="prog"><span>' + (pos + 1) + " / " + queue.length + '</span><div class="bar thin"><i style="width:' + Math.round(pos * 100 / queue.length) + '%"></i></div></div>' +
        '<div class="card"><div class="small muted">Which word or phrase is this?</div><div class="badges">' + badges(w) + "</div>" +
        (w.fa && S.fa ? '<div class="fa big" dir="rtl">' + esc(w.fa) + "</div>" : "") +
        '<div class="def">' + esc((w.defs && w.defs[0] && w.defs[0][1]) || w.d) + "</div>" +
        (ex ? '<div class="ex">' + esc(blank(ex, w.p)) + "</div>" : "") +
        '<div class="rx"><div class="btns"><button class="btn p" data-a="rsay">&#127908; Say it</button><button class="btn" data-a="rshow">Show answer</button></div><div class="out"></div></div>' +
        '<div id="ans" hidden><div class="line"></div><div class="word">' + esc(w.p) + '</div><div data-ipa="' + esc(k) + '" class="small"></div>' +
        (ex ? '<div class="ex">' + esc(ex) + "</div>" : "") +
        '<div class="small muted">How well did you know it?</div><div class="grade">' +
        '<button class="btn" data-a="rg" data-g="0">Again</button><button class="btn" data-a="rg" data-g="1">Hard</button><button class="btn p" data-a="rg" data-g="2">Good</button><button class="btn g" data-a="rg" data-g="3">Easy</button></div>' +
        '<div class="small center"><a href="#w/' + encodeURIComponent(k) + '">Open word page</a></div></div></div>';
      ACT.rsay = function (el) {
        srStart(el, el.closest(".rx").querySelector(".out"), {}, function (said, s, out) {
          if (!said) return;
          var c = compare(w.p, said);
          out.innerHTML += "<div>" + c.html + " - " + verdict(c.pct) + "</div>";
          if (c.pct >= 70 && first) right++;
          first = false; ACT.rshow();
        });
      };
      ACT.rshow = function () {
        var a = document.getElementById("ans");
        if (a.hidden) { a.hidden = false; first = false; fillAll(); speak(w.p, 0.9); }
      };
      ACT.rg = function (el) {
        var g = +el.getAttribute("data-g");
        grade(k, g);
        if (g === 0) queue.push(k);
        pos++; card(); window.scrollTo(0, 0);
      };
    }
    card();
  }
  function blank(ex, p) {
    var s = stem(p), any = false;
    var out = String(ex).split(" ").map(function (t) { var x = toks(t)[0] || ""; if (s.length >= 3 && x.indexOf(s.replace(/'/g, "")) === 0) { any = true; return "_____"; } return t; }).join(" ");
    return any ? out : ex;
  }

  // New words: sort (triage), learn, review
  function segs(on) {
    var t = [["sort", "#b/words", "Sort " + newToday().length + "/" + S.target], ["learn", "#b/words/learn", "Learn " + learnToday().length], ["review", "#b/words/review", "Review " + dueKeys().length]];
    return '<div class="seg">' + t.map(function (x) { return '<a class="' + (x[0] === on ? "on" : "") + '" href="' + x[1] + '">' + x[2] + "</a>"; }).join("") + "</div>";
  }
  var undo = [];
  function vWords(mode) {
    if (mode === "learn") return vLearn();
    if (mode === "review") return vReview();
    var k = nextUnseen(), nt = newToday().length, lt = learnToday().length;
    var head = segs("sort");
    if (!k) { main.innerHTML = head + '<div class="card"><b>You have sorted every word in the course so far.</b><div class="small muted">New word packs are added before you need them. Meanwhile add words from real life.</div><a class="btn p" href="#add">+ Add a word</a></div>' + doneBtn("words"); return; }
    var w = WORDS[k];
    var goalMsg = nt >= S.target ? '<div class="card ok2 small">&#127881; Daily goal reached. Carry on if you have energy - the next words are tomorrow\'s, so you get ahead.</div>' : "";
    main.innerHTML = head + '<div class="prog"><span>' + nt + " / " + S.target + '</span><div class="bar thin"><i style="width:' + Math.min(100, Math.round(nt * 100 / S.target)) + '%"></i></div></div>' + goalMsg +
      '<div class="card tcard"><div class="badges">' + badges(w) + '</div><div class="word xl">' + esc(w.p) + "</div>" +
      '<div class="btns">' + bSay(w.p, 0.9, "&#128264; UK voice") + (w.type === "ox" ? pron(w) : '<span data-ipa="' + esc(k) + '" class="small"></span>') + "</div>" +
      '<div id="mean">' + meaning(w, S.fa) + "</div>" +
      '<div class="small muted" style="margin-top:6px">Be honest: <b>know & use</b> means you could use it in conversation today.</div></div>' +
      '<div class="actions"><button class="btn new" data-a="tri" data-t="new">New for me</button><button class="btn rare" data-a="tri" data-t="rare">Know it, don\'t use it</button><button class="btn known" data-a="tri" data-t="known">Know & use</button></div>' +
      '<div class="btns center" style="justify-content:center">' + (undo.length ? '<button class="btn sm ghost" data-a="undo">&#8630; Undo</button>' : "") +
      (lt ? '<a class="btn sm" href="#b/words/learn">Learn the ' + lt + " new ones &#8594;</a>" : "") + "</div>" +
      (nt >= S.target ? doneBtn("words") : "");
    if (w.type !== "ox") fillAll();
    liveFill(w, document.getElementById("mean"));
    if (S.auto) speak(w.p, 0.9);
    ACT.tri = function (el) { undo.push(k); triage(k, el.getAttribute("data-t")); vWords(); window.scrollTo(0, 0); };
  }
  ACT.undo = function () { var k = undo.pop(); if (k) { delete S.srs[k]; save(); vWords(); } };

  function vLearn() {
    var list = learnToday(), i = Math.min(LEARN_I, Math.max(0, list.length - 1));
    var head = segs("learn");
    if (!list.length) { main.innerHTML = head + '<div class="card muted">Nothing to learn yet - sort some words first. Words you mark as new or not used go here.</div>'; return; }
    var w = WORDS[list[i]];
    main.innerHTML = head + '<div class="prog"><span>' + (i + 1) + " / " + list.length + '</span><div class="bar thin"><i style="width:' + Math.round((i + 1) * 100 / list.length) + '%"></i></div></div>' +
      wordCard(w) +
      '<div class="card"><h2>Use it</h2><div class="small muted">Say two sentences of your own with <b>' + esc(w.p) + '</b>: one about your past, one about your future.</div>' +
      '<div class="rx"><div class="btns"><button class="btn sm p" data-a="srw" data-hw="' + esc(stem(w.p)) + '">&#127908; Speak</button></div><div class="out"></div></div></div>' +
      '<div class="actions two"><button class="btn" data-a="lprev"' + (i === 0 ? " disabled" : "") + '>&#8592; Previous</button><button class="btn p" data-a="lnext">' + (i + 1 < list.length ? "Next word &#8594;" : "Finish") + "</button></div>" +
      '<div class="center small"><a href="#w/' + encodeURIComponent(list[i]) + '">Open full word page (sentences in every tense)</a></div>';
    fillAll();
    if (S.auto) speak(w.p, 0.9);
    ACT.lprev = function () { LEARN_I = Math.max(0, i - 1); vLearn(); window.scrollTo(0, 0); };
    ACT.lnext = function () {
      if (i + 1 < list.length) { LEARN_I = i + 1; vLearn(); window.scrollTo(0, 0); }
      else { LEARN_I = 0; toast("All new words done - now review the ones that are due"); location.hash = "#b/words/review"; }
    };
  }
  var LEARN_I = 0;

  // Word page
  function vWord(k) {
    var w = WORDS[k];
    if (!w) { main.innerHTML = '<div class="card">Word not found.</div>'; return; }
    setHead(w.p, w.cat + (w.wk ? " - week " + w.wk : ""), true);
    var frames = [
      ["Present", "Say something true about your life now with \"" + w.p + "\"."],
      ["Past", "Tell me something that happened (yesterday, last year...) using \"" + w.p + "\"."],
      ["Present perfect", "Say something you have or haven't done with \"" + w.p + "\"."],
      ["Future", "Say a plan or a prediction with \"" + w.p + "\"."],
      ["Opinion", "Give your opinion about something, using \"" + w.p + "\"."]
    ];
    var claude = "https://claude.ai/new?q=" + encodeURIComponent("I live in the UK and I'm improving my spoken British English. For \"" + w.p + "\"" + (w.pos ? " (" + w.pos + ")" : "") +
      ": explain the meaning simply, give the most common collocations, then 6 short natural spoken sentences in different tenses (present, past, present perfect, future, a question and a negative). Then give me 3 questions I can answer out loud using it.");
    var h = wordCard(w);
    h += '<div class="card"><h2>Say it in every tense</h2><div class="small muted">Speak each sentence. The app writes down what it heard and checks you used the word.</div>';
    frames.forEach(function (f) {
      h += "<h3>" + f[0] + '</h3><div class="small">' + esc(f[1]) + '</div><div class="rx"><div class="btns"><button class="btn sm" data-a="srw" data-hw="' + esc(stem(w.p)) + '">&#127908; Speak</button></div><div class="out"></div></div>';
    });
    h += "</div>";
    var st = S.srs[k];
    h += '<div class="card"><h2>Status: ' + status(k) + "</h2>" + (st ? '<div class="small muted">Added ' + niceDate(st.added) + " &middot; next review " + niceDate(st.due) + "</div>" : "") +
      '<div class="btns"><button class="btn sm" data-a="mark" data-k="' + esc(k) + '" data-t="new">Mark as new</button><button class="btn sm" data-a="mark" data-k="' + esc(k) + '" data-t="known">Mark as known</button></div></div>';
    h += '<div class="card"><h2>Look further</h2><div class="btns">' +
      '<a class="btn sm" target="_blank" rel="noopener" href="https://www.oxfordlearnersdictionaries.com/search/english/?q=' + encodeURIComponent(cleanQ(w.p)) + '">Oxford Learner\'s</a>' +
      '<a class="btn sm" target="_blank" rel="noopener" href="https://dictionary.cambridge.org/dictionary/english/' + encodeURIComponent(headword(w.p)) + '">Cambridge</a>' +
      '<a class="btn sm" target="_blank" rel="noopener" href="' + ygLink(cleanQ(w.p), "uk") + '">YouGlish (UK)</a>' +
      '<a class="btn sm p" target="_blank" rel="noopener" href="' + claude + '">More in Claude</a></div>' +
      '<details style="margin-top:8px"><summary>Use my own picture</summary><input type="text" id="imgurl" placeholder="Paste an image address (https://...)"><button class="btn sm" data-a="imgset" data-k="' + esc(k) + '">Save picture</button></details>' +
      (w.own ? '<button class="btn sm danger" data-a="wdel" data-k="' + esc(k) + '">Delete this word</button>' : "") + "</div>";
    main.innerHTML = h;
    fillAll();
  }
  ACT.mark = function (el) { triage(el.getAttribute("data-k"), el.getAttribute("data-t")); toast("Saved"); vWord(el.getAttribute("data-k")); };
  ACT.srw = function (el) {
    var hw = el.getAttribute("data-hw").replace(/'/g, "");
    srStart(el, el.closest(".rx").querySelector(".out"), {long: true}, function (said, s, out) {
      if (!said) return;
      var used = toks(said).some(function (t) { return t.indexOf(hw) === 0; });
      out.innerHTML += '<div class="small">' + (used ? '<span class="hit">&#10003; You used the word.</span>' : '<span class="miss">The word was not heard - try again.</span>') +
        " " + bSay(said, 0.95, "&#9654; Hear it back") + ' <a class="btn sm" target="_blank" rel="noopener" href="' + claudeLink("make a sentence with the given word", said) + '">Check in Claude</a></div>';
    });
  };
  ACT.imgnext = function (el) {
    var k = el.getAttribute("data-k");
    delete S.imgUrl[k]; S.img[k] = (S.img[k] || 0) + 1; save();
    fillImage(main.querySelector('[data-img="' + k + '"]'));
  };
  ACT.imgset = function (el) {
    var k = el.getAttribute("data-k"), u = document.getElementById("imgurl").value.trim();
    if (u.indexOf("http") !== 0) return toast("Paste a full https:// address");
    S.imgUrl[k] = u; save(); fillImage(main.querySelector('[data-img="' + k + '"]')); toast("Picture saved");
  };
  ACT.wdel = function (el) {
    var k = el.getAttribute("data-k");
    if (!confirm("Delete this word?")) return;
    S.own = S.own.filter(function (o) { return key(o.p) !== k; });
    delete S.srs[k]; delete WORDS[k]; save();
    location.hash = "#words";
  };

  // Sound & shadowing: the week's sound, minimal pairs, then shadowing (week sentences + today's story)
  function vSound() {
    var di = dayInfo(VIEW), W = di.W, st = sstory();
    var sents = pick(C.shadow[di.week] || C.shadow[((di.week - 1) % 4) + 1], 4, (di.dow - 1) * 2)
      .concat(st ? pick(st.s.map(function (x) { return sfull(x[1]); }), 8, (di.dow * 3) % 16) : []);
    var pairs = C.pairs[di.week] || [];
    var h = '<div class="card"><span class="tag t2">Week ' + di.week + '</span><h2>' + esc(W.sound) + "</h2>" +
      (W.tip ? "<div>" + esc(W.tip) + "</div>" : "") +
      '<div class="btns"><a class="btn sm" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=' + encodeURIComponent("british pronunciation " + W.sound) + '">Watch a lesson on this sound</a></div></div>';
    if (pairs.length) {
      h += '<div class="card"><h2>1. Minimal pairs</h2><div class="small muted">Two words that differ by one sound. Listen to each, then say both and check the app hears the difference.</div>';
      pairs.forEach(function (p) {
        var ab = p.split(" / ");
        h += '<div class="pair"><b>' + esc(p) + '</b><div class="btns">' + bSay(ab[0].replace(/ [(].*/, ""), 0.8, "&#9654; " + esc(ab[0])) + bSay(ab[1].replace(/ [(].*/, ""), 0.8, "&#9654; " + esc(ab[1])) +
          '<button class="btn sm" data-a="sr" data-t="' + esc(ab[0].replace(/ [(].*/, "") + " " + ab[1].replace(/ [(].*/, "")) + '">&#127908; Say both</button></div><div class="rx"><div class="out"></div></div></div>';
      });
      h += "</div>";
    }
    h += '<div class="card"><h2>2. Shadowing (' + sents.length + ' sentences)</h2><div class="small muted">1) Listen. 2) Speak <b>at the same time</b> as the voice, copying rhythm, stress and linking. 3) Say it alone and check. 3-5 times each.</div>' +
      (st ? '<div class="btns">' + bSay(st.s.map(function (x) { return sfull(x[1]); }).join(" "), 0.95, "&#9654; Shadow today's whole story") + "</div>" : "") + "</div>";
    sents.forEach(function (s) { h += '<div class="card"><div class="say big">' + esc(s) + "</div>" + practice(s) + "</div>"; });
    main.innerHTML = h + doneBtn("sound");
  }

  // Sentence structures: one story a day that uses every structure, a gap drill, a picture retell, a dialogue and personal sentences
  function sstory() { return C.sstories.length ? C.sstories[VIEW % C.sstories.length] : null; }
  function sparts(t) {
    var a = t.indexOf("["), b = t.indexOf("|", a), c = t.indexOf("]", b);
    if (a < 0 || b < 0 || c < 0) return {pre: t, ans: "", hint: "", post: ""};
    return {pre: t.slice(0, a), ans: t.slice(a + 1, b), hint: t.slice(b + 1, c), post: t.slice(c + 1)};
  }
  function sfull(t) { var p = sparts(t); return p.pre + p.ans + p.post; }
  function sgap(t) { var p = sparts(t); return esc(p.pre) + '<span class="gap">_____</span> <i class="muted">(' + esc(p.hint) + ")</i>" + esc(p.post); }
  function shl(t) { var p = sparts(t); return esc(p.pre) + '<b class="sx">' + esc(p.ans) + "</b>" + esc(p.post); }
  function sinfo(id) { return C.structs.filter(function (x) { return x[0] === id; })[0] || [id, id, "", ""]; }
  var OWN = {
    ps: "Say what you did last weekend.", pc: "Say what you were doing at 8 o'clock last night.",
    pp: "Say something that had already happened when you arrived at work or university today.",
    ppc: "Say what you had been doing for a long time before you moved to the UK.",
    prp: "Say something you have never done but would like to do.", prpc: "Say what you have been working on recently.",
    ut: "Say something you used to do as a child that you don't do now.", wd: "Say what you would do on a perfect Sunday.",
    wl: "Make a promise or an offer: what will you do for someone this week?", gt: "Say what you're going to do tomorrow (an action, not a place).",
    c2: "Say what you would do if you had a whole month free.", c3: "Say how your life would have been different if you hadn't come to the UK.",
    sh: "Say something you should have done differently last year.", pv: "Describe something that was built, made or invented, using the passive.",
    md: "Look around you: guess something that must have or might have happened today.", rs: "Report something a friend or colleague told you recently."
  };
  function vStruct() {
    if (VIEW >= C.sstories.length) { vLabStory(false, 90000 + VIEW); main.innerHTML = main.innerHTML.replace(/<div class="actions two">[\s\S]*$/, "") + doneBtn("struct"); return; }
    var st = sstory();
    if (!st) { main.innerHTML = '<div class="card">No stories loaded.</div>'; return; }
    var ids = C.structs.map(function (s) { return s[0]; });
    var own = pick(ids, 4, VIEW * 4);
    var h = '<div class="card"><span class="tag">Story ' + ((VIEW % C.sstories.length) + 1) + " of " + C.sstories.length + '</span><h2>' + esc(st.t) + "</h2>" +
      '<div class="img" id="simg"><div class="none">Loading picture...</div></div>' +
      '<div class="small muted">Read and listen. Each sentence uses a different structure - the coloured part is the structure.</div>' +
      '<div class="btns">' + bSay(st.s.map(function (x) { return sfull(x[1]); }).join(" "), 0.95, "&#9654; Listen to the whole story") + "</div>" +
      st.s.map(function (x, i) {
        return '<div class="sline"><span class="stag s-' + x[0] + '">' + esc(sinfo(x[0])[1]) + "</span><div>" + shl(x[1]) + " " + bSay(sfull(x[1]), 0.95, "&#9654;") + "</div></div>";
      }).join("") + "</div>";
    h += '<div class="card"><details><summary>The ' + C.structs.length + ' structures - form and use</summary>' +
      C.structs.map(function (s) { return '<div class="sline"><span class="stag s-' + s[0] + '">' + esc(s[1]) + "</span><div><b>" + esc(s[2]) + '</b><div class="small muted">' + esc(s[3]) + "</div></div></div>"; }).join("") +
      "</details></div>";
    h += '<div class="card"><h2>1. Say it without looking</h2><div class="small muted">The structure is missing. Say the <b>whole sentence</b> out loud using the verb in brackets, then check.</div></div>';
    st.s.forEach(function (x) {
      var full = sfull(x[1]);
      h += '<div class="card"><span class="stag s-' + x[0] + '">' + esc(sinfo(x[0])[1]) + '</span><div class="say">' + sgap(x[1]) + "</div>" +
        '<div class="rx"><div class="btns"><button class="btn sm p" data-a="sr" data-t="' + esc(full) + '">&#127908; Say it</button>' +
        '<button class="btn sm" data-a="sshow" data-t="' + esc(full) + '">Show answer</button></div><div class="out"></div></div></div>';
    });
    h += '<div class="card"><h2>2. Picture story: retell it</h2><div class="small muted">Look at the picture and the key words, then tell the whole story in your own words for 2-3 minutes. Try to use every structure - the app shows which ones it heard.</div>' +
      '<div class="img" id="simg2"><div class="none">Loading picture...</div></div><div class="chips">' +
      st.s.map(function (x) { return "<span>" + esc(sparts(x[1]).ans) + "</span>"; }).join("") + "</div>" +
      talkBox({save: "struct", title: "Retell: " + st.t, task: "retell the story '" + st.t + "' using many different tenses and structures", want: ids}) + "</div>";
    h += '<div class="card"><h2>3. Conversation</h2><div class="small muted">You are <b>B</b>. Listen to A, then say B\'s line with the missing structure. Do it twice: first looking, then with the text hidden.</div>' +
      st.d.map(function (L) {
        var full = sfull(L[2]);
        if (L[0] === "A") return '<div class="dl a"><b>A</b> ' + shl(L[2]) + " " + bSay(full, 1, "&#9654;") + "</div>";
        return '<div class="dl b"><b>B</b> <span class="stag s-' + L[1] + '">' + esc(sinfo(L[1])[1]) + "</span> " + sgap(L[2]) +
          '<div class="rx"><div class="btns"><button class="btn sm p" data-a="sr" data-t="' + esc(full) + '">&#127908; Say it</button><button class="btn sm" data-a="sshow" data-t="' + esc(full) + '">Show</button></div><div class="out"></div></div></div>';
      }).join("") +
      '<div class="btns">' + bSay(st.d.map(function (L) { return sfull(L[2]); }).join(" "), 1, "&#9654; Listen to the whole conversation") + "</div></div>";
    h += '<div class="card"><h2>4. Make it yours</h2><div class="small muted">Answer about your own life, using the structure shown.</div>' +
      own.map(function (id) {
        return '<h3><span class="stag s-' + id + '">' + esc(sinfo(id)[1]) + '</span></h3><div class="small">' + esc(OWN[id] || "") + '</div><div class="small muted">' + esc(sinfo(id)[2]) + "</div>" +
          talkBox({task: OWN[id] + " (use: " + sinfo(id)[1] + ")", want: [id]});
      }).join("") + "</div>";
    main.innerHTML = h + doneBtn("struct");
    images(st.img, function (l) {
      ["simg", "simg2"].forEach(function (id, n) {
        var box = document.getElementById(id);
        if (!box) return;
        var it = l[(VIEW + n) % Math.max(1, l.length)];
        box.innerHTML = it ? '<img alt="" src="' + esc(it.src) + '"><a class="cap" target="_blank" rel="noopener" href="' + esc(it.link || "#") + '">' + esc(it.by) + "</a>" : '<div class="none">No picture found</div>';
      });
    });
  }
  ACT.sshow = function (el) {
    var t = el.getAttribute("data-t"), out = el.closest(".rx").querySelector(".out");
    out.innerHTML += '<div class="model">' + esc(t) + " " + bSay(t, 0.95, "&#9654;") + "</div>";
    speak(t, 0.95);
  };

  // Stories & analysis
  function vStory() {
    var di = dayInfo(VIEW), mem = C.memory[VIEW % C.memory.length], an = C.analysis[(VIEW * 3) % C.analysis.length];
    var words = dayChips(12), links = pick(linkPool(di.week), 8, VIEW * 5);
    function frames(list) { return '<details class="frm"><summary>How to build it (' + list.length + ' steps)</summary><div class="steps">' + list.map(function (f, i) { return '<div><b>' + (i + 1) + ". " + esc(f[0]) + '</b><span class="small muted">' + esc(f[1]) + "</span></div>"; }).join("") + "</div></details>"; }
    function chips() {
      return (words.length ? '<div class="small muted">Use at least 5 of today\'s words:</div><div class="chips">' + words.map(function (k) { return "<span>" + esc(WORDS[k].p) + "</span>"; }).join("") + "</div>" : "") +
        (links.length ? '<div class="small muted">Linking phrases to try:</div><div class="chips">' + links.map(function (p) { return '<span class="lk">' + esc(p) + "</span>"; }).join("") + "</div>" : "");
    }
    var h = '<div class="card"><div class="small muted">Talk for 2-3 minutes each. Don\'t stop to correct yourself. After speaking you\'ll see which tenses and words you used, and you can send it to Claude for corrections.</div></div>' +
      '<div class="card"><span class="tag">Memory</span><h2>' + esc(mem) + "</h2>" + frames(C.storyFrames.memory) + chips() +
      talkBox({save: "story", title: "Memory: " + mem, task: mem, want: ["ps", "pc", "pp", "ppc", "prp", "sh", "c3"], words: words, links: links}) + "</div>" +
      '<div class="card"><span class="tag t2">Past - present - future</span><h2>' + esc(an) + "</h2>" + frames(C.storyFrames.analysis) + chips() +
      talkBox({save: "story", title: "Analysis: " + an, task: an, want: ["ut", "ps", "prp", "prpc", "pres", "presc", "wl", "gt", "c2"], words: words, links: links}) + "</div>";
    main.innerHTML = h + doneBtn("story");
  }

  // Talk & role-play
  function vTalk() {
    var di = dayInfo(VIEW), W = di.W;
    var tl = C.topics[di.week] || [], tp = tl[(di.dow - 1) % Math.max(1, tl.length)] || {t: W.theme, qs: ["What's your own experience of this?", "What's different about it in the UK?", "Tell a short story connected to it."]};
    var ws = dayChips(10);
    var h = '<div class="card"><h2>Topic: ' + esc(tp.t) + '</h2><div class="small muted">Talk for 2 minutes. Answer the questions in order, give examples and reasons, and use today\'s words.</div>' +
      tp.qs.map(function (q) { return '<div class="say">' + esc(q) + "</div>"; }).join("") +
      (ws.length ? '<div class="chips">' + ws.map(function (k) { return "<span>" + esc(WORDS[k].p) + "</span>"; }).join("") + "</div>" : "") +
      talkBox({save: "talk", title: "Topic: " + tp.t, task: "talk about '" + tp.t + "': " + tp.qs.join(" "), words: ws}) +
      '<div class="small muted">Tip: record once, listen back, then speak again - the second try is where you improve.</div></div>';
    var sc = (C.scen[di.week] || [])[(di.dow - 1) % 2];
    h += sc ? '<div class="card"><h2>Role-play: ' + esc(sc.t) + '</h2><div class="small muted">' + esc(sc.s) + ' Listen first (text hidden), reply out loud, then compare with a model answer.</div><div id="rp"></div></div>'
      : '<div class="card muted small">Role-plays for this week are being prepared.</div>';
    main.innerHTML = h + doneBtn("talk");
    if (sc) rolePlay(sc);
  }
  function rolePlay(sc) {
    var i = 0, box = document.getElementById("rp");
    function show() {
      if (i >= sc.lines.length) {
        box.innerHTML = '<div class="model">Conversation finished. Do it once more without reading the hints.</div><button class="btn sm" data-a="rpagain">Start again</button>';
        ACT.rpagain = function () { i = 0; show(); };
        return;
      }
      var L = sc.lines[i];
      box.innerHTML = '<div class="small muted">Line ' + (i + 1) + " of " + sc.lines.length + "</div>" +
        '<div class="say"><b>They say:</b> <span id="rpt" style="filter:blur(5px)">' + esc(L[0]) + "</span></div>" +
        '<div class="btns">' + bSay(L[0], 1, "&#9654; Hear them") + '<button class="btn sm" data-a="rptext">Show text</button></div>' +
        '<div class="hint small"><b>You:</b> ' + esc(L[1]) + "</div>" +
        '<div class="rx"><div class="btns"><button class="btn sm p" data-a="srlong">&#127908; Reply</button></div><div class="out"></div></div>' +
        '<details><summary>Model answer</summary><div class="model">' + esc(L[2]) + "</div>" + bSay(L[2], 1, "&#9654; Listen") + "</details>" +
        '<div class="btns"><button class="btn sm g" data-a="rpnext">Next line &#8594;</button></div>';
      speak(L[0], 1);
    }
    ACT.rptext = function () { var t = document.getElementById("rpt"); if (t) t.style.filter = "none"; };
    ACT.rpnext = function () { i++; show(); };
    show();
  }

  ACT.srlong = function (el) {
    var bx = el.closest("[data-box]"), o = (bx && BOX[bx.getAttribute("data-box")]) || {};
    srStart(el, el.closest(".rx").querySelector(".out"), {long: true}, function (said, secs, out) {
      if (!said) return;
      var n = toks(said).length, wpm = secs > 5 ? Math.round(n * 60 / secs) : 0;
      out.innerHTML += '<div class="small muted">' + n + " words" + (wpm ? " &middot; about " + wpm + " words per minute (relaxed native speech: 120-160)" : "") + "</div>" +
        (o.task ? analyse(said, o) : "") +
        '<div class="btns">' + bSay(said, 0.95, "&#9654; Hear it back") +
        '<a class="btn sm p" target="_blank" rel="noopener" href="' + claudeLink(o.task || "speak freely", said) + '">&#10024; Corrections in Claude</a></div>';
    });
  };

  function recList(el, filter) {
    store("readonly", function (s) { return s.getAll(); }).then(function (all) {
      all = all.filter(filter || function () { return true; }).sort(function (a, b) { return b.id - a.id; });
      if (!all.length) { el.innerHTML = "No recordings yet."; return; }
      el.className = ""; el.innerHTML = "";
      all.forEach(function (r) {
        var d = document.createElement("div");
        d.className = "recrow";
        d.innerHTML = "<b>" + esc(r.title) + '</b> <span class="small muted">' + niceDate(r.date) + " &middot; " + (r.secs || 0) + 's</span> <button class="btn sm ghost" data-a="rdel" data-id="' + r.id + '">Delete</button>';
        var a = document.createElement("audio");
        a.controls = true; a.style.width = "100%"; a.src = URL.createObjectURL(r.blob);
        d.appendChild(a); el.appendChild(d);
      });
    }).catch(function () { el.textContent = "Recordings are not available in this browser."; });
  }
  ACT.rdel = function (el) {
    if (!confirm("Delete this recording?")) return;
    store("readwrite", function (s) { return s["delete"](+el.getAttribute("data-id")); }).then(function () { el.parentNode.remove(); });
  };

  // Words tab
  var WF = {q: "", f: "learning", n: 100};
  function vWordList() {
    var cnt = {learning: 0, there: 0, known: 0, unseen: 0};
    Object.keys(WORDS).forEach(function (k) { var s = status(k); cnt[s === "learning" ? "learning" : s === "getting there" ? "there" : s === "known" ? "known" : "unseen"]++; });
    setHead("Words", Object.keys(WORDS).length + " words and phrases");
    var tabs = [["learning", "Learning", cnt.learning], ["there", "Getting there", cnt.there], ["known", "Known", cnt.known], ["unseen", "Not seen", cnt.unseen], ["mine", "Mine", S.own.length]];
    main.innerHTML = '<div class="card"><input type="text" id="q" placeholder="Search all words..." value="' + esc(WF.q) + '"><div class="seg wrap">' +
      tabs.map(function (t) { return '<a href="#" data-a="wf" data-f="' + t[0] + '" class="' + (WF.f === t[0] ? "on" : "") + '">' + t[1] + " <small>" + t[2] + "</small></a>"; }).join("") +
      '</div><a class="btn sm p" href="#add">+ Add a word</a></div><div id="wl"></div>';
    function draw() {
      WF.q = key(document.getElementById("q").value);
      var list = (WF.f === "mine" ? S.own.map(function (o) { return key(o.p); }) : QUEUE.concat(S.own.map(function (o) { return key(o.p); })));
      list = list.filter(function (k, i, a) {
        if (a.indexOf(k) !== i && WF.f !== "mine") return false;
        var w = WORDS[k]; if (!w) return false;
        if (WF.q) return key(w.p).indexOf(WF.q) >= 0 || key(w.d || "").indexOf(WF.q) >= 0 || (w.fa || "").indexOf(WF.q) >= 0;
        if (WF.f === "mine") return true;
        var s = status(k);
        return (WF.f === "learning" && s === "learning") || (WF.f === "there" && s === "getting there") || (WF.f === "known" && s === "known") || (WF.f === "unseen" && s === "not seen");
      });
      var show = list.slice(0, WF.n);
      document.getElementById("wl").innerHTML = '<div class="card list">' + (show.length ? show.map(function (k) {
        var w = WORDS[k];
        return '<a class="w" href="#w/' + encodeURIComponent(k) + '"><span><b>' + esc(w.p) + '</b><br><span class="small muted">' + esc((w.d || "").slice(0, 70)) + '</span></span><span class="small">' + (w.lv ? '<span class="lv ' + w.lv.split(",")[0] + '">' + w.lv.split(",")[0] + "</span>" : "") + "</span></a>";
      }).join("") : '<div class="muted">Nothing here yet.</div>') + "</div>" +
        (list.length > WF.n ? '<div class="center"><button class="btn sm" data-a="wmore">Show more (' + (list.length - WF.n) + ")</button></div>" : "");
    }
    document.getElementById("q").oninput = function () { WF.n = 100; draw(); };
    ACT.wf = function (el) { WF.f = el.getAttribute("data-f"); WF.n = 100; document.getElementById("q").value = ""; vWordList(); };
    ACT.wmore = function () { WF.n += 200; draw(); };
    draw();
  }
  function addOwn(p, d, e, cb) {
    var k = key(p);
    if (WORDS[k]) { addCard(k); return cb && cb(k); }
    var o = {p: p, d: d, e: e, q: p, own: true, type: "own", cat: "My word", added: today()};
    S.own.push(o); WORDS[k] = o; addCard(k); save();
    if (!d) dict(p, function (r) { if (r && r.def && !o.d) { o.d = r.def; if (!o.e && r.ex[0]) o.e = r.ex[0]; save(); } });
    if (cb) cb(k);
  }
  function vAdd() {
    setHead("Add a word", "", true);
    main.innerHTML = '<div class="card"><h2>New word or phrase</h2><div class="small muted">Something you heard at work, on the radio, in a shop... Only the word is required - the meaning is filled in from the dictionary if you leave it empty.</div>' +
      '<input type="text" id="ap" placeholder="Word or phrase"><button class="btn sm" data-a="alook">Look up</button>' +
      '<input type="text" id="ad" placeholder="Meaning (optional)"><textarea id="ae" placeholder="Example sentence (optional)"></textarea>' +
      '<button class="btn p" data-a="asave">Save</button></div>';
  }
  ACT.alook = function () {
    var p = document.getElementById("ap").value.trim();
    if (!p) return;
    dict(p, function (r) {
      if (!r) return toast("Not in the free dictionary - type the meaning yourself");
      if (!document.getElementById("ad").value) document.getElementById("ad").value = r.def || "";
      if (!document.getElementById("ae").value) document.getElementById("ae").value = r.ex[0] || "";
    });
  };
  ACT.asave = function () {
    var p = document.getElementById("ap").value.trim();
    if (!p) return toast("Type a word first");
    addOwn(p, document.getElementById("ad").value.trim(), document.getElementById("ae").value.trim(), function (k) { location.hash = "#w/" + encodeURIComponent(k); });
  };

  // Plan
  function vPlan() {
    setHead("Plan", "16 weeks - " + S.target + " new words a day");
    var ct = courseToday(), cw = dayInfo(ct).week;
    function cnt(tag) { var n = 0, d = 0; QUEUE.forEach(function (k) { var w = WORDS[k]; if ((w.cat || "").indexOf(tag) >= 0) { n++; if (S.srs[k]) d++; } }); return [d, n]; }
    var lists = [["Oxford 5000 (B2-C1)", "Oxford"], ["4000 Essential English Words 1-6", "4000 Essential"], ["TOEFL / TPO vocabulary", "TOEFL"], ["Phrases, idioms & chunks", "chunk"]];
    var seen = seenCount(), days = Math.ceil(QUEUE.length / S.target);
    var h = '<div class="card hero"><h2>How it works</h2><div class="small">Every day, five parts: <b>' + S.target + ' new words</b> (sort, learn, review), <b>sentence structures</b> (a story using 16 structures, a gap drill, a picture retell and a conversation), <b>sound & shadowing</b>, <b>stories & analysis</b>, and <b>topics & role-play</b>. There is no upper time limit - go further whenever you can.</div>' +
      '<div class="small" style="margin-top:8px"><b>All words:</b> ' + seen + " / " + QUEUE.length + " sorted &middot; about " + days + " days at " + S.target + ' a day</div><div class="bar thin"><i style="width:' + Math.round(seen * 100 / Math.max(1, QUEUE.length)) + '%"></i></div>' +
      lists.map(function (l) {
        var c = l[1] === "chunk" ? (function () { var n = 0, d = 0; QUEUE.forEach(function (k) { var w = WORDS[k]; if (w.type !== "ox") { n++; if (S.srs[k]) d++; } }); return [d, n]; })() : cnt(l[1]);
        return '<div class="small">' + esc(l[0]) + ": <b>" + c[0] + " / " + c[1] + "</b></div>";
      }).join("") + "</div>";
    C.phases.forEach(function (ph) {
      h += '<div class="card"><h2>Phase ' + ph.n + ": " + esc(ph.name) + ' <span class="small muted">weeks ' + ph.weeks + '</span></h2><div class="small muted">' + esc(ph.goal) + "</div>";
      C.weeks.filter(function (w) { return Math.floor((w.n - 1) / 4) + 1 === ph.n; }).forEach(function (w) {
        h += "<details" + (w.n === cw ? " open" : "") + ' style="margin-top:8px"><summary>Week ' + w.n + ": " + esc(w.theme) + (w.n === cw ? ' <span class="pill">now</span>' : "") + "</summary>" +
          '<div class="small"><span class="tag">' + esc(w.grammar) + '</span><span class="tag t2">' + esc(w.sound) + "</span>" + (C.extra[w.n] ? "" : '<span class="small muted">themed words coming</span>') + '</div><div class="days">';
        for (var d = 0; d < 7; d++) {
          var i = (w.n - 1) * 7 + d;
          h += '<a href="#day/' + i + '" class="' + (i === ct ? "cur " : "") + (dayComplete(i) ? "dn" : "") + '">' + (d === 6 ? "R" : d + 1) + "</a>";
        }
        h += "</div></details>";
      });
      h += "</div>";
    });
    var vs = enVoices();
    h += '<div class="card"><h2>Settings</h2>' +
      '<label class="row"><span>New words per day</span><input type="number" id="tg" min="20" max="300" step="10" value="' + S.target + '"></label>' +
      '<label class="row"><span>Daily time goal (min)</span><input type="number" id="gl" min="30" max="480" step="10" value="' + S.goal + '"></label>' +
      '<label class="row"><span>Show Persian meanings</span><input type="checkbox" id="fa"' + (S.fa ? " checked" : "") + "></label>" +
      '<label class="row"><span>Say each new word automatically</span><input type="checkbox" id="au"' + (S.auto ? " checked" : "") + "></label>" +
      '<div class="small muted" style="margin-top:8px">Start date (Day 1)</div><input type="date" id="sd" value="' + S.start + '">' +
      '<div class="small muted" style="margin-top:8px">British voice</div><select id="vc"><option value="">Automatic (en-GB)</option>' +
      vs.map(function (v) { return "<option" + (S.voice === v.name ? " selected" : "") + ' value="' + esc(v.name) + '">' + esc(v.name + " (" + v.lang + ")") + "</option>"; }).join("") +
      "</select>" + bSay("Hello! Shall we put the kettle on and have a proper chat?", 1, "&#9654; Test voice") +
      '<div class="btns"><button class="btn sm p" data-a="setsave">Save settings</button></div>' +
      '<div class="line"></div><div class="small muted">Start the course again from Day 1 today (clears learnt words and progress; keeps settings)</div>' +
      '<button class="btn sm" data-a="restart">Start over</button>' +
      '<div class="line"></div><div class="small muted">Back up your progress (not recordings)</div>' +
      '<button class="btn sm" data-a="export">Export backup</button><label class="btn sm">Import backup<input type="file" id="imp" accept="application/json" hidden></label></div>';
    main.innerHTML = h;
    document.getElementById("imp").onchange = function () {
      var f = this.files[0];
      if (!f) return;
      f.text().then(function (t) {
        var o = JSON.parse(t);
        if (!o || !o.start) throw 0;
        if (!confirm("Replace your progress on this device with the backup?")) return;
        localStorage.setItem(KEY, JSON.stringify(o)); location.reload();
      }).catch(function () { toast("That file is not a Fluent backup"); });
    };
  }
  ACT.setsave = function () {
    var tg = +document.getElementById("tg").value, gl = +document.getElementById("gl").value, sd = document.getElementById("sd").value;
    var reload = tg !== S.target;
    if (tg >= 20) S.target = tg;
    if (gl >= 10) S.goal = gl;
    if (sd) S.start = sd;
    S.fa = document.getElementById("fa").checked; S.auto = document.getElementById("au").checked;
    S.voice = document.getElementById("vc").value;
    save(); VIEW = courseToday();
    if (reload) { location.reload(); return; }
    toast("Settings saved"); vPlan();
  };
  ACT.restart = function () {
    if (!confirm("Start again from Day 1 today? Your learnt words and progress on this device will be cleared. Export a backup first if you want to keep them.")) return;
    wipe(S, today()); save(); location.hash = "#today"; location.reload();
  };
  ACT["export"] = function () {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], {type: "application/json"}));
    a.download = "fluent-backup-" + today() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
  };

  // Progress
  function minsOn(day) { return Math.floor(((S.log[day] || {}).ms || 0) / 60000); }
  function streak() {
    var d = today(), n = 0;
    if (minsOn(d) < 20) d = addDays(d, -1);
    while (minsOn(d) >= 20) { n++; d = addDays(d, -1); }
    return n;
  }
  function vProgress() {
    setHead("Progress", "");
    var t = today(), week = 0, total = 0;
    Object.keys(S.log).forEach(function (k) { var m = minsOn(k); total += m; if (diffDays(k, t) < 7) week += m; });
    var c = {learning: 0, there: 0, known: 0};
    Object.keys(S.srs).forEach(function (k) { var s = status(k); if (s === "known") c.known++; else if (s === "getting there") c.there++; else c.learning++; });
    var daysDone = 0;
    for (var i = 0; i <= courseToday(); i++) if (dayComplete(i)) daysDone++;
    var bars = "", labels = "", wbars = "", mx = S.goal, wmx = S.target;
    var nw = {};
    Object.keys(S.srs).forEach(function (k) { var a = S.srs[k].added; nw[a] = (nw[a] || 0) + 1; });
    for (var j = 13; j >= 0; j--) { mx = Math.max(mx, minsOn(addDays(t, -j))); wmx = Math.max(wmx, nw[addDays(t, -j)] || 0); }
    for (j = 13; j >= 0; j--) {
      var day = addDays(t, -j), m = minsOn(day), n = nw[day] || 0;
      bars += '<div title="' + m + ' min" style="height:' + Math.round(m * 100 / mx) + '%"></div>';
      wbars += '<div title="' + n + ' words" style="height:' + Math.round(n * 100 / wmx) + '%"></div>';
      labels += "<span>" + parseISO(day).getDate() + "</span>";
    }
    var tot = Object.keys(S.srs).length;
    main.innerHTML = '<div class="card hero"><div class="herorow">' + ring(c.known / Math.max(1, QUEUE.length), c.known + "", "words known") +
      '<div class="tiles"><div class="tile"><b>' + streak() + '</b><span>day streak</span></div><div class="tile"><b>' + (total / 60).toFixed(1) + '</b><span>hours total</span></div><div class="tile"><b>' + tot + '</b><span>words sorted</span></div></div></div></div>' +
      '<div class="card"><h2>Words</h2><div class="stack"><i class="s1" style="flex:' + c.learning + '"></i><i class="s2" style="flex:' + c.there + '"></i><i class="s3" style="flex:' + c.known + '"></i></div>' +
      '<div class="small"><span class="dot s1"></span> learning ' + c.learning + ' &nbsp; <span class="dot s2"></span> getting there ' + c.there + ' &nbsp; <span class="dot s3"></span> known ' + c.known + " &middot; " + dueKeys().length + " due</div>" +
      '<h3>New words per day</h3><div class="bars">' + wbars + '</div><div class="blabels">' + labels + "</div></div>" +
      '<div class="card"><h2>Time</h2><div>Today <b>' + Math.floor(todayMs() / 60000) + " min</b> &middot; last 7 days <b>" + week + " min</b></div>" +
      '<div class="bars">' + bars + '</div><div class="blabels">' + labels + '</div><div class="small muted">Goal: ' + S.goal + " min a day.</div></div>" +
      '<div class="card"><h2>Course</h2><div>Day <b>' + (courseToday() + 1) + "</b> of " + DAYS + " &middot; <b>" + daysDone + '</b> days fully completed</div><div class="bar thin"><i style="width:' + Math.round((courseToday() + 1) * 100 / DAYS) + '%"></i></div></div>' +
      '<div class="card"><h2>Your recordings</h2><div class="small muted">Listen to an early recording and a recent one - the difference is your progress.</div><div id="rl" class="small muted">Loading...</div></div>';
    recList(document.getElementById("rl"));
  }

  // ---------- Practice lab: endless sentences in every structure ----------
  var GR = window.GRAM;
  function lab() {
    var L = S.lab || (S.lab = {});
    if (!L.m) L.m = {};
    if (!L.seen) L.seen = [];
    if (L.n === undefined) L.n = 0;
    if (L.st === undefined) L.st = 0;
    if (L.so === undefined) L.so = Math.floor(Math.random() * 100000);
    return L;
  }
  function hsh(s) { var h = 0; s = String(s).toLowerCase(); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
  function mastered(id) { var m = lab().m[id]; return !!m && m[0] >= 6 && m[0] / m[1] >= 0.7; }
  function labFocus() {
    for (var i = 0; i < GR.structs.length; i++) if (!mastered(GR.structs[i].id)) return i;
    return GR.structs.length - 1;
  }
  function uClass(st) { return "stag u" + (st.u % 6); }
  function lhl(s) { return esc(s).replace(/\[([^\]]*)\]/g, '<b class="sx">$1</b>'); }
  function lgap(s) { return esc(s).replace(/\[([^\]]*)\]/g, '<span class="gap">_____</span>'); }
  function lparts(s) { var out = [], re = /\[([^\]]*)\]/g, m; while ((m = re.exec(s))) out.push(m[1]); return out.join(" "); }
  var CONTR = [["won't", "will not"], ["can't", "can not"], ["cannot", "can not"], ["n't", " not"], ["i'm", "i am"], ["'re", " are"], ["'ve", " have"],
    ["'ll", " will"], ["'d", " would"], ["she's", "she is"], ["he's", "he is"], ["it's", "it is"], ["that's", "that is"], ["what's", "what is"]];
  function norm(s) {
    s = " " + String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'") + " ";
    CONTR.forEach(function (c) { s = s.split(c[0]).join(c[1]); });
    return s.replace(/\(that\)/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\bthat\b/g, " ").replace(/ +/g, " ").trim();
  }
  function labGen(st) {
    var L = lab(), it = null;
    for (var t = 0; t < 25; t++) {
      var seed = (Math.random() * 2147483647) | 0;
      it = st.gen(GR.rng(seed));
      if (!it || !it.s) continue;
      if (L.seen.indexOf(hsh(GR.plain(it.s))) < 0 || t > 20) break;
    }
    L.seen.push(hsh(GR.plain(it.s)));
    if (L.seen.length > 6000) L.seen.splice(0, L.seen.length - 6000);
    return it;
  }
  function labPick(only) {
    var f = labFocus(), r = Math.random(), idx;
    if (only) return GR.byId[only];
    if (r < 0.55 || f === 0) idx = f;
    else if (r < 0.85) {   // review: weaker structures more often
      var cands = [];
      for (var i = 0; i < f; i++) { var m = lab().m[GR.structs[i].id] || [0, 1], w = 1 + Math.round((1 - m[0] / Math.max(1, m[1])) * 4); for (var k = 0; k < w; k++) cands.push(i); }
      idx = cands[Math.floor(Math.random() * cands.length)];
    } else idx = Math.floor(Math.random() * (f + 1));
    return GR.structs[idx];
  }
  function labNote(st, open) {
    return '<details class="frm"' + (open ? " open" : "") + '><summary>Key points: ' + esc(st.n) + '</summary><div class="say"><b>' + esc(st.f) + "</b><div>" + esc(st.use) + "</div></div>" +
      st.note.map(function (x) { return '<div class="small">&#8226; ' + esc(x) + "</div>"; }).join("") +
      (st.fa ? '<div class="fa" dir="rtl">' + esc(st.fa) + "</div>" : "") + "</details>";
  }
  var LAB = {only: null, cur: null, streak: 0};
  function labScore(id, ok) {
    var L = lab(), m = L.m[id] || (L.m[id] = [0, 0]);
    var was = mastered(id);
    m[1]++; if (ok) m[0]++;
    L.n++;
    var d = today(); L.day = L.day || {}; L.day[d] = (L.day[d] || 0) + 1;
    save();
    LAB.streak = ok ? LAB.streak + 1 : 0;
    if (!was && mastered(id)) toast("Mastered: " + GR.byId[id].n + " - next structure unlocked");
  }
  function vLab() {
    var L = lab(), f = labFocus(), fs = GR.structs[f], done = GR.structs.filter(function (s) { return mastered(s.id); }).length;
    var tot = 0, ok = 0; Object.keys(L.m).forEach(function (k) { tot += L.m[k][1]; ok += L.m[k][0]; });
    setHead("Practice", "Endless sentences, stories and structures", false);
    var h = '<div class="card hero"><h2>Grammar & sentence lab</h2><div class="small muted">Every sentence is new - built from thousands of combinations of people, verbs, tenses and situations. The course moves on when you master each structure.</div>' +
      '<div class="tiles" style="margin-top:10px"><div class="tile"><b>' + L.n + '</b><span>sentences<br>practised</span></div><div class="tile"><b>' + done + "/" + GR.structs.length +
      '</b><span>structures<br>mastered</span></div><div class="tile"><b>' + (tot ? Math.round(ok * 100 / tot) : 0) + '%</b><span>correct</span></div></div>' +
      '<a class="btn p wide" href="#lab/go">&#9654; Continue the course</a><a class="btn wide" href="#lab/story">&#128214; A new story with notes</a></div>' +
      '<div class="card"><span class="tag">Now learning</span><h2><span class="' + uClass(fs) + '">' + esc(GR.units[fs.u]) + "</span> " + esc(fs.n) + "</h2>" + labNote(fs, true) +
      '<a class="btn sm p" href="#lab/s/' + fs.id + '">Practise only this</a></div>' +
      '<div class="card"><h2>The course: ' + GR.units.length + " units, " + GR.structs.length + ' structures</h2><div class="small muted">Tap any structure to practise it on its own. Green = mastered (6+ right, 70%+).</div>';
    GR.units.forEach(function (u, ui) {
      var list = GR.structs.filter(function (s) { return s.u === ui; }), md = list.filter(function (s) { return mastered(s.id); }).length;
      h += '<details class="frm"' + (fs.u === ui ? " open" : "") + '><summary>' + (ui + 1) + ". " + esc(u) + ' <span class="pill">' + md + "/" + list.length + "</span></summary>" +
        list.map(function (s) {
          var m = L.m[s.id];
          return '<a class="w lrow" href="#lab/s/' + s.id + '"><span>' + (mastered(s.id) ? "&#9989; " : s === fs ? "&#9654; " : "") + esc(s.n) + '</span><span class="small muted">' + (m ? m[0] + "/" + m[1] : "new") + "</span></a>";
        }).join("") + "</details>";
    });
    main.innerHTML = h + "</div>";
  }
  // One practice item at a time, endlessly.
  function vLabGo(only) {
    LAB.only = only || null;
    var st = labPick(LAB.only), L = lab(), m = L.m[st.id];
    setHead(only ? st.n : "Practice", only ? GR.units[st.u] : "Course - " + GR.units[st.u], true);
    if (!m && !LAB.learnt) { labLearn(st); return; }
    LAB.learnt = false;
    if (!LAB.only && L.n > 0 && L.n % 15 === 0 && LAB.lastStory !== L.n) { LAB.lastStory = L.n; vLabStory(true); return; }
    var it = labGen(st), types = ["gap", "gap", "dict", "build", "speak"];
    if (it.ch) types.push("choose", "choose");
    if (it.neg && it.q) types.push("trans", "trans");
    if (it.direct) types.push("rep", "rep");
    if (it.act) types.push("pas");
    if (!/\[/.test(it.s)) types = ["dict", "build", "speak"];
    var ty = types[Math.floor(Math.random() * types.length)];
    LAB.cur = {st: st, it: it, ty: ty, done: false};
    var plainS = GR.plain(it.s), h = '<div class="prog"><span class="' + uClass(st) + '">' + esc(st.n) + "</span><span style=\"flex:1\"></span>" +
      (LAB.streak > 1 ? "&#128293; " + LAB.streak + " in a row &middot; " : "") + L.n + " done</div><div class=\"card\">";
    if (ty === "gap") {
      h += '<h3>Complete the sentence</h3><div class="small muted">Type or say the missing words' + (it.hint ? " (verb: <b>" + esc(it.hint) + "</b>)" : "") + ".</div>" +
        '<div class="say big">' + lgap(it.s) + "</div>" + labAnswer(lparts(it.s), plainS);
    } else if (ty === "choose") {
      h += '<h3>Choose the right form</h3><div class="small muted">Look at the time words - only one form fits.</div><div class="say big">' + esc(it.ch.s) + "</div>" +
        '<div class="opts">' + it.ch.opts.map(function (o, i) { return '<button class="btn opt" data-a="lopt" data-i="' + i + '">' + esc(o[0]) + "</button>"; }).join("") + '</div><div class="out" id="lout"></div>';
    } else if (ty === "trans") {
      var src, tgt;
      if (it.F === "aff") { src = it.aff; tgt = Math.random() < 0.5 ? it.neg : it.q; } else { src = it.s; tgt = it.aff; }
      var task = tgt === it.neg ? "Make it negative" : tgt === it.q ? "Make it a question" : "Make it positive (a normal statement)";
      LAB.cur.want = GR.plain(tgt);
      h += "<h3>" + task + '</h3><div class="say big">' + esc(GR.plain(src)) + " " + bSay(GR.plain(src), 1, "&#9654;") + "</div>" + labAnswer(GR.plain(tgt), GR.plain(tgt), true);
    } else if (ty === "rep") {
      h += '<h3>Report it</h3><div class="small muted">Change the direct speech into reported speech (tense back, pronouns and time words change).</div><div class="say big">' + esc(it.direct) + " " + bSay(it.direct, 1, "&#9654;") + "</div>" + labAnswer(plainS, plainS, true);
    } else if (ty === "pas") {
      h += '<h3>Say it in the passive</h3><div class="small muted">Start with the thing, not the person.</div><div class="say big">' + esc(it.act) + "</div>" + labAnswer(plainS, plainS, true);
    } else if (ty === "dict") {
      h += '<h3>Listen and write</h3><div class="small muted">Listen (normal speed, then slow if you need it) and type exactly what you hear. Great for catching weak sounds and contractions.</div>' +
        '<div class="btns">' + bSay(plainS, 1, "&#9654; Listen") + bSay(plainS, 0.7, "Slow") + "</div>" + labAnswer(plainS, plainS, true, true);
      setTimeout(function () { speak(plainS, 0.95); }, 300);
    } else if (ty === "build") {
      var ws = plainS.replace(/[.?!]$/, "").split(" "), sh = ws.slice();
      for (var i = sh.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), tt = sh[i]; sh[i] = sh[j]; sh[j] = tt; }
      LAB.cur.ws = ws; LAB.cur.built = [];
      h += '<h3>Put the words in order</h3><div class="small muted">Tap the words to build the sentence.</div><div class="say big" id="lbuilt">&nbsp;</div>' +
        '<div class="wb">' + sh.map(function (w, i) { return '<button class="btn sm" data-a="lw" data-w="' + esc(w) + '">' + esc(w) + "</button>"; }).join("") + "</div>" +
        '<div class="btns"><button class="btn sm" data-a="lwundo">Undo</button></div><div class="out" id="lout"></div>';
    } else {
      h += '<h3>Shadow it</h3><div class="small muted">Listen, then say it with the same rhythm. The coloured part is the structure.</div><div class="say big">' + lhl(it.s) + "</div>" + practice(plainS) +
        '<button class="btn g" data-a="lok">&#10003; I said it</button>';
    }
    h += labNote(st, false) + "</div>" +
      '<div class="actions two"><button class="btn" data-a="lskip">Skip</button><button class="btn p" data-a="lnext">Next &#8594;</button></div>';
    main.innerHTML = h;
    var inp = document.getElementById("lin");
    if (inp && !("ontouchstart" in window)) inp.focus();
  }
  function labAnswer(want, full, isFull, noMic) {
    LAB.want = want; LAB.full = full; LAB.isFull = !!isFull;
    return '<div class="rx"><input type="text" id="lin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (isFull ? "Type the whole sentence" : "Type the missing words") + '">' +
      '<div class="btns"><button class="btn sm p" data-a="lcheck">Check</button>' + (noMic ? "" : '<button class="btn sm" data-a="lsay">&#127908; Say it</button>') +
      '<button class="btn sm" data-a="lshow">Show answer</button></div><div class="out" id="lout"></div></div>';
  }
  function labResult(ok, extra) {
    var c = LAB.cur;
    if (!c || c.done) return;
    c.done = true;
    labScore(c.st.id, ok);
    var out = document.getElementById("lout");
    if (out) out.innerHTML = (ok ? '<div class="model">&#10003; Correct! ' : '<div class="hint"><b>Not quite.</b> Answer: ') + lhl(c.it.ch && c.ty === "choose" ? c.it.ch.full : c.ty === "trans" ? c.want : c.it.s) +
      " " + bSay(c.ty === "trans" ? c.want : GR.plain(c.ty === "choose" ? c.it.ch.full : c.it.s), 0.95, "&#9654;") + "</div>" + (extra || "");
    if (ok) speak(c.ty === "trans" ? c.want : GR.plain(c.ty === "choose" ? c.it.ch.full : c.it.s), 0.95);
  }
  ACT.lcheck = function () {
    var v = (document.getElementById("lin") || {}).value || "";
    if (!v.trim()) { toast("Type your answer first"); return; }
    var a = norm(v), ok = a === norm(LAB.want) || a === norm(LAB.full);
    var extra = "";
    if (!ok && LAB.isFull) { var c = compare(LAB.full, v); extra = "<div>" + c.html + "</div>"; ok = c.pct === 100 && Math.abs(toks(v).length - toks(LAB.full).length) <= 0; }
    labResult(ok, extra);
  };
  ACT.lsay = function (el) {
    var full = LAB.cur && LAB.cur.ty === "trans" ? LAB.cur.want : LAB.full;
    srStart(el, document.getElementById("lout"), {}, function (said, s, out) {
      if (!said) return;
      var c = compare(full, said);
      out.innerHTML += "<div>" + c.html + "</div><div>" + verdict(c.pct) + "</div>";
      if (c.pct >= 85) labResult(true); else if (c.pct < 50) toast("Try again - or tap Show answer");
    });
  };
  ACT.lshow = function () { labResult(false); };
  ACT.lopt = function (el) {
    var c = LAB.cur, o = c.it.ch.opts[+el.getAttribute("data-i")];
    Array.prototype.forEach.call(main.querySelectorAll(".opt"), function (b, i) { b.disabled = true; if (c.it.ch.opts[i][1]) b.classList.add("ok2"); });
    if (!o[1]) el.classList.add("bad2");
    labResult(!!o[1]);
  };
  ACT.lw = function (el) {
    var c = LAB.cur; c.built.push(el.getAttribute("data-w")); el.disabled = true; el.setAttribute("data-used", c.built.length);
    document.getElementById("lbuilt").textContent = c.built.join(" ");
    if (c.built.length === c.ws.length) labResult(c.built.join(" ") === c.ws.join(" "));
  };
  ACT.lwundo = function () {
    var c = LAB.cur; if (c.done || !c.built.length) return;
    var n = c.built.length; c.built.pop();
    var b = main.querySelector('[data-used="' + n + '"]'); if (b) { b.disabled = false; b.removeAttribute("data-used"); }
    document.getElementById("lbuilt").innerHTML = c.built.join(" ") || "&nbsp;";
  };
  ACT.lok = function () { labResult(true); };
  ACT.lnext = function () { if (LAB.cur && !LAB.cur.done && LAB.cur.ty !== "speak") { labResult(false); return; } vLabGo(LAB.only); window.scrollTo(0, 0); };
  ACT.lskip = function () { vLabGo(LAB.only); window.scrollTo(0, 0); };
  function labLearn(st) {
    var ex = [];
    for (var i = 0; i < 4; i++) ex.push(labGen(st).s);
    LAB.cur = {st: st, done: true};
    main.innerHTML = '<div class="card"><span class="tag">New structure</span><h2><span class="' + uClass(st) + '">' + esc(GR.units[st.u]) + "</span> " + esc(st.n) + "</h2>" + labNote(st, true) +
      '<h3>Examples</h3>' + ex.map(function (s) { return '<div class="sline"><span>&#9654;</span><div>' + lhl(s) + " " + bSay(GR.plain(s), 0.95, "&#9654;") + "</div></div>"; }).join("") +
      '<div class="small muted">Listen to each one and repeat it out loud. Then practise.</div></div>' +
      '<div class="actions two"><span></span><button class="btn p" data-a="llearnt">Practise it &#8594;</button></div>';
  }
  ACT.llearnt = function () { LAB.learnt = true; var st = LAB.cur.st, m = lab().m; if (!m[st.id]) m[st.id] = [0, 0]; save(); vLabGo(LAB.only); window.scrollTo(0, 0); };

  // A generated story: 17 sentences, every one in a different structure, with notes, questions, gap drill and retelling.
  function vLabStory(inCourse, seed) {
    var L = lab();
    if (seed === undefined) { seed = L.so + L.st; L.st++; save(); }
    var st = GR.story(seed);
    if (!inCourse && location.hash.indexOf("#lab") === 0) setHead("Story", "Every sentence uses a different structure", true);
    var ids = st.lines.map(function (l) { return l.d; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    var h = (inCourse ? '<div class="card"><span class="tag">Story break</span><div class="small muted">A short story using everything you are learning. Read it, listen, then retell it.</div></div>' : "") +
      '<div class="card"><h2>' + esc(st.t) + '</h2><div class="img" id="lsimg"><div class="none">Loading picture...</div></div>' +
      '<div class="btns">' + bSay(st.lines.map(function (l) { return GR.plain(l.s); }).join(" "), 0.95, "&#9654; Listen to the whole story") + bSay(st.lines.map(function (l) { return GR.plain(l.s); }).join(" "), 0.75, "Slow") + "</div>" +
      '<div class="small muted">Tap <b>Why?</b> to see the important point in each sentence.</div>' +
      st.lines.map(function (l) {
        var s0 = GR.byId[l.id] || {n: l.id, u: 0};
        return '<div class="sline"><span class="' + uClass(s0) + '">' + esc(s0.n) + "</span><div>" + lhl(l.s) + " " + bSay(GR.plain(l.s), 0.95, "&#9654;") +
          '<details><summary class="small">Why?</summary><div class="small">' + esc(l.why) + "</div></details></div></div>";
      }).join("") + "</div>";
    h += '<div class="card"><h2>1. Answer the questions</h2><div class="small muted">Answer out loud in a full sentence, using the same tense as the question.</div>' +
      st.qs.map(function (q) {
        return '<div class="say">' + esc(q[0]) + " " + bSay(q[0], 1, "&#9654;") + '</div><div class="rx"><div class="btns"><button class="btn sm p" data-a="sr" data-t="' + esc(q[1]) + '">&#127908; Answer</button>' +
          '<button class="btn sm" data-a="sshow" data-t="' + esc(q[1]) + '">Show answer</button></div><div class="out"></div></div>';
      }).join("") + "</div>";
    h += '<div class="card"><h2>2. Say it without looking</h2><div class="small muted">The structure is hidden. Say the whole sentence, then check.</div>' +
      st.lines.filter(function (l, i) { return i % 2 === 1 || i > 12; }).map(function (l) {
        var full = GR.plain(l.s);
        return '<div class="say">' + lgap(l.s) + '</div><div class="rx"><div class="btns"><button class="btn sm p" data-a="sr" data-t="' + esc(full) + '">&#127908; Say it</button>' +
          '<button class="btn sm" data-a="sshow" data-t="' + esc(full) + '">Show</button></div><div class="out"></div></div>';
      }).join("") + "</div>";
    h += '<div class="card"><h2>3. Retell the story</h2><div class="small muted">Look at the picture and tell the whole story in your own words (2-3 minutes). Then tell a similar story about YOUR life. The app shows which tenses it heard.</div>' +
      talkBox({save: "struct", title: "Story: " + st.t, task: "retell the story '" + st.t + "' using many different tenses and structures", want: ids}) + "</div>";
    h += '<div class="actions two"><a class="btn" href="#lab">Back to Practice</a><button class="btn p" data-a="' + (inCourse ? "lskip" : "lstory") + '">' + (inCourse ? "Continue &#8594;" : "Another story &#8594;") + "</button></div>";
    main.innerHTML = h;
    images(st.img, function (l) {
      var box = document.getElementById("lsimg"), it = l[seed % Math.max(1, l.length)];
      if (box) box.innerHTML = it ? '<img alt="" src="' + esc(it.src) + '"><a class="cap" target="_blank" rel="noopener" href="' + esc(it.link || "#") + '">' + esc(it.by) + "</a>" : '<div class="none">No picture found</div>';
    });
  }
  ACT.lstory = function () { vLabStory(false); window.scrollTo(0, 0); };

  // ---------- generic actions ----------
  ACT.say = function (el) { speak(el.getAttribute("data-t"), +el.getAttribute("data-r") || 1); };
  ACT.audio = function (el) { playUrl(el.getAttribute("data-u")); };
  ACT.yg = function (el) { ygMount(el.closest(".card").querySelector(".yg"), el.getAttribute("data-q"), false); };
  ACT.sr = function (el) {
    var t = el.getAttribute("data-t");
    srStart(el, el.closest(".rx").querySelector(".out"), {}, function (said, s, out) {
      if (!said) return;
      var c = compare(t, said);
      out.innerHTML += "<div>" + c.html + "</div><div>" + verdict(c.pct) + "</div>";
    });
  };
  ACT.rec = function (el) {
    var kind = el.getAttribute("data-save"), title = el.getAttribute("data-title");
    recToggle(el, el.closest(".rx").querySelector(".out"), kind ? function (blob, secs) { recSave(kind, title, blob, secs); } : null);
  };
  ACT.done = function (el) { S.done[VIEW + ":" + el.getAttribute("data-id")] = 1; save(); location.hash = "#today"; };
  main.addEventListener("click", function (e) {
    var el = e.target.closest("[data-a]");
    if (!el) return;
    var f = ACT[el.getAttribute("data-a")];
    if (f) { if (el.tagName === "A") e.preventDefault(); f(el, e); }
  });

  // ---------- install as an app ----------
  var installEvt = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); installEvt = e;
    if ((location.hash || "#today").indexOf("#today") === 0) vToday();
  });
  window.addEventListener("appinstalled", function () { installEvt = null; toast("Fluent is installed"); if ((location.hash || "#today").indexOf("#today") === 0) vToday(); });
  ACT.install = function () {
    if (!installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.then(function () { installEvt = null; vToday(); });
  };

  // ---------- router ----------
  function route() {
    stopBlock(); stopMedia(); BOX = {};
    var h = decodeURIComponent(location.hash.slice(1)) || "today", parts = h.split("/"), r = parts[0];
    var tab = {today: "today", b: "today", day: "today", words: "words", w: "words", add: "words", plan: "plan", progress: "progress", lab: "lab"}[r] || "today";
    Array.prototype.forEach.call(document.querySelectorAll("nav a"), function (a) { a.classList.toggle("on", a.getAttribute("data-t") === tab); });
    window.scrollTo(0, 0);
    if (r === "day") { VIEW = Math.max(0, Math.min(DAYS - 1, +parts[1] || 0)); location.replace("#today"); return; }
    if (r === "b") {
      var id = parts[1], B = BL[id];
      if (id === "review") { location.replace("#b/words/review"); return; }
    if (!B) { location.replace("#today"); return; }
      var di = dayInfo(VIEW);
      setHead(B.n, "Week " + di.week + " - Day " + di.dow, true);
      startBlock(id);
      ({words: vWords, struct: vStruct, sound: vSound, story: vStory, talk: vTalk})[id](parts[2]);
      return;
    }
    if (r === "lab") {
      startBlock("lab");
      if (parts[1] === "go") return vLabGo();
      if (parts[1] === "s" && GR.byId[parts[2]]) return vLabGo(parts[2]);
      if (parts[1] === "story") return vLabStory(false);
      return vLab();
    }
    if (r === "w") return vWord(parts.slice(1).join("/"));
    if (r === "add") return vAdd();
    if (r === "words") return vWordList();
    if (r === "plan") return vPlan();
    if (r === "progress") return vProgress();
    vToday();
  }
  window.addEventListener("hashchange", route);
  route();
  window.__fluent = {tenses: tenses, words: WORDS, queue: QUEUE, S: S, norm: norm};

  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () {});
})();
