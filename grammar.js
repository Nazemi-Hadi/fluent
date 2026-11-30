// Fluent - grammar engine: endless sentences in every tense and structure, plus generated stories.
// Pure functions, no DOM. Persian text is \u-escaped by tools/ascii.py (source must stay ASCII).
(function () {
  "use strict";
  var G = {};

  // ---------- random ----------
  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function one(r, a) { return a[Math.floor(r() * a.length)]; }
  G.rng = rng; G.one = one;

  // ---------- verbs ----------
  var IRR = {};
  ("be:was:been|become:became:become|begin:began:begun|break:broke:broken|bring:brought:brought|build:built:built|buy:bought:bought|" +
   "catch:caught:caught|choose:chose:chosen|come:came:come|cost:cost:cost|cut:cut:cut|do:did:done|draw:drew:drawn|drink:drank:drunk|" +
   "drive:drove:driven|eat:ate:eaten|fall:fell:fallen|feel:felt:felt|feed:fed:fed|fight:fought:fought|find:found:found|fly:flew:flown|" +
   "forget:forgot:forgotten|get:got:got|give:gave:given|go:went:gone|grow:grew:grown|have:had:had|hear:heard:heard|hold:held:held|" +
   "keep:kept:kept|know:knew:known|leave:left:left|lend:lent:lent|lose:lost:lost|make:made:made|mean:meant:meant|meet:met:met|pay:paid:paid|" +
   "put:put:put|read:read:read|ride:rode:ridden|ring:rang:rung|run:ran:run|say:said:said|see:saw:seen|sell:sold:sold|send:sent:sent|" +
   "set:set:set|shut:shut:shut|sing:sang:sung|sit:sat:sat|sleep:slept:slept|speak:spoke:spoken|spend:spent:spent|stand:stood:stood|" +
   "steal:stole:stolen|swim:swam:swum|take:took:taken|teach:taught:taught|tell:told:told|think:thought:thought|throw:threw:thrown|" +
   "understand:understood:understood|wake:woke:woken|wear:wore:worn|win:won:won|write:wrote:written|hide:hid:hidden|let:let:let|" +
   "hit:hit:hit|freeze:froze:frozen|lay:laid:laid|panic:panicked:panicked|hurt:hurt:hurt|forgive:forgave:forgiven|lead:led:led|light:lit:lit|bite:bit:bitten|beat:beat:beaten|upset:upset:upset").split("|").forEach(function (v) {
    var p = v.split(":"); IRR[p[0]] = [p[1], p[2]];
  });
  var DBL = {};
  "unplug plug stop plan drop chat shop jog travel cancel regret prefer admit fit rob hug beg skip trip grab swim run sit get put cut set begin win forget hit let upset chop step stir jam nod".split(" ").forEach(function (w) { DBL[w] = 1; });
  function ingF(b) {
    if (b === "be") return "being";
    if (b === "panic") return "panicking";
    if (/ie$/.test(b)) return b.slice(0, -2) + "ying";
    if (/e$/.test(b) && !/(ee|ye|oe)$/.test(b)) return b.slice(0, -1) + "ing";
    if (DBL[b]) return b + b.slice(-1) + "ing";
    return b + "ing";
  }
  function edF(b) {
    if (/e$/.test(b)) return b + "d";
    if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ied";
    if (DBL[b]) return b + b.slice(-1) + "ed";
    return b + "ed";
  }
  function s3F(b) {
    if (b === "have") return "has";
    if (b === "be") return "is";
    if (/(s|x|z|ch|sh|o)$/.test(b)) return b + "es";
    if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ies";
    return b + "s";
  }
  var VMEM = {};
  function V(base) {
    if (VMEM[base]) return VMEM[base];
    var sp = base.indexOf(" "), h = sp < 0 ? base : base.slice(0, sp), tail = sp < 0 ? "" : base.slice(sp);
    var ir = IRR[h];
    var v = {b: base, h: h, s3: s3F(h) + tail, past: (ir ? ir[0] : edF(h)) + tail, pp: (ir ? ir[1] : edF(h)) + tail, ing: ingF(h) + tail};
    VMEM[base] = v;
    return v;
  }
  G.V = V;

  // base|flags|objects  (h habit, a activity in progress, e one-off event; obj~ = not passive, obj+ = plural)
  var LEX = ("cook|hae|dinner;a big breakfast;pasta for everyone\n" +
    "clean|hae|the kitchen;{pos} room;the windows+\n" +
    "read|hae|the news;a novel;the instructions+\n" +
    "write|hae|emails+;a report;a long message\n" +
    "watch|hae|the football;a documentary;the news\n" +
    "play|ha|football~;the piano~;chess~\n" +
    "drive|hae|to work~;the kids to school~\n" +
    "fix|ae|the bike;the washing machine;the leak\n" +
    "paint|ae|the fence;the living room;a portrait\n" +
    "learn|ha|Spanish;to play the guitar~;to cook~\n" +
    "study|ha|for the exam~;maths~;law~\n" +
    "visit|he|{pos} grandparents+;the museum;Edinburgh~\n" +
    "call|he|the bank;{pos} mum;the landlord\n" +
    "buy|e|a new phone;the tickets+;some flowers+\n" +
    "sell|e|the old car;{pos} bike;the house\n" +
    "lose|e|{pos} keys+;{pos} wallet;the receipt\n" +
    "find|e|a cheap flat;{pos} keys+;a great cafe\n" +
    "finish|e|the report;the project;{pos} homework\n" +
    "start|e|a new job;the course\n" +
    "miss|e|the bus;the last train;the meeting\n" +
    "meet|e|an old friend~;the new manager;{pos} new neighbours+\n" +
    "send|e|the invoice;a parcel;the documents+\n" +
    "book|e|a table for four;the flights+;a taxi\n" +
    "order|e|a pizza;new glasses+;a takeaway\n" +
    "bake|hae|a cake;bread;cookies+\n" +
    "run|ha|five kilometres~;along the river~\n" +
    "swim|ha|in the sea~;twenty lengths~\n" +
    "walk|hae|the dog;to the station~;home~\n" +
    "wash|hae|the car;the dishes+;{pos} clothes+\n" +
    "tidy|hae|{pos} desk;the garage;the living room\n" +
    "repair|ae|the roof;the old radio;the fence\n" +
    "build|ae|a shed;a website;a garden wall\n" +
    "plan|ae|the trip;a surprise party;the wedding\n" +
    "organise|ae|a meeting;the files+;a charity event\n" +
    "prepare|hae|a presentation;lunch;the documents+\n" +
    "answer|he|the phone;{pos} emails+;the question\n" +
    "check|he|{pos} emails+;the figures+;the timetable\n" +
    "open|e|the window;a bank account;the shop\n" +
    "forget|e|{pos} password;the address;{pos} umbrella\n" +
    "break|e|{pos} phone;a glass;the window\n" +
    "take|he|photos+;the bus to work~;a taxi~\n" +
    "make|hae|a cake;a phone call;dinner\n" +
    "do|hae|the shopping;the laundry;{pos} homework\n" +
    "give|e|a presentation;a talk at the conference\n" +
    "teach|ha|English~;a yoga class\n" +
    "grow|ha|tomatoes+;vegetables+;herbs+\n" +
    "move|e|house~;to Glasgow~;the furniture\n" +
    "change|e|jobs~;the tyre;the password\n" +
    "rent|e|a flat;a car;a bike\n" +
    "borrow|e|some money;a book from the library;{pos} dad's car\n" +
    "sing|ha|in a choir~;a song\n" +
    "email|he|the client;the landlord;{pos} tutor\n" +
    "translate|ae|the letter;the documents+;the website\n" +
    "cut|hae|the grass;the cake\n" +
    "feed|he|the cat;the birds+\n" +
    "catch|e|the early train;a cold~\n" +
    "bring|e|snacks+;the keys+;a bottle of wine\n" +
    "hire|e|a plumber;a van;a new designer\n" +
    "record|ae|a podcast;a video;a song\n" +
    "install|ae|the new software;a dishwasher\n" +
    "decorate|ae|the hall;the Christmas tree\n" +
    "iron|hae|{pos} shirts+\n" +
    "water|he|the plants+\n" +
    "pay|he|the rent;the bills+;the electricity bill\n" +
    "spend|e|the weekend in the Highlands~;too much money~\n" +
    "eat|he|breakfast~;a sandwich;lunch at {pos} desk~\n" +
    "drink|h|coffee~;green tea~\n" +
    "wear|h|a suit~;{pos} glasses~\n" +
    "practise|ha|the piano~;{pos} speech;English~\n" +
    "revise|a|for the exam~;{pos} notes+\n" +
    "apply|e|for a new job~;for a visa~\n" +
    "wait|a|for the bus~;for the doctor~\n" +
    "work|ha|in the garden~;on a new project~;late~\n" +
    "travel|ha|around Scotland~;to work by train~\n" +
    "cycle|ha|to work~;along the canal~\n" +
    "listen|ha|to a podcast~;to the radio~\n" +
    "look|a|for a new flat~;after {pos} little brother~\n" +
    "explain|e|the problem;the new rules+\n" +
    "sign|e|the contract;the documents+\n" +
    "win|e|the match;a prize;the competition\n" +
    "renovate|ae|the kitchen;an old cottage\n" +
    "serve|ha|dinner;the customers+\n" +
    "park|he|the car\n" +
    "charge|he|{pos} phone\n" +
    "pack|ae|{pos} suitcase;the boxes+\n" +
    "recycle|h|the bottles+;old newspapers+\n" +
    "reply|e|to the email~;to the message~\n" +
    "deliver|hae|the parcels+;the post").split("\n").map(function (l) {
    var p = l.split("|");
    return {v: V(p[0]), f: p[1], o: p[2].split(";")};
  });
  var PASV = {clean: 1, write: 1, deliver: 1, paint: 1, repair: 1, fix: 1, build: 1, sell: 1, send: 1, book: 1, wash: 1, cut: 1, serve: 1,
    translate: 1, install: 1, decorate: 1, check: 1, pay: 1, organise: 1, prepare: 1, explain: 1, sign: 1, renovate: 1, cook: 1, tidy: 1, iron: 1, water: 1, order: 1, plan: 1, open: 1, finish: 1};
  function pickVerb(r, flag, passive) {
    for (var t = 0; t < 80; t++) {
      var e = one(r, LEX);
      if (flag && e.f.indexOf(flag) < 0) continue;
      if (passive && !PASV[e.v.b]) continue;
      var os = passive ? e.o.filter(function (o) { return o.slice(-1) !== "~" && o.indexOf("{pos}") < 0; }) : e.o;
      if (!os.length) continue;
      var o = one(r, os);
      return {v: e.v, o: o.replace(/[~+]$/, ""), pl: o.slice(-1) === "+", np: o.slice(-1) === "~"};
    }
    return {v: V("cook"), o: "dinner", pl: false};
  }

  // ---------- people ----------
  var PRON = {
    I: {s: "I", o: "me", pos: "my", self: "myself", p: 1, n: 1}, you: {s: "you", o: "you", pos: "your", p: 2, n: 2},
    he: {s: "he", o: "him", pos: "his", p: 3, n: 1}, she: {s: "she", o: "her", pos: "her", p: 3, n: 1},
    we: {s: "we", o: "us", pos: "our", p: 1, n: 2}, they: {s: "they", o: "them", pos: "their", p: 3, n: 2},
    it: {s: "it", o: "it", pos: "its", p: 3, n: 1}
  };
  function pron(k) { var P = PRON[k]; return {s: P.s, sp: P.s, o: P.o, pos: P.pos, p: P.p, n: P.n, pr: k}; }
  var PEOPLE = [["Sara", "she"], ["Tom", "he"], ["Reza", "he"], ["Emma", "she"], ["Hamid", "he"], ["Lucy", "she"], ["Darius", "he"],
    ["Fiona", "she"], ["Callum", "he"], ["Mina", "she"], ["Ben", "he"], ["Leila", "she"], ["Ryan", "he"], ["Aisha", "she"],
    ["my sister", "she"], ["my brother", "he"], ["our neighbours", "they"], ["my parents", "they"], ["my flatmate", "he"],
    ["the manager", "she"], ["Kate and Ben", "they"], ["my colleagues", "they"]];
  var NAMES = PEOPLE.slice(0, 14);
  function person(nm, pr) { var P = PRON[pr]; return {s: nm, sp: P.s, o: P.o, pos: P.pos, p: 3, n: P.n, pr: pr}; }
  function pickSub(r, noI) {
    if (r() < 0.5) { var ks = noI ? ["you", "he", "she", "we", "they"] : ["I", "you", "he", "she", "we", "they"]; return pron(one(r, ks)); }
    var p = one(r, PEOPLE); return person(p[0], p[1]);
  }
  function pickName(r) { var p = one(r, NAMES); return person(p[0], p[1]); }
  function info(sub) {
    var s3 = sub.p === 3 && sub.n === 1, I = sub.p === 1 && sub.n === 1;
    return {s3: s3, I: I, BEp: I ? "am" : s3 ? "is" : "are", BEs: (I || s3) ? "was" : "were", HAVE: s3 ? "has" : "have", DO: s3 ? "does" : "do"};
  }
  function fill(str, sub) {
    var i = info(pron(sub.pr || "they"));
    return String(str).replace(/\{pos\}/g, sub.pos).replace(/\{o\}/g, sub.o).replace(/\{sp\}/g, sub.sp)
      .replace(/\{was\}/g, i.BEs).replace(/\{is\}/g, i.BEp).replace(/\{N\}/g, sub.s);
  }
  function cap(s) {
    var m = /^([\["\s]*)(.)/.exec(s);
    return m ? m[1] + m[2].toUpperCase() + s.slice(m[0].length) : s;
  }
  function fin(s) {
    s = cap(s.replace(/ +/g, " ").replace(/ ([,.?!])/g, "$1").trim());
    return /[.?!"]$/.test(s) ? s : s + ".";
  }
  function plain(s) { return String(s).replace(/[\[\]]/g, ""); }
  G.plain = plain;

  // ---------- conjugation ----------
  var NEG = {am: "am not", is: "isn't", are: "aren't", was: "wasn't", were: "weren't", have: "haven't", has: "hasn't", had: "hadn't",
    "do": "don't", does: "doesn't", did: "didn't", will: "won't", would: "wouldn't", can: "can't", could: "couldn't", should: "shouldn't",
    must: "mustn't", might: "might not", may: "may not"};
  function chain(sub, v, T, F) {
    var i = info(sub), be = v.b === "be";
    switch (T) {
      case "pres": if (be) return [i.BEp]; return F === "aff" ? [i.s3 ? v.s3 : v.b] : [i.DO, v.b];
      case "ps": if (be) return [i.BEs]; return F === "aff" ? [v.past] : ["did", v.b];
      case "ps2": if (be) return ["were"]; return F === "aff" ? [v.past] : ["did", v.b];
      case "presc": return [i.BEp, v.ing];
      case "pc": return [i.BEs, v.ing];
      case "prp": return [i.HAVE, v.pp];
      case "prpc": return [i.HAVE, "been", v.ing];
      case "pp": return ["had", v.pp];
      case "ppc": return ["had", "been", v.ing];
      case "will": return ["will", v.b];
      case "fc": return ["will", "be", v.ing];
      case "fp": return ["will", "have", v.pp];
      case "fpc": return ["will", "have", "been", v.ing];
      case "gt": return [i.BEp, "going to " + v.b];
      case "wgt": return [i.BEs, "going to " + v.b];
      case "about": return [i.BEp, "about to " + v.b];
      case "wabout": return [i.BEs, "about to " + v.b];
      case "supp": return [i.BEs, "supposed to " + v.b];
      case "ut": return F === "aff" ? ["used to " + v.b] : ["did", "use to " + v.b];
      case "ht": return F === "aff" ? [(i.s3 ? "has" : "have") + " to " + v.b] : [i.DO, "have to " + v.b];
      case "hdt": return F === "aff" ? ["had to " + v.b] : ["did", "have to " + v.b];
      case "ba": return ["will", "be able to " + v.b];
      case "wd": return ["would", v.b];
      case "wdp": return ["would", "have", v.pp];
      case "beut": return [i.BEp, "used to " + v.ing];
      case "getut": return [i.BEp, "getting used to " + v.ing];
    }
    if (T.indexOf("m:") === 0) return [T.slice(2), v.b];
    if (T.indexOf("mp:") === 0) return [T.slice(3), "have", v.pp];
    return [v.b];
  }
  // Passive chain: be in the tense + past participle
  function pchain(sub, v, T, F) {
    var i = info(sub);
    switch (T) {
      case "pres": return [i.BEp, v.pp];
      case "ps": return [i.BEs, v.pp];
      case "presc": return [i.BEp, "being", v.pp];
      case "pc": return [i.BEs, "being", v.pp];
      case "prp": return [i.HAVE, "been", v.pp];
      case "pp": return ["had", "been", v.pp];
      case "will": return ["will", "be", v.pp];
      case "fp": return ["will", "have", "been", v.pp];
      case "gt": return [i.BEp, "going to be " + v.pp];
    }
    if (T.indexOf("m:") === 0) return [T.slice(2), "be", v.pp];
    if (T.indexOf("mp:") === 0) return [T.slice(3), "have", "been", v.pp];
    return [i.BEp, v.pp];
  }
  // Build a clause. Returns bracketed text: the verb phrase is inside [ ].
  function clause(sub, ch, F, rest, opt) {
    opt = opt || {};
    ch = ch.slice();
    var subj = opt.subj || sub.s, adv = opt.adv ? " " + opt.adv : "";
    if (F === "neg") {
      if (ch[0] === "am" && sub.s === "I") { subj = "I'm"; ch[0] = "not"; }
      else ch[0] = NEG[ch[0]] || ch[0] + " not";
    }
    rest = rest ? " " + rest : "";
    if (F === "q") {
      var aux = ch.shift();
      return "[" + aux + "] " + subj + " [" + (opt.adv ? opt.adv + " " : "") + ch.join(" ") + "]" + rest;
    }
    return subj + " [" + ch[0] + adv + (ch.length > 1 ? " " + ch.slice(1).join(" ") : "") + "]" + rest;
  }
  function vp(sub, v, T, F) { return chain(sub, v, T, F).join(" "); }

  // ---------- time expressions ----------
  var TIME = {
    pres: ["every morning", "every weekend", "twice a week", "on Sundays", "after work", "most evenings", "once a month"],
    presc: ["right now", "at the moment", "today", "this week"],
    ps: ["yesterday", "last night", "two days ago", "last weekend", "last month", "an hour ago", "on Monday"],
    pc: ["at eight o'clock last night", "at this time yesterday", "when the phone rang", "when the lights went out", "when the doorbell rang"],
    pp: ["before the guests arrived", "by the time the taxi came", "before the meeting started", "by the end of last year", "when the manager called"],
    ppc: ["for two hours when the power went off", "for months before the exam", "all morning before the guests arrived", "for ages when the manager finally called"],
    prp: ["this week", "today", "recently"],
    prpc: ["for two hours", "since this morning", "all day", "for weeks", "since eight o'clock", "lately"],
    will: ["tomorrow", "next week", "later", "on Friday", "soon"],
    gt: ["tomorrow", "this weekend", "next month", "tonight", "after lunch"],
    presF: ["tomorrow", "on Friday", "tonight", "next weekend", "at six o'clock this evening"],
    fc: ["at this time tomorrow", "at nine o'clock tonight", "all day on Saturday", "this time next week"],
    fp: ["by Friday", "by the end of the month", "by tonight", "by the time the guests arrive", "before lunch"],
    fpc: ["for two hours by the time the guests arrive", "for a whole year by next June", "for three hours by lunchtime"],
    ut: ["when {sp} {was} younger", "at university", "before {sp} moved to Glasgow", "in {pos} twenties"],
    wd: ["Every summer,", "When {sp} {was} younger,", "On Sunday mornings,", "In those days,"]
  };
  // strong markers for "choose the right form" (only one form fits)
  var CHT = {
    pres: ["every morning", "on Sundays", "twice a week", "most evenings"], presc: ["right now", "at the moment"],
    ps: ["yesterday", "last night", "two days ago", "last weekend", "an hour ago"], pc: ["at eight o'clock last night", "at this time yesterday", "when the phone rang"],
    pp: ["by the time the taxi came", "already by the time the guests arrived"], ppc: ["for two hours when the power went off", "for ages when the manager finally called"],
    prp: ["twice so far this week", "three times since Monday"], prpc: ["for two hours now", "since this morning"],
    will: ["tomorrow", "next week"], fc: ["at this time tomorrow", "this time next week"], fp: ["by next Friday", "by the end of next month"],
    fpc: ["for a whole year by next June", "for three hours by lunchtime tomorrow"]
  };
  var DIST = {pres: ["pc", "pp", "fp"], presc: ["ps", "pp", "prp"], ps: ["prp", "presc", "fp"], pc: ["pres", "prp", "fc"], pp: ["pres", "presc", "will"],
    ppc: ["pres", "presc", "fpc"], prp: ["pc", "pres", "will"], prpc: ["ps", "pres", "will"], will: ["ps", "prp", "pc"], fc: ["ps", "prp", "pp"],
    fp: ["ps", "pc", "prp"], fpc: ["ps", "pres", "prp"]};
  var NEED = {pres: "h", presc: "a", ps: "", pc: "a", pp: "e", ppc: "a", prp: "e", prpc: "a", will: "e", fc: "a", fp: "e", fpc: "a", gt: "e",
    presF: "e", ut: "h", wd: "h", about: "e", wgt: "e", supp: "e"};
  function shuffle(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // A full item for one of the 12 tenses (aff + neg + question + "choose" options)
  function tenseItem(T, r, opts) {
    opts = opts || {};
    var sub = opts.sub || pickSub(r), pv = pickVerb(r, opts.flag !== undefined ? opts.flag : NEED[T]), obj = fill(pv.o, sub);
    var TT = T === "presF" ? "presc" : T;
    var tm = fill(one(r, TIME[T]), sub), adv = "";
    if (T === "prp") { var k = r(); if (k < 0.35) { adv = "just"; tm = ""; } else if (k < 0.7) { adv = "already"; tm = ""; } }
    var tmN = T === "prp" ? "yet" : T === "prpc" ? one(r, ["lately", "recently"]) : tm, tmQ = T === "prp" ? "yet" : tm;
    var F = opts.F || (r() < 0.6 ? "aff" : r() < 0.5 ? "neg" : "q");
    if ((T === "fpc" || T === "ppc" || T === "fc" || T === "fp") && F === "neg") F = "aff";
    function mk(f) {
      var t = f === "aff" ? tm : f === "neg" ? tmN : tmQ;
      if (T === "wd") return fin(t + " " + clause(sub, chain(sub, pv.v, "wd", "aff"), "aff", obj));
      return fin(clause(sub, chain(sub, pv.v, TT, f), f, obj + (t ? " " + t : ""), {adv: f === "aff" ? adv : ""}) + (f === "q" ? "?" : ""));
    }
    var it = {s: mk(F), F: F, hint: pv.v.b, aff: mk("aff"), neg: T === "wd" ? "" : mk("neg"), q: T === "wd" ? "" : mk("q")};
    if (CHT[T] && opts.choose !== false) {
      var ct = one(r, CHT[T]), ds = DIST[T];
      var ctm = ct.indexOf("already ") === 0 ? ct.slice(8) : ct;
      var right = vp(sub, pv.v, T, "aff");
      if (ct.indexOf("already ") === 0) right = "had already " + pv.v.pp;
      var opsList = [[right, 1]].concat(ds.map(function (d) { return [vp(sub, pv.v, d, "aff"), 0]; }));
      it.ch = {s: fin(sub.s + " _____ (" + pv.v.b + ") " + obj + " " + ctm), opts: shuffle(r, opsList), full: fin(sub.s + " [" + right + "] " + obj + " " + ctm)};
    }
    return it;
  }
  G.tenseItem = tenseItem;

  // ---------- lists for special structures ----------
  // conditions: c = condition [verb, rest], r = result [verb, rest]; cs/rs = fixed subjects; cn/rn = negative; k = allowed types
  var PAIRS = [
    {c: ["leave", "now"], r: ["catch", "the train"], k: "12"}, {c: ["miss", "the last bus"], r: ["have", "to get a taxi"], k: "123"},
    {c: ["save", "enough money"], r: ["buy", "a flat in the city centre"], k: "123"}, {c: ["get", "the job"], r: ["move", "to London"], k: "123"},
    {c: ["study", "harder"], r: ["pass", "the exam"], k: "123"}, {c: ["have", "more free time"], r: ["learn", "to play the guitar"], k: "123"},
    {c: ["go", "to bed earlier"], r: ["feel", "less tired in the morning"], k: "123"}, {c: ["take", "an umbrella"], r: ["get", "wet"], rn: 1, k: "123"},
    {c: ["set", "an alarm"], r: ["oversleep", ""], rn: 1, k: "123"}, {c: ["check", "the map"], r: ["get", "lost"], rn: 1, k: "123"},
    {c: ["book", "the tickets early"], r: ["pay", "so much"], rn: 1, k: "123"}, {c: ["speak", "to the manager"], r: ["sort", "the problem out"], k: "123"},
    {c: ["ask", "for help"], r: ["finish", "the project on time"], k: "123"}, {c: ["practise", "every day"], r: ["speak", "English more fluently"], k: "123"},
    {c: ["have", "a car"], r: ["drive", "to the Highlands at weekends"], k: "23"}, {c: ["win", "the lottery"], r: ["travel", "around the world"], k: "23"},
    {c: ["leave", "earlier"], r: ["be", "late for the interview"], rn: 1, k: "123"}, {c: ["call", "the plumber"], r: ["fix", "the leak"], rs: "he", k: "123"},
    {c: ["send", "the form today"], r: ["get", "a reply quickly"], k: "123"}, {c: ["join", "a gym"], r: ["get", "fitter"], k: "123"},
    {c: ["wear", "a warm coat"], r: ["catch", "a cold"], rn: 1, k: "123"}, {c: ["read", "the instructions"], r: ["break", "the machine"], rn: 1, k: "123"},
    {c: ["be", "rich"], r: ["buy", "a house by the sea"], k: "23"}, {c: ["have", "time"], r: ["visit", "the new museum"], k: "123"},
    {c: ["finish", "work early"], r: ["come", "to the party"], k: "123"}, {c: ["be", "open"], cs: "the shop", r: ["buy", "some milk"], k: "123"},
    {c: ["be", "late"], cs: "the train", r: ["miss", "the meeting"], k: "123"}, {c: ["be", "sunny"], cs: "it", r: ["go", "to the beach"], k: "123"},
    {c: ["take", "the job in Edinburgh"], r: ["have", "to move"], k: "123"}, {c: ["learn", "to cook"], r: ["save", "a lot of money on takeaways"], k: "123"},
    {c: ["drive", "more carefully"], r: ["have", "the accident"], rn: 1, k: "3"}, {c: ["tell", "the truth"], r: ["be", "in trouble"], rn: 1, k: "123"},
    {c: ["go", "to the doctor"], r: ["feel", "better"], k: "123"}, {c: ["turn", "the heating down"], r: ["save", "money on bills"], k: "123"},
    {c: ["wake", "up earlier"], r: ["have", "time for breakfast"], k: "123"}, {c: ["charge", "the phone"], r: ["run", "out of battery"], rn: 1, k: "123"},
    {c: ["revise", "properly"], r: ["fail", "the test"], rn: 1, k: "123"}, {c: ["get", "a pay rise"], r: ["buy", "a new car"], k: "123"},
    {c: ["move", "to the countryside"], r: ["grow", "vegetables"], k: "23"}, {c: ["speak", "Spanish"], r: ["get", "a job in Madrid"], k: "23"},
    {c: ["have", "a bigger flat"], r: ["invite", "friends for dinner more often"], k: "23"}, {c: ["know", "the way"], r: ["drive", "there"], k: "23"},
    {c: ["rain", "at the weekend"], cs: "it", r: ["cancel", "the picnic"], k: "123"}, {c: ["listen", "to the advice"], r: ["make", "that mistake"], rn: 1, k: "23"}
  ];
  var MIXED = [
    {c: ["study", "medicine"], r: ["be", "a doctor now"]}, {c: ["sell", "the house"], r: ["have", "more money now"]},
    {c: ["learn", "English as a child"], r: ["speak", "it perfectly now"]}, {c: ["take", "the job in London"], r: ["live", "in London now"]},
    {c: ["go", "to bed earlier"], r: ["feel", "so tired now"], rn: 1}, {c: ["eat", "breakfast"], r: ["be", "hungry now"], rn: 1},
    {c: ["buy", "that flat"], r: ["own", "a home now"]}, {c: ["miss", "the flight"], cn: 1, r: ["be", "on holiday now"]},
    {c: ["lose", "the keys"], cn: 1, r: ["be", "inside now"]}, {c: ["save", "some money"], r: ["be", "in debt now"], rn: 1},
    {c: ["listen", "to the doctor"], r: ["be", "in hospital now"], rn: 1}, {c: ["accept", "the offer"], r: ["work", "for a big company now"]},
    {c: ["move", "to Scotland"], cn: 1, r: ["know", "so many great people now"], rn: 1}, {c: ["break", "my leg"], cn: 1, r: ["be", "at the match now"]}
  ];
  var ZERO = [
    "If you [heat] ice, it [melts].", "If you [mix] red and blue, you [get] purple.", "If plants [don't get] enough water, they [die].",
    "When water [reaches] 100 degrees, it [boils].", "If you [press] this button, the machine [stops].", "If I [drink] coffee late, I [can't] sleep.",
    "If it [rains] in Glasgow, the streets [get] wet very quickly.", "If you [don't pay] the bill, the company [cuts] the electricity off.",
    "When the sun [goes] down, it [gets] cold in the desert.", "If you [leave] milk out of the fridge, it [goes] off.",
    "If I [eat] too much at lunch, I [feel] sleepy all afternoon.", "When you [drop] a glass on a stone floor, it [breaks].",
    "If you [study] a little every day, you [remember] much more.", "If the bus [is] late, I [walk] to work.",
    "When my phone battery [is] low, the screen [gets] darker.", "If you [don't sleep] enough, you [make] more mistakes.",
    "If people [exercise] regularly, they usually [live] longer.", "When the kettle [boils], it [switches] itself off.",
    "If you [freeze] water, it [turns] into ice.", "If you [park] here, you [get] a fine."
  ];
  var WISHP = [["have", "more free time"], ["live", "closer to the sea"], ["know", "how to fix cars"], ["can", "speak Italian"], ["be", "taller"],
    ["have", "a garden"], ["speak", "French"], ["be", "on holiday"], ["have", "a bigger kitchen"], ["know", "more people in Glasgow"],
    ["earn", "a bit more money"], ["can", "drive"], ["be", "better at maths"], ["live", "nearer the city centre"]];
  var WISHPP = [["study", "harder at school"], ["take", "more photos on holiday"], ["listen", "to {pos} parents"], ["buy", "that flat"],
    ["say", "sorry"], ["go", "to the concert"], ["learn", "to swim as a child"], ["start", "saving money earlier"], ["book", "the hotel earlier"],
    ["bring", "a warmer coat"], ["tell", "the truth"], ["accept", "that job offer"], ["spend", "more time with {pos} grandparents"]];
  var WISHWD = ["the neighbours [would stop] making so much noise", "it [would stop] raining", "the bus [would come]", "my flatmate [would do] the washing-up",
    "people [wouldn't drop] litter in the park", "you [would listen] to me for once", "the shop [would open] earlier on Sundays",
    "my boss [would give] me more feedback", "the train [wouldn't keep] breaking down", "my brother [would call] more often"];
  var MUSTNT = [["You [mustn't use] your phone while you're driving.", "You [don't have to wear] a suit - the office is casual."],
    ["You [mustn't smoke] inside the building.", "You [don't have to book] - you can just turn up."],
    ["Visitors [mustn't feed] the animals.", "You [don't have to pay] - entry is free for children."],
    ["You [mustn't park] in front of the fire exit.", "You [don't have to come] if you're busy."],
    ["Students [mustn't talk] during the exam.", "We [don't have to get] up early tomorrow - it's Saturday."],
    ["You [mustn't touch] the paintings.", "You [don't have to bring] anything - we've got plenty of food."],
    ["You [mustn't tell] anyone - it's a secret.", "You [don't have to print] the ticket - it's on your phone."]];
  var DED = [
    ["{N} isn't answering the phone.", "{sp} [must have gone] to bed early."], ["The ground is wet.", "it [must have rained] last night."],
    ["{N} looks really happy.", "{sp} [must have passed] the exam."], ["The lights are off at {N}'s house.", "{sp} [can't have come] home yet."],
    ["{N} didn't reply to my message.", "{sp} [might not have seen] it."], ["The door was open when we got back.", "someone [must have left] it unlocked."],
    ["I can't find my keys.", "I [might have left] them at work."], ["{N} knows about the party.", "someone [must have told] {o}."],
    ["{N} wasn't at the meeting.", "{sp} [might have been] ill."], ["The cake has gone.", "the kids [must have eaten] it."],
    ["{N} was really quiet at dinner.", "{sp} [could have had] a bad day at work."], ["There's a parcel on the doorstep.", "the courier [must have come] while we were out."],
    ["{N} is still at the airport.", "{pos} flight [must have been] delayed."], ["{N} speaks perfect Spanish.", "{sp} [must have lived] in Spain."],
    ["The window is broken.", "a ball [might have hit] it."], ["{N} got lost on the way here.", "{sp} [can't have checked] the map."]];
  var REL = [
    "The woman [who lives] next door is a nurse.", "That's the cafe [where we met] for the first time.", "I've lost the book [that you lent] me.",
    "The man [whose car was stolen] called the police.", "Glasgow, [which is] the biggest city in Scotland, has a great music scene.",
    "My brother, [who works] in London, is visiting next week.", "Is this the bus [that goes] to the city centre?",
    "The film [we watched] last night was brilliant.", "I'll never forget the day [when I arrived] in the UK.",
    "She's the teacher [who helped] me most at school.", "The flat [we're renting] is quite small.", "The reason [why I called] is to ask about Friday.",
    "Edinburgh, [where my sister lives], is beautiful in summer.", "The people [I work with] are really friendly.",
    "He told me something [that surprised] me.", "The restaurant [which opened] last month is already fully booked.",
    "My neighbour, [whose dog barks] all night, has finally moved.", "Anyone [who wants] a ticket should email me.",
    "The town [where I grew up] has changed a lot.", "That's the man [I was telling you about].", "The jacket [I bought] yesterday was half price.",
    "The children, [who were] very tired, fell asleep in the car.", "Is there anything [I can do] to help?", "The house [that we wanted] was already sold."];
  var GER = ["enjoy", "avoid", "finish", "don't mind", "suggest", "keep", "consider", "can't stand", "give up", "look forward to", "be good at", "be interested in", "spend an hour"];
  var INF = ["decide", "want", "hope", "plan", "agree", "refuse", "manage", "promise", "offer", "forget", "need", "would like", "can't afford"];
  var GI = [
    ["I [stopped drinking] coffee last year.", "stop + -ing = you quit the activity."], ["On the way home, I [stopped to buy] some milk.", "stop + to = you stop one thing in order to do another."],
    ["I [remember meeting] her at a party years ago.", "remember + -ing = a memory of the past."], ["Please [remember to lock] the door when you leave.", "remember + to = don't forget a duty (future)."],
    ["I'll never [forget seeing] the Northern Lights.", "forget + -ing = a past memory you'll always keep."], ["I [forgot to call] my mum yesterday.", "forget + to = you didn't do something you had to do."],
    ["[Try turning] it off and on again.", "try + -ing = an experiment to see if it works."], ["I [tried to open] the jar, but it was too tight.", "try + to = make an effort (maybe failing)."],
    ["I [regret saying] that to him.", "regret + -ing = you're sorry about the past."], ["We [regret to inform] you that the flight is cancelled.", "regret + to = formal bad news."],
    ["She [went on talking] for an hour.", "go on + -ing = continue the same activity."], ["After the course, he [went on to become] a manager.", "go on + to = the next stage."]];
  var TIMETABLE = ["The train [leaves] at 7.45 tomorrow morning.", "The film [starts] at eight, so don't be late.", "My flight [lands] at half past six on Sunday.",
    "The shop [opens] at nine on Saturday.", "The course [begins] next Monday.", "The last bus [goes] at midnight.", "The concert [finishes] at eleven.",
    "Term [starts] on the fifth of September.", "The match [kicks off] at three o'clock."];
  var CLEFT = [["It was {N} who [broke] the window.", "It + be + person + who: focus on WHO."], ["What I need [is] a long holiday.", "What + clause + is: focus on the thing."],
    ["It was in Glasgow that we first [met].", "It was + place + that: focus on WHERE."], ["What surprised me [was] how friendly everyone was.", "What + verb + was: focus on the surprise."],
    ["It's the noise that I [can't stand], not the people.", "It's + thing + that: focus and contrast."], ["All I want [is] a cup of tea.", "All + clause + is = the only thing."],
    ["The thing I love about Scotland [is] the scenery.", "The thing + clause + is: focus."], ["It wasn't until midnight that {N} finally [got] home.", "It wasn't until... that = later than expected."],
    ["What {sp} did [was] call the police immediately.", "What + subject + did + was + verb: focus on an action."], ["The reason I'm late [is] that the bus broke down.", "The reason... is that: focus on the reason."]];
  var RATHER = [["cook at home", "eat out"], ["walk", "take the bus"], ["stay in tonight", "go to the party"], ["live in a city", "live in a village"],
    ["watch a film", "go clubbing"], ["work from home", "commute every day"], ["have a quiet weekend", "travel"], ["read a book", "watch TV"], ["rent a flat", "share a house"]];
  var SAYV = ["said", "told me", "explained", "mentioned", "promised", "admitted"];

  // tense used for each word-form in reported speech
  var BACK = {pres: "ps", presc: "pc", prp: "pp", prpc: "ppc", ps: "pp", pc: "ppc", will: "wd", gt: "wgt", "m:can": "m:could", "m:must": "hdt"};
  var TMAP = {"tomorrow": "the next day", "yesterday": "the day before", "today": "that day", "tonight": "that night", "next week": "the following week",
    "last night": "the night before", "this week": "that week", "right now": "then", "at the moment": "at that moment", "two days ago": "two days before",
    "last weekend": "the weekend before", "next month": "the following month", "this weekend": "that weekend", "last month": "the month before"};
  var RTIME = {pres: ["every morning", "on Sundays", "every weekend"], presc: ["right now", "at the moment", "this week"], prp: ["today", "this week"],
    prpc: ["all day", "for weeks"], ps: ["yesterday", "last night", "two days ago", "last weekend"], pc: ["at eight o'clock last night"],
    will: ["tomorrow", "next week"], gt: ["tomorrow", "this weekend", "next month"], "m:can": ["tonight", "tomorrow"], "m:must": ["today", "tonight"]};

  function cond(type, r) {
    var pool = type === "mix" ? MIXED : PAIRS.filter(function (p) { return p.k.indexOf(type) >= 0; });
    var p = one(r, pool), sub = p.cs ? (p.cs === "it" ? pron("it") : person(p.cs, "it")) : pickSub(r), rsub = p.rs ? pron(p.rs) : (p.cs ? pickSub(r) : sub);
    if (p.cs && p.cs !== "it") rsub = pron(one(r, ["I", "we", "they"]));
    var cv = V(p.c[0]), rv = V(p.r[0]), cF = p.cn ? "neg" : "aff", rF = p.rn ? "neg" : "aff", cr = fill(p.c[1], sub), rr = fill(p.r[1], rsub);
    var rsubOut = rsub === sub && !p.cs ? sub.sp : rsub.s;
    var c, res, unless = false;
    if (type === "1") {
      if (cF === "aff" && rF === "aff" && r() < 0.2) { unless = true; c = "[unless] " + clause(sub, chain(sub, cv, "pres", "aff"), "aff", cr); res = clause(rsub, chain(rsub, rv, "will", "neg"), "neg", rr, {subj: rsubOut}); }
      else { c = clause(sub, chain(sub, cv, "pres", cF), cF, cr); res = clause(rsub, chain(rsub, rv, "will", rF), rF, rr, {subj: rsubOut}); }
    } else if (type === "2") {
      c = clause(sub, chain(sub, cv, "ps2", cF), cF, cr); res = clause(rsub, chain(rsub, rv, "wd", rF), rF, rr, {subj: rsubOut});
    } else if (type === "3") {
      var cF3 = cF, rF3 = rF;
      if (p.rn && !p.cn) { cF3 = "neg"; rF3 = "aff"; }   // If I hadn't set an alarm, I would have overslept / If I had set..., I wouldn't have
      if (r() < 0.5) { cF3 = cF; rF3 = rF; }
      c = clause(sub, chain(sub, cv, "pp", cF3), cF3, cr); res = clause(rsub, chain(rsub, rv, "wdp", rF3), rF3, rr, {subj: rsubOut});
    } else {
      c = clause(sub, chain(sub, cv, "pp", cF), cF, cr); res = clause(rsub, chain(rsub, rv, "wd", rF), rF, rr, {subj: rsubOut});
    }
    if (unless) return {s: fin(c + ", " + res), hint: cv.b + " / " + rv.b};
    var s;
    if (r() < 0.7 || rsub !== sub || p.cs) s = fin("If " + c + ", " + res);
    else {   // result first: the name goes in the first clause, the pronoun in the second
      var nmS = sub.s, prS = sub.sp;
      if (res.indexOf(prS + " ") === 0) res = nmS + res.slice(prS.length);
      if (c.indexOf(nmS + " ") === 0) c = prS + c.slice(nmS.length);
      s = fin(res + " if " + c);
    }
    return {s: s, hint: cv.b + " / " + rv.b};
  }

  function reported(kind, r) {
    var nm = pickName(r), sayer = nm.s, sp = pron(nm.pr), I = pron("I"), you = pron("you");
    if (kind === "s") {
      var T = one(r, Object.keys(BACK)), pv = pickVerb(r, T === "presc" || T === "pc" || T === "prpc" ? "a" : T === "pres" ? "h" : "e");
      var tm = one(r, RTIME[T]), F = r() < 0.75 ? "aff" : "neg";
      var dsub = I, d = plain(clause(dsub, chain(dsub, pv.v, T, F), F, fill(pv.o, dsub) + " " + tm));
      var T2 = BACK[T], tm2 = TMAP[tm] || tm;
      var rep = clause(sp, chain(sp, pv.v, T2, F), F, fill(pv.o, sp) + " " + tm2, {subj: sp.s});
      var verb = one(r, SAYV);
      if (verb === "promised" && F === "neg") verb = "said";
      return {s: fin(sayer + " " + verb + " (that) " + rep), direct: fin('"' + cap(d) + '," ' + sayer + " said"), hint: pv.v.b, d: "rs"};
    }
    if (kind === "q") {
      var T3 = one(r, ["pres", "presc", "prp", "ps", "will", "gt"]), pv3 = pickVerb(r, NEED[T3]), tm3 = one(r, RTIME[T3] || [""]);
      var wh = r() < 0.4 ? one(r, ["where", "when", "why"]) : "";
      if (wh === "where") { pv3 = {v: V("buy"), o: one(r, ["the tickets", "the flowers", "a new phone"])}; T3 = one(r, ["ps", "prp"]); tm3 = T3 === "ps" ? "last week" : ""; }
      if (wh === "when" || wh === "why") { tm3 = ""; T3 = "ps"; pv3 = pickVerb(r, "e"); }
      var dq = plain(clause(you, chain(you, pv3.v, T3, "q"), "q", fill(pv3.o, you) + (tm3 ? " " + tm3 : "")));
      var T4 = BACK[T3] || T3, rq = clause(I, chain(I, pv3.v, T4, "aff"), "aff", fill(pv3.o, I) + (tm3 ? " " + (TMAP[tm3] || tm3) : ""));
      var dqs = (wh ? cap(wh) + " " + dq.charAt(0).toLowerCase() + dq.slice(1) : cap(dq)) + "?";
      return {s: fin(sayer + " asked me " + (wh || "if") + " " + rq), direct: fin(sayer + ' asked me, "' + dqs + '"'), hint: pv3.v.b, d: "rs"};
    }
    var pv5 = pickVerb(r, "e"), neg = r() < 0.4, tell = neg || r() < 0.5;
    var o5 = fill(pv5.o, I);
    return {s: fin(sayer + " " + (tell ? "told" : "asked") + " me [" + (neg ? "not to " : "to ") + pv5.v.b + "] " + o5),
      direct: fin(sayer + ' said, "' + (neg ? "Don't " + pv5.v.b : "Please " + pv5.v.b) + " " + fill(pv5.o, you) + '!"'), hint: pv5.v.b, d: "rs"};
  }

  function passive(T, r) {
    for (var t = 0; t < 30; t++) {
      var pv = pickVerb(r, NEED[T] === "a" ? "a" : "", true);
      var o = pv.o, s3 = !pv.pl, sub = {s: o, sp: s3 ? "it" : "they", p: 3, n: s3 ? 1 : 2, pos: s3 ? "its" : "their", pr: s3 ? "it" : "they"};
      var F = r() < 0.7 ? "aff" : r() < 0.5 ? "neg" : "q";
      var by = r() < 0.35 ? " by " + one(r, ["my brother", "the council", "a local company", "Sara", "the new manager", "two students", "a neighbour"]) : "";
      var tm = T === "pres" ? one(r, ["every day", "every week", "once a month"]) : T === "ps" ? one(r, ["yesterday", "last week", "two days ago"]) :
        T === "prp" ? (F === "aff" ? one(r, ["", "this week", "recently"]) : "yet") : T === "presc" ? one(r, ["right now", "at the moment"]) :
        T === "pc" ? one(r, ["when I arrived", "at that moment"]) : T === "pp" ? one(r, ["before we arrived", "by the time I got there"]) :
        T === "will" || T === "gt" ? one(r, ["tomorrow", "next week"]) : T === "fp" ? "by Friday" : "today";
      if (T === "pres" && /(the bike|the house|the old car|the tickets|a portrait|a shed|the wedding|an old cottage|the kitchen)/.test(o)) continue;
      var c = clause(sub, pchain(sub, pv.v, T, F), F, (by + (tm ? " " + tm : "")).trim());
      return {s: fin(c + (F === "q" ? "?" : "")), hint: pv.v.b, d: "pv",
        act: fin(one(r, ["Someone", "They"]) + " " + vp(pron("they"), pv.v, T === "pres" ? "pres" : T, "aff") + " " + o + " " + tm)};
    }
  }

  // ---------- the structures ----------
  function S(id, n, u, f, use, note, fa, gen, d) { return {id: id, n: n, u: u, f: f, use: use, note: note, fa: fa, gen: gen, d: d || id}; }
  function T(id) { return function (r) { return tenseItem(id, r); }; }
  function fromList(list) { return function (r) { var x = one(r, list); return {s: typeof x === "string" ? x : x[0], why: typeof x === "string" ? "" : x[1]}; }; }
  function withSub(list) { return function (r) { var x = one(r, list), nm = pickName(r); return {s: fin(fill(x[0], nm)), why: x[1]}; }; }

  var UNITS = ["Present", "Past", "Present perfect", "Past perfect", "Future", "Habits", "Modals", "Modal perfect", "Conditionals",
    "Wishes & unreal", "Passive", "Reported speech", "Questions", "Verb patterns", "Relative clauses", "Emphasis"];
  G.units = UNITS;
  var ST = [
    S("pres", "Present simple", 0, "I work / she works / do you work?", "Habits, routines, facts and permanent situations.",
      ["He/she/it: add -s (works, watches, studies).", "Negative and question use do/does + base verb: She doesn't work. Does she work?",
       "Signal words: every day, usually, often, on Sundays, never.", "Not for actions happening now - that's the present continuous."],
      "\u0628\u0631\u0627\u06cc \u0639\u0627\u062f\u062a \u0648 \u062d\u0642\u06cc\u0642\u062a. \u0628\u0631\u0627\u06cc he/she/it \u0641\u0639\u0644 s \u0645\u06cc\u200c\u06af\u06cc\u0631\u062f.", T("pres")),
    S("presc", "Present continuous", 0, "am/is/are + -ing", "Actions happening now or around now, temporary situations, changes.",
      ["Form: I'm working, she's working, they're working.", "Signal words: now, right now, at the moment, this week, these days.",
       "State verbs (know, like, want, believe, own) are usually NOT used in -ing: I know, not I'm knowing."],
      "\u0628\u0631\u0627\u06cc \u06a9\u0627\u0631\u06cc \u06a9\u0647 \u0627\u0644\u0627\u0646 \u06cc\u0627 \u0627\u06cc\u0646 \u0631\u0648\u0632\u0647\u0627 \u062f\u0631 \u062d\u0627\u0644 \u0627\u0646\u062c\u0627\u0645 \u0627\u0633\u062a. \u0641\u0639\u0644\u200c\u0647\u0627\u06cc \u062d\u0627\u0644\u062a\u06cc \u0645\u062b\u0644 know \u0631\u0627 ing \u0646\u0645\u06cc\u200c\u06a9\u0646\u06cc\u0645.", T("presc")),
    S("ps", "Past simple", 1, "worked / went / did you go?", "Finished actions at a finished time in the past.",
      ["Regular verbs: +ed (worked, stopped, studied). Irregular verbs must be learnt (went, saw, took).",
       "Negative/question: did + BASE verb - She didn't go (not didn't went).", "Signal words: yesterday, last week, two days ago, in 2019, when I was a child."],
      "\u0628\u0631\u0627\u06cc \u06a9\u0627\u0631 \u062a\u0645\u0627\u0645\u200c\u0634\u062f\u0647 \u062f\u0631 \u0632\u0645\u0627\u0646 \u0645\u0634\u062e\u0635 \u06af\u0630\u0634\u062a\u0647. \u0628\u0639\u062f \u0627\u0632 did \u0641\u0639\u0644 \u0633\u0627\u062f\u0647 \u0645\u06cc\u200c\u0622\u06cc\u062f.", T("ps")),
    S("pc", "Past continuous", 1, "was/were + -ing", "An action in progress at a past moment; background to a story; interrupted actions.",
      ["Long action (past continuous) + short action (past simple): I was cooking when the phone rang.",
       "while + past continuous: While I was cooking, he was watching TV.", "Use it to set the scene: The sun was shining and people were walking by the river."],
      "\u06a9\u0627\u0631\u06cc \u06a9\u0647 \u062f\u0631 \u06af\u0630\u0634\u062a\u0647 \u062f\u0631 \u062c\u0631\u06cc\u0627\u0646 \u0628\u0648\u062f (\u062f\u0627\u0634\u062a\u0645 \u063a\u0630\u0627 \u0645\u06cc\u200c\u067e\u062e\u062a\u0645 \u06a9\u0647 ...).", T("pc")),
    S("prp", "Present perfect", 2, "have/has + past participle", "Past actions connected to now: experience, recent news, results, unfinished time.",
      ["No finished time: I've lost my keys (not I've lost my keys yesterday).", "Signal words: just, already, yet, ever, never, so far, this week, recently.",
       "for/since with states: I've known her for ten years / since 2015.", "British English prefers it for news: I've just finished!"],
      "\u06af\u0630\u0634\u062a\u0647\u0654 \u0645\u0631\u062a\u0628\u0637 \u0628\u0627 \u062d\u0627\u0644. \u0628\u0627 \u0632\u0645\u0627\u0646 \u062a\u0645\u0627\u0645\u200c\u0634\u062f\u0647 \u0645\u062b\u0644 yesterday \u0628\u0647 \u06a9\u0627\u0631 \u0646\u0645\u06cc\u200c\u0631\u0648\u062f.", T("prp")),
    S("prpc", "Present perfect continuous", 2, "have/has been + -ing", "An activity that started in the past and is still going on, or just stopped with visible results.",
      ["Focus on duration: I've been waiting for an hour. How long have you been learning English?",
       "Visible result: You look tired - have you been running?", "Simple vs continuous: I've read three books (result) / I've been reading all day (activity)."],
      "\u06a9\u0627\u0631\u06cc \u06a9\u0647 \u0627\u0632 \u06af\u0630\u0634\u062a\u0647 \u0634\u0631\u0648\u0639 \u0634\u062f\u0647 \u0648 \u0647\u0646\u0648\u0632 \u0627\u062f\u0627\u0645\u0647 \u062f\u0627\u0631\u062f\u061b \u062a\u0623\u06a9\u06cc\u062f \u0628\u0631 \u0645\u062f\u062a \u0632\u0645\u0627\u0646.", T("prpc")),
    S("pp", "Past perfect", 3, "had + past participle", "The earlier of two past actions - the 'past before the past'.",
      ["When we arrived, the film had already started (it started first).", "Common with: by the time, before, after, already, when.",
       "Not needed if the order is clear with 'before/after' - but it sounds natural in stories."],
      "\u06af\u0630\u0634\u062a\u0647\u0654 \u0642\u0628\u0644 \u0627\u0632 \u06af\u0630\u0634\u062a\u0647: \u06a9\u0627\u0631\u06cc \u06a9\u0647 \u0642\u0628\u0644 \u0627\u0632 \u06a9\u0627\u0631 \u062f\u06cc\u06af\u0631\u06cc \u062f\u0631 \u06af\u0630\u0634\u062a\u0647 \u062a\u0645\u0627\u0645 \u0634\u062f\u0647 \u0628\u0648\u062f.", T("pp")),
    S("ppc", "Past perfect continuous", 3, "had been + -ing", "How long an activity had continued before a past moment; the cause of a past situation.",
      ["She had been working for ten hours, so she was exhausted.", "I had been waiting for 40 minutes when the bus finally came.",
       "Use it to explain a past result: The ground was wet - it had been raining."],
      "\u06a9\u0627\u0631\u06cc \u06a9\u0647 \u062a\u0627 \u06cc\u06a9 \u0644\u062d\u0638\u0647 \u062f\u0631 \u06af\u0630\u0634\u062a\u0647 \u0645\u062f\u062a\u06cc \u0627\u062f\u0627\u0645\u0647 \u062f\u0627\u0634\u062a\u0647 \u0628\u0648\u062f.", T("ppc")),
    S("will", "will", 4, "will + base verb", "Decisions made now, promises, offers, predictions based on opinion.",
      ["Instant decision: I'll have the soup. Offer: I'll help you. Promise: I won't tell anyone.",
       "Prediction: I think it'll rain. With: probably, I'm sure, I think, I expect.", "won't = will not."],
      "\u062a\u0635\u0645\u06cc\u0645 \u0647\u0645\u0627\u0646 \u0644\u062d\u0638\u0647\u060c \u0642\u0648\u0644\u060c \u067e\u06cc\u0634\u0646\u0647\u0627\u062f \u06a9\u0645\u06a9 \u0648 \u067e\u06cc\u0634\u200c\u0628\u06cc\u0646\u06cc \u0646\u0638\u0631\u06cc.", T("will"), "wl"),
    S("gt", "be going to (plans)", 4, "am/is/are going to + base verb", "Plans and intentions already decided; predictions from evidence.",
      ["Plan: I'm going to paint the kitchen this weekend (I decided before).", "Evidence: Look at those clouds - it's going to rain.",
       "Here it means DOING something, not going to a place: I'm going to call her."],
      "\u0628\u0631\u0646\u0627\u0645\u0647\u0654 \u0627\u0632 \u0642\u0628\u0644 \u062a\u0635\u0645\u06cc\u0645\u200c\u06af\u0631\u0641\u062a\u0647 (\u0642\u0631\u0627\u0631\u0647 \u0641\u0644\u0627\u0646 \u06a9\u0627\u0631 \u0631\u0627 \u0628\u06a9\u0646\u0645)\u060c \u0646\u0647 \u0631\u0641\u062a\u0646 \u0628\u0647 \u062c\u0627\u06cc\u06cc.", T("gt")),
    S("presF", "Present continuous for the future", 4, "am/is/are + -ing + future time", "Fixed arrangements with other people, usually with a time and place.",
      ["I'm meeting Tom at six tomorrow (it's in my diary).", "Very common for social plans: What are you doing this weekend?",
       "Timetables use the present simple: The train leaves at 7.45."],
      "\u0642\u0631\u0627\u0631\u0647\u0627\u06cc \u0642\u0637\u0639\u06cc \u0622\u06cc\u0646\u062f\u0647 \u0628\u0627 \u0632\u0645\u0627\u0646 \u0645\u0634\u062e\u0635.", T("presF"), "presc"),
    S("tt", "Present simple for timetables", 4, "present simple + future time", "Scheduled events: trains, films, classes, flights.",
      ["The film starts at eight.", "My flight lands at 6.30 on Sunday.", "Only for official timetables, not personal plans."], "", fromList(TIMETABLE), "pres"),
    S("fc", "Future continuous", 4, "will be + -ing", "An action in progress at a future moment.",
      ["This time tomorrow I'll be flying to Tehran.", "Polite questions about plans: Will you be using the car tonight?"],
      "\u06a9\u0627\u0631\u06cc \u06a9\u0647 \u062f\u0631 \u0644\u062d\u0638\u0647\u200c\u0627\u06cc \u062f\u0631 \u0622\u06cc\u0646\u062f\u0647 \u062f\u0631 \u062c\u0631\u06cc\u0627\u0646 \u0627\u0633\u062a.", T("fc"), "wl"),
    S("fp", "Future perfect", 4, "will have + past participle", "An action that will be finished before a future time.",
      ["By Friday I'll have finished the report.", "Key word: by (by tonight, by next year, by the time you arrive)."],
      "\u06a9\u0627\u0631\u06cc \u06a9\u0647 \u062a\u0627 \u0632\u0645\u0627\u0646\u06cc \u062f\u0631 \u0622\u06cc\u0646\u062f\u0647 \u062a\u0645\u0627\u0645 \u0634\u062f\u0647 \u062e\u0648\u0627\u0647\u062f \u0628\u0648\u062f (\u0628\u0627 by).", T("fp"), "wl"),
    S("fpc", "Future perfect continuous", 4, "will have been + -ing", "How long an activity will have continued by a future time.",
      ["By June, I'll have been living in Glasgow for three years.", "Always with a duration (for...) and a future point (by...)."], "", T("fpc"), "wl"),
    S("about", "be about to", 4, "am/is/are about to + base verb", "Something that will happen very soon - in a moment.",
      ["Hurry up - the film is about to start.", "Past: I was about to leave when the phone rang."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), past = r() < 0.4; return {s: fin(clause(sub, chain(sub, pv.v, past ? "wabout" : "about", "aff"), "aff", fill(pv.o, sub) + (past ? " " + one(r, ["when the phone rang", "when the alarm went off", "when it started to rain"]) : ""))), hint: pv.v.b}; }, "wl"),
    S("wgt", "Future in the past (was going to)", 4, "was/were going to + base verb", "A plan in the past that often didn't happen.",
      ["I was going to call you, but I forgot.", "We were going to go to Skye, but the weather was terrible.", "Also: I knew it would be difficult (would = future in the past)."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"); return {s: fin(clause(sub, chain(sub, pv.v, "wgt", "aff"), "aff", fill(pv.o, sub)) + ", but " + fill(one(r, ["{sp} changed {pos} mind", "{sp} forgot", "{sp} ran out of time", "something came up", "it was too expensive"]), sub)), hint: pv.v.b}; }, "gt"),
    S("supp", "be supposed to", 4, "am/is/was supposed to + base verb", "What is expected or arranged - often something that didn't happen.",
      ["I was supposed to finish this yesterday (but I didn't).", "You're supposed to take your shoes off here (it's the rule)."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"); return {s: fin(clause(sub, chain(sub, pv.v, "supp", "aff"), "aff", fill(pv.o, sub) + " " + one(r, ["yesterday", "last week", "this morning"])) + ", but " + fill(one(r, ["{sp} forgot", "{sp} didn't have time", "the plan changed"]), sub)), hint: pv.v.b}; }, "ps"),
    S("ut", "used to", 5, "used to + base verb", "Past habits and states that are no longer true.",
      ["I used to smoke (but I don't now).", "Negative/question: didn't use to / Did you use to...? (no -d).", "Only for the past - for now say 'usually'."],
      "\u0639\u0627\u062f\u062a \u06cc\u0627 \u062d\u0627\u0644\u062a\u06cc \u062f\u0631 \u06af\u0630\u0634\u062a\u0647 \u06a9\u0647 \u062f\u06cc\u06af\u0631 \u0648\u062c\u0648\u062f \u0646\u062f\u0627\u0631\u062f. \u0628\u0639\u062f \u0627\u0632 did \u0645\u06cc\u200c\u0634\u0648\u062f use to.", T("ut")),
    S("wd", "would (past habits)", 5, "would + base verb", "Repeated actions in the past - nostalgic, story-telling style.",
      ["Every summer we would go to the seaside.", "Only for actions, not states: I used to have a dog (NOT I would have a dog)."],
      "\u062a\u06a9\u0631\u0627\u0631 \u06a9\u0627\u0631\u06cc \u062f\u0631 \u06af\u0630\u0634\u062a\u0647 (\u0645\u06cc\u200c\u0631\u0641\u062a\u06cc\u0645\u060c \u0645\u06cc\u200c\u0646\u0634\u0633\u062a\u06cc\u0645)\u061b \u0641\u0642\u0637 \u0628\u0631\u0627\u06cc \u06a9\u0627\u0631\u060c \u0646\u0647 \u062d\u0627\u0644\u062a.", T("wd")),
    S("beut", "be used to + -ing", 5, "am/is/are used to + -ing / noun", "Something is normal and familiar for you - not strange any more.",
      ["I'm used to driving on the left now.", "Different from 'used to': I used to drive (past habit) vs I'm used to driving (familiar).",
       "After 'to' comes -ing or a noun: I'm used to the rain."],
      "\u0639\u0627\u062f\u062a \u062f\u0627\u0634\u062a\u0646 \u0628\u0647 \u0686\u06cc\u0632\u06cc (\u0628\u0631\u0627\u06cc\u0645 \u0639\u0627\u062f\u06cc \u0634\u062f\u0647). \u0628\u0639\u062f \u0627\u0632 to \u0641\u0639\u0644 ing \u0645\u06cc\u200c\u0622\u06cc\u062f.",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "h"), F = r() < 0.7 ? "aff" : "neg"; return {s: fin(clause(sub, chain(sub, pv.v, "beut", F), F, fill(pv.o, sub) + " " + one(r, ["now", "after all these years", "by now", ""]))), hint: pv.v.b}; }),
    S("getut", "get used to", 5, "get/getting/got used to + -ing", "The process of something becoming normal.",
      ["I'm slowly getting used to the weather.", "It took me a year to get used to working nights.", "You'll get used to it!"], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "h"), k = r(); var ch = k < 0.5 ? chain(sub, pv.v, "getut", "aff") : k < 0.8 ? [info(sub).HAVE, "got used to " + pv.v.ing] : ["will", "soon get used to " + pv.v.ing]; return {s: fin(clause(sub, ch, "aff", fill(pv.o, sub))), hint: pv.v.b}; }),
    S("can", "can / could / be able to", 6, "can + base / could + base / will be able to", "Ability and possibility; requests and permission.",
      ["Present ability: She can speak three languages.", "Past ability: I could swim when I was five.", "Future ability: You'll be able to drive after the test.",
       "Requests: Could you help me? (more polite than Can you...?)"], "\u062a\u0648\u0627\u0646\u0627\u06cc\u06cc: can (\u062d\u0627\u0644)\u060c could (\u06af\u0630\u0634\u062a\u0647)\u060c will be able to (\u0622\u06cc\u0646\u062f\u0647).",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "h"), k = r(), F = r() < 0.7 ? "aff" : "neg"; var T0 = k < 0.4 ? "m:can" : k < 0.7 ? "m:could" : "ba"; var tm = T0 === "m:could" ? " " + fill(one(r, TIME.ut), sub) : T0 === "ba" ? " " + one(r, ["soon", "next year", "after the course"]) : ""; return {s: fin(clause(sub, chain(sub, pv.v, T0, F), F, fill(pv.o, sub) + tm)), hint: pv.v.b}; }, "md"),
    S("must", "must / have to", 6, "must + base / have to + base", "Obligation and necessity.",
      ["must = the speaker feels it's necessary: I must call my mum.", "have to = a rule or outside obligation: I have to wear a uniform at work.",
       "Past of both: had to. Future: will have to."], "\u0627\u062c\u0628\u0627\u0631: must (\u0627\u0632 \u0646\u0638\u0631 \u06af\u0648\u06cc\u0646\u062f\u0647) / have to (\u0642\u0627\u0646\u0648\u0646 \u06cc\u0627 \u0634\u0631\u0627\u06cc\u0637). \u06af\u0630\u0634\u062a\u0647\u0654 \u0647\u0631 \u062f\u0648: had to.",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), k = r(); var T0 = k < 0.35 ? "m:must" : k < 0.7 ? "ht" : "hdt"; var tm = T0 === "hdt" ? one(r, ["yesterday", "last week"]) : one(r, ["today", "before Friday", "by the end of the day"]); return {s: fin(clause(sub, chain(sub, pv.v, T0, "aff"), "aff", fill(pv.o, sub) + " " + tm)), hint: pv.v.b}; }, "md"),
    S("mustnt", "mustn't vs don't have to", 6, "mustn't + base / don't have to + base", "mustn't = it's forbidden. don't have to = it's not necessary (you can if you want).",
      ["You mustn't smoke here (forbidden).", "You don't have to come (not necessary - it's your choice).", "This is a very common mistake - they mean very different things!"],
      "mustn't \u06cc\u0639\u0646\u06cc \u0645\u0645\u0646\u0648\u0639\u061b don't have to \u06cc\u0639\u0646\u06cc \u0644\u0627\u0632\u0645 \u0646\u06cc\u0633\u062a.", function (r) { var x = one(r, MUSTNT); return {s: x[r() < 0.5 ? 0 : 1]}; }, "md"),
    S("should", "should / ought to", 6, "should + base verb", "Advice and opinions about what is right.",
      ["You should see a doctor.", "You shouldn't work so late.", "ought to = should (a bit more formal): You ought to apologise."],
      "\u0646\u0635\u06cc\u062d\u062a \u0648 \u062a\u0648\u0635\u06cc\u0647 (\u0628\u0647\u062a\u0631 \u0627\u0633\u062a...).",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), F = r() < 0.7 ? "aff" : "neg"; return {s: fin(clause(sub, chain(sub, pv.v, r() < 0.8 ? "m:should" : "m:ought to", F === "neg" ? "aff" : "aff"), "aff", fill(pv.o, sub) + " " + one(r, ["soon", "today", "as soon as possible", "this week"]))), hint: pv.v.b}; }, "md"),
    S("might", "might / may / could (possibility)", 6, "might / may + base verb", "Things that are possible but not certain.",
      ["We might go to Edinburgh at the weekend (maybe).", "It may rain later.", "might not / may not = maybe not."],
      "\u0627\u062d\u062a\u0645\u0627\u0644 (\u0634\u0627\u06cc\u062f).",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), F = r() < 0.7 ? "aff" : "neg"; return {s: fin(clause(sub, chain(sub, pv.v, one(r, ["m:might", "m:may"]), F), F, fill(pv.o, sub) + " " + one(r, ["tomorrow", "next week", "on Friday", "at the weekend"]))), hint: pv.v.b}; }, "md"),
    S("hadb", "had better", 6, "had better ('d better) + base verb", "Strong advice - something bad will happen if you don't.",
      ["You'd better leave now or you'll miss the train.", "Negative: You'd better not be late."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), neg = r() < 0.3; var hb = sub.pr && sub.s === sub.sp ? sub.s + "['d better " : sub.s + " [had better "; return {s: fin(hb + (neg ? "not " : "") + pv.v.b + "] " + fill(pv.o, sub) + (neg ? "" : ", or " + one(r, ["it'll be too late", "there'll be trouble", "it'll cost more later"]))), hint: pv.v.b}; }, "md"),
    S("mustv", "must have / can't have", 7, "must / can't + have + past participle", "Deductions about the past - you're almost sure.",
      ["must have = I'm sure it happened: She must have missed the bus.", "can't have = I'm sure it didn't happen: He can't have seen us.",
       "Spoken: 'must've' sounds like must-uv."], "\u0627\u0633\u062a\u0646\u062a\u0627\u062c \u062f\u0631\u0628\u0627\u0631\u0647\u0654 \u06af\u0630\u0634\u062a\u0647: \u062d\u062a\u0645\u0627\u064b ... \u06a9\u0631\u062f\u0647 (must have) / \u0645\u0645\u06a9\u0646 \u0646\u06cc\u0633\u062a ... \u06a9\u0631\u062f\u0647 \u0628\u0627\u0634\u062f (can't have).",
      function (r) { var x = one(r, DED.filter(function (d) { return /must|can't/.test(d[1]); })), nm = pickName(r); return {s: fin(fill(x[0], nm)) + " " + fin(fill(x[1], nm))}; }, "md"),
    S("mightv", "might have / could have", 7, "might / could + have + past participle", "Possible past explanations; past chances that didn't happen.",
      ["She might have forgotten (maybe she forgot).", "You could have told me! (= you didn't, and I'm annoyed).", "We could have won (but we didn't)."], "",
      function (r) { if (r() < 0.6) { var x = one(r, DED.filter(function (d) { return /might|could/.test(d[1]); })), nm = pickName(r); return {s: fin(fill(x[0], nm)) + " " + fin(fill(x[1], nm))}; } var sub = pickSub(r), pv = pickVerb(r, "e"); return {s: fin(clause(sub, chain(sub, pv.v, "mp:could", "aff"), "aff", fill(pv.o, sub)) + ", but " + sub.sp + " didn't"), hint: pv.v.b}; }, "md"),
    S("shv", "should have / shouldn't have", 7, "should(n't) + have + past participle", "Regret or criticism about the past.",
      ["I should have left earlier (I didn't, and I was late).", "You shouldn't have said that (you said it - it was a mistake)."],
      "\u067e\u0634\u06cc\u0645\u0627\u0646\u06cc \u06cc\u0627 \u0627\u0646\u062a\u0642\u0627\u062f \u062f\u0631\u0628\u0627\u0631\u0647\u0654 \u06af\u0630\u0634\u062a\u0647: \u0628\u0627\u06cc\u062f ... \u0645\u06cc\u200c\u06a9\u0631\u062f\u0645 (\u0648\u0644\u06cc \u0646\u06a9\u0631\u062f\u0645).",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"), neg = r() < 0.35; return {s: fin(clause(sub, chain(sub, pv.v, "mp:should", neg ? "neg" : "aff"), neg ? "neg" : "aff", fill(pv.o, sub) + " " + (neg ? one(r, ["so quickly", "without asking", "so late"]) : one(r, ["earlier", "last week", "when there was time"])))), hint: pv.v.b}; }, "sh"),
    S("needv", "needn't have / didn't need to", 7, "needn't + have + past participle", "You did something that wasn't necessary.",
      ["I needn't have cooked so much - nobody was hungry (I cooked, it wasn't necessary).", "I didn't need to cook (so I didn't, or it doesn't matter)."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"); return {s: fin(sub.s + " [needn't have " + pv.v.pp + "] " + fill(pv.o, sub) + " - " + one(r, ["it wasn't necessary", "nobody needed it", "it was already done"])), hint: pv.v.b}; }, "md"),
    S("c0", "Zero conditional", 8, "If + present, present", "Things that are always true - facts and general rules.",
      ["If you heat ice, it melts.", "'If' can be replaced by 'when' with almost the same meaning."], "\u062d\u0642\u0627\u06cc\u0642 \u0647\u0645\u06cc\u0634\u06af\u06cc: \u0627\u06af\u0631 + \u062d\u0627\u0644\u060c \u062d\u0627\u0644.", fromList(ZERO), "pres"),
    S("c1", "First conditional", 8, "If + present, will + base", "Real and likely situations in the future.",
      ["If it rains, we'll stay at home.", "NOT 'If it will rain' - after if, use the present.", "unless = if not: We'll be late unless we leave now."],
      "\u0634\u0631\u0637 \u0648\u0627\u0642\u0639\u06cc \u062f\u0631 \u0622\u06cc\u0646\u062f\u0647. \u0628\u0639\u062f \u0627\u0632 if \u0627\u0632 will \u0627\u0633\u062a\u0641\u0627\u062f\u0647 \u0646\u0645\u06cc\u200c\u06a9\u0646\u06cc\u0645.", function (r) { return cond("1", r); }, "wl"),
    S("c2", "Second conditional", 8, "If + past simple, would + base", "Imaginary or unlikely situations now or in the future.",
      ["If I had more time, I would learn the piano (but I don't have time).", "If I were you, I'd take the job (advice).",
       "The past form here does NOT mean past time - it means 'not real'."],
      "\u0634\u0631\u0637 \u063a\u06cc\u0631\u0648\u0627\u0642\u0639\u06cc \u062f\u0631 \u062d\u0627\u0644: \u0627\u06af\u0631 ... \u062f\u0627\u0634\u062a\u0645\u060c ... \u0645\u06cc\u200c\u06a9\u0631\u062f\u0645. \u0641\u0639\u0644 \u06af\u0630\u0634\u062a\u0647 \u0627\u06cc\u0646\u062c\u0627 \u0628\u0647 \u0645\u0639\u0646\u0627\u06cc \u06af\u0630\u0634\u062a\u0647 \u0646\u06cc\u0633\u062a.", function (r) { return cond("2", r); }),
    S("c3", "Third conditional", 8, "If + had + p.p., would have + p.p.", "Imaginary past - things that didn't happen, and their imaginary results.",
      ["If I had left earlier, I wouldn't have missed the train (but I left late and missed it).", "Spoken: I'd've / wouldn't've."],
      "\u0634\u0631\u0637 \u063a\u06cc\u0631\u0648\u0627\u0642\u0639\u06cc \u062f\u0631 \u06af\u0630\u0634\u062a\u0647: \u0627\u06af\u0631 ... \u06a9\u0631\u062f\u0647 \u0628\u0648\u062f\u0645\u060c ... \u06a9\u0631\u062f\u0647 \u0628\u0648\u062f\u0645.", function (r) { return cond("3", r); }),
    S("cmix", "Mixed conditional", 8, "If + had + p.p., would + base (now)", "An imaginary past that changes the present.",
      ["If I had studied medicine, I would be a doctor now.", "If we hadn't missed the flight, we'd be on the beach now."], "",
      function (r) { return cond("mix", r); }, "c2"),
    S("wish", "wish / if only + past", 9, "wish + past simple", "Wanting the present to be different.",
      ["I wish I had more time (I don't).", "I wish I could drive (I can't).", "With 'be': I wish I were / was taller."],
      "\u0622\u0631\u0632\u0648 \u0628\u0631\u0627\u06cc \u062d\u0627\u0644: \u06a9\u0627\u0634 ... \u062f\u0627\u0634\u062a\u0645 (\u0641\u0639\u0644 \u06af\u0630\u0634\u062a\u0647).",
      function (r) { var sub = pickSub(r), x = one(r, WISHP), v = x[0] === "can" ? "could" : x[0] === "be" ? "were" : V(x[0]).past, io = r() < 0.25; var w = io ? "If only " + sub.sp : sub.s + " " + (info(sub).s3 ? "wishes" : "wish") + " " + sub.sp; return {s: fin(w + " [" + v + "] " + fill(x[1], sub)) + (io ? "" : ""), hint: x[0]}; }, "sh"),
    S("wishpp", "wish / if only + past perfect", 9, "wish + had + past participle", "Regret about the past.",
      ["I wish I had studied harder (I didn't).", "If only we had left earlier!"],
      "\u067e\u0634\u06cc\u0645\u0627\u0646\u06cc \u0627\u0632 \u06af\u0630\u0634\u062a\u0647: \u06a9\u0627\u0634 ... \u06a9\u0631\u062f\u0647 \u0628\u0648\u062f\u0645.",
      function (r) { var sub = pickSub(r), x = one(r, WISHPP), io = r() < 0.3, neg = r() < 0.25 && x[0] !== "listen"; var w = io ? "If only " + sub.sp : sub.s + " " + (info(sub).s3 ? "wishes" : "wish") + " " + sub.sp; return {s: fin(w + " [" + (neg ? "hadn't " : "had ") + V(x[0]).pp + "] " + fill(x[1], sub)) + (io ? "" : ""), hint: x[0]}; }, "sh"),
    S("wishwd", "wish + would", 9, "wish + someone + would + base", "Annoyance - you want someone or something to change.",
      ["I wish you would stop interrupting me.", "Not with 'I': say 'I wish I could...' instead."], "", function (r) { return {s: fin("I wish " + one(r, WISHWD))}; }, "wd"),
    S("rather", "would rather / would prefer", 9, "'d rather + base (than) / 'd rather + someone + past", "Preferences.",
      ["I'd rather walk than take the bus.", "I'd rather you didn't smoke here (someone else: past form)."], "",
      function (r) { var x = one(r, RATHER), sub = pickSub(r); if (r() < 0.7) return {s: fin((sub.s === sub.sp ? sub.s + "['d rather] " : sub.s + " [would rather] ") + x[0] + " than " + x[1])}; var pv = pickVerb(r, "e"); return {s: fin("I'd rather you [didn't " + pv.v.b + "] " + pv.o.replace("{pos}", "my") + " " + one(r, ["today", "right now", "without asking"])), hint: pv.v.b}; }, "wd"),
    S("time", "It's time + past", 9, "It's (high) time + subject + past simple", "Something should happen now - it's already late.",
      ["It's time we went home.", "It's high time you found a new job."], "",
      function (r) { var sub = pickSub(r), pv = pickVerb(r, "e"); return {s: fin("It's " + (r() < 0.3 ? "high " : "") + "time " + sub.s + " [" + pv.v.past + "] " + fill(pv.o, sub)), hint: pv.v.b}; }, "ps"),
    S("pvpres", "Passive: present simple", 10, "am/is/are + past participle", "Focus on the action or the thing, not who does it.",
      ["The rubbish is collected every Monday.", "by + person only if it's important: This show is watched by millions."],
      "\u0645\u062c\u0647\u0648\u0644: \u0648\u0642\u062a\u06cc \u0627\u0646\u062c\u0627\u0645\u200c\u062f\u0647\u0646\u062f\u0647 \u0645\u0647\u0645 \u0646\u06cc\u0633\u062a. be + \u0627\u0633\u0645 \u0645\u0641\u0639\u0648\u0644.", function (r) { return passive("pres", r); }, "pv"),
    S("pvps", "Passive: past simple", 10, "was/were + past participle", "Past actions, focus on the result or the thing.",
      ["My bike was stolen last night.", "The castle was built in the 12th century."], "", function (r) { return passive("ps", r); }, "pv"),
    S("pvprp", "Passive: present perfect", 10, "has/have been + past participle", "Recent results and news.",
      ["The meeting has been cancelled.", "Has the parcel been delivered yet?"], "", function (r) { return passive("prp", r); }, "pv"),
    S("pvcont", "Passive: continuous", 10, "is/was being + past participle", "An action in progress, focus on the thing.",
      ["The road is being repaired, so there's a diversion.", "The kitchen was being painted when we moved in."], "",
      function (r) { return passive(r() < 0.5 ? "presc" : "pc", r); }, "pv"),
    S("pvpp", "Passive: past perfect", 10, "had been + past participle", "Something had been done before a past moment.",
      ["When we got there, all the tickets had been sold."], "", function (r) { return passive("pp", r); }, "pv"),
    S("pvfut", "Passive: future & modals", 10, "will be / can be / must be / is going to be + p.p.", "Future and modal meanings in the passive.",
      ["The results will be announced tomorrow.", "This form must be signed.", "It can't be done today."], "",
      function (r) { return passive(one(r, ["will", "gt", "fp", "m:must", "m:can", "m:should", "mp:should"]), r); }, "pv"),
    S("caus", "have / get something done", 10, "have/get + object + past participle", "Someone else does a job for you (you pay or arrange it).",
      ["I had my hair cut yesterday (a hairdresser cut it).", "We're getting the boiler fixed next week.", "Also bad experiences: She had her phone stolen."],
      "\u0627\u0646\u062c\u0627\u0645 \u06a9\u0627\u0631 \u062a\u0648\u0633\u0637 \u062f\u06cc\u06af\u0631\u06cc: \u0645\u0648\u0647\u0627\u06cc\u0645 \u0631\u0627 \u06a9\u0648\u062a\u0627\u0647 \u06a9\u0631\u062f\u0645 = I had my hair cut.",
      function (r) { var sub = pickSub(r), x = one(r, [["cut", "{pos} hair"], ["repair", "{pos} car"], ["clean", "{pos} carpets"], ["fix", "the boiler"], ["paint", "the house"], ["test", "{pos} eyes"], ["check", "{pos} teeth"], ["deliver", "the shopping"], ["install", "a new kitchen"], ["service", "the car"], ["redecorate", "the living room"]]), v = V(x[0]), k = one(r, ["ps", "gt", "prp", "presF", "m:need to"]), hg = r() < 0.6 ? "have" : "get";
        var ch = k === "ps" ? [V(hg).past] : k === "gt" ? [info(sub).BEp, "going to " + hg] : k === "prp" ? [info(sub).HAVE, V(hg).pp === "got" ? "got" : "had"] : k === "presF" ? [info(sub).BEp, V(hg).ing] : [info(sub).s3 ? "needs to " + hg : "need to " + hg];
        var tm = k === "ps" ? one(r, ["yesterday", "last week"]) : k === "gt" || k === "presF" ? one(r, ["tomorrow", "next week", "on Saturday"]) : k === "prp" ? "recently" : "soon";
        return {s: fin(sub.s + " [" + ch.join(" ") + "] " + fill(x[1], sub) + " [" + v.pp + "] " + tm), hint: hg + " + " + v.b}; }, "pv"),
    S("rss", "Reported statements", 11, "said (that) + one tense back", "Telling someone what another person said.",
      ["Tense goes back: 'I'm tired' -> She said she was tired. will -> would, can -> could, have done -> had done.",
       "Pronouns and time words change: tomorrow -> the next day, yesterday -> the day before.", "say something / tell SOMEONE something."],
      "\u0646\u0642\u0644 \u0642\u0648\u0644: \u0632\u0645\u0627\u0646 \u06cc\u06a9 \u0642\u062f\u0645 \u0628\u0647 \u06af\u0630\u0634\u062a\u0647 \u0645\u06cc\u200c\u0631\u0648\u062f \u0648 \u0636\u0645\u06cc\u0631 \u0648 \u0642\u06cc\u062f \u0632\u0645\u0627\u0646 \u0639\u0648\u0636 \u0645\u06cc\u200c\u0634\u0648\u062f.", function (r) { return reported("s", r); }, "rs"),
    S("rsq", "Reported questions", 11, "asked (me) if / wh-word + statement order", "Reporting questions.",
      ["'Are you OK?' -> He asked me if I was OK.", "'Where do you live?' -> She asked me where I lived (NOT where did I live).",
       "No question mark, no do/does/did."], "\u0633\u0624\u0627\u0644 \u063a\u06cc\u0631\u0645\u0633\u062a\u0642\u06cc\u0645: \u062a\u0631\u062a\u06cc\u0628 \u06a9\u0644\u0645\u0627\u062a \u0645\u062b\u0644 \u062c\u0645\u0644\u0647\u0654 \u062e\u0628\u0631\u06cc \u0627\u0633\u062a.", function (r) { return reported("q", r); }, "rs"),
    S("rsc", "Reported requests & orders", 11, "told/asked + person + (not) to + base", "Reporting requests, orders and advice.",
      ["'Please sit down' -> She asked me to sit down.", "'Don't be late' -> He told us not to be late."], "", function (r) { return reported("c", r); }, "rs"),
    S("whq", "Wh- questions", 12, "wh-word + auxiliary + subject + verb", "Asking for information.",
      ["Where do you live? When did you arrive? How long have you been here?", "Question word + auxiliary (do/did/have/will...) + subject + main verb."], "",
      function (r) { var sub = pickSub(r), k = one(r, [["pres", "How often", "h"], ["ps", "When", "e"], ["prpc", "How long", "a"], ["pc", "Why", "a"], ["gt", "When", "e"], ["will", "What time", "e"], ["prp", "How many times", "h"]]), pv = pickVerb(r, k[2]);
        var tail = k[0] === "prp" ? " this year" : k[0] === "pc" ? " " + one(r, ["at midnight", "so late last night"]) : "";
        return {s: fin(k[1] + " " + clause(sub, chain(sub, pv.v, k[0], "q"), "q", fill(pv.o, sub) + tail).replace(/^\[(\w)/, function (m, a) { return "[" + a.toLowerCase(); }) + "?"), hint: pv.v.b}; }, "pres"),
    S("subq", "Subject questions", 12, "Who/What + verb (no do/did)", "When who/what is the subject, don't use do/does/did.",
      ["Who called you? (someone called you) vs Who did you call? (you called someone).", "What happened? (NOT What did happen?)"], "",
      function (r) { var pv = pickVerb(r, "e"), T0 = one(r, ["ps", "prp", "will", "pc"]), sub = pron("he"); var c = chain(sub, pv.v, T0 === "pc" ? "pc" : T0, "aff"); return {s: fin(one(r, ["Who", "Who"]) + " [" + c.join(" ") + "] " + fill(pv.o, pron("they")) + (T0 === "ps" ? " " + one(r, ["yesterday", "last night"]) : T0 === "pc" ? " when the lights went out" : "") + "?"), hint: pv.v.b}; }),
    S("tag", "Question tags", 12, "positive sentence + negative tag (and the opposite)", "Checking something you think is true, or making conversation.",
      ["You're from Iran, aren't you? She doesn't eat meat, does she?", "Use the same auxiliary: You've finished, haven't you? He went, didn't he?",
       "I'm right, aren't I? Let's go, shall we?"], "\u0633\u0624\u0627\u0644 \u062a\u0623\u06cc\u06cc\u062f\u06cc (\u0645\u06af\u0647 \u0646\u0647\u061f): \u062c\u0645\u0644\u0647\u0654 \u0645\u062b\u0628\u062a + \u062f\u0645 \u0645\u0646\u0641\u06cc.",
      function (r) { var sub = pickSub(r), T0 = one(r, ["pres", "presc", "ps", "prp", "will", "pc"]), pv = pickVerb(r, NEED[T0]), F = r() < 0.6 ? "aff" : "neg";
        var ch = chain(sub, pv.v, T0, F), aux = chain(sub, pv.v, T0, "neg")[0], tagAux = F === "aff" ? (aux === "am" ? "aren't" : NEG[aux]) : aux;
        if (ch.length === 1 && F === "aff") tagAux = NEG[T0 === "ps" ? "did" : info(sub).DO];
        return {s: fin(clause(sub, ch, F, fill(pv.o, sub) + (T0 === "ps" ? " yesterday" : "")) + ", [" + tagAux + " " + sub.sp + "]?"), hint: pv.v.b}; }),
    S("indq", "Indirect questions", 12, "Do you know / Could you tell me + if/wh- + statement order", "Polite questions.",
      ["Could you tell me where the station is? (NOT where is the station)", "Do you know if the shop is open?"], "",
      function (r) { var sub = pickSub(r), T0 = one(r, ["prp", "ps", "will", "presc"]), pv = pickVerb(r, NEED[T0]); return {s: fin(one(r, ["Do you know", "Could you tell me", "Have you any idea", "I wonder"]) + " " + one(r, ["if", "when", "why"]) + " " + clause(sub, chain(sub, pv.v, T0, "aff"), "aff", fill(pv.o, sub)) + "?").replace(/^(I wonder.*)\?$/, "$1."), hint: pv.v.b}; }),
    S("ger", "Verb + -ing", 13, "enjoy / avoid / mind / finish ... + -ing", "Some verbs are followed by the -ing form.",
      ["enjoy, avoid, finish, mind, suggest, keep, consider, can't stand, give up, look forward to + -ing.",
       "After prepositions always -ing: I'm good at cooking. Thanks for helping."], "\u0628\u0639\u062f \u0627\u0632 \u0628\u0631\u062e\u06cc \u0641\u0639\u0644\u200c\u0647\u0627 \u0648 \u0628\u0639\u062f \u0627\u0632 \u062d\u0631\u0641 \u0627\u0636\u0627\u0641\u0647 \u0641\u0639\u0644 ing \u0645\u06cc\u200c\u0622\u06cc\u062f.",
      function (r) { var sub = pickSub(r), m = one(r, GER), pv = pickVerb(r, "h"), T0 = r() < 0.6 ? "pres" : "ps"; var mv;
        if (m === "don't mind" || m === "can't stand") mv = (T0 === "ps" ? (m === "don't mind" ? "didn't mind" : "couldn't stand") : (m === "don't mind" && info(sub).s3 ? "doesn't mind" : m));
        else mv = chain(sub, V(m), T0, "aff").join(" ");
        return {s: fin(sub.s + " [" + mv + " " + pv.v.ing + "] " + fill(pv.o, sub)), hint: pv.v.b}; }),
    S("inf", "Verb + to + base", 13, "decide / want / hope / manage ... + to", "Some verbs are followed by to + base verb.",
      ["decide, want, hope, plan, agree, refuse, manage, promise, offer, forget, need, would like + to.", "manage to = succeed after difficulty."], "",
      function (r) { var sub = pickSub(r), m = one(r, INF), pv = pickVerb(r, "e"), T0 = r() < 0.6 ? "ps" : "pres"; var mv;
        if (m === "would like") mv = "would like"; else if (m === "can't afford") mv = T0 === "ps" ? "couldn't afford" : "can't afford"; else mv = chain(sub, V(m), T0, "aff").join(" ");
        return {s: fin(sub.s + " [" + mv + " to " + pv.v.b + "] " + fill(pv.o, sub)), hint: pv.v.b}; }),
    S("gi", "stop / remember / try / forget + -ing or to", 13, "verb + -ing vs verb + to (different meaning)", "The meaning changes.",
      ["stop smoking (quit) vs stop to smoke (pause to have a cigarette).", "remember doing (memory) vs remember to do (don't forget)."], "",
      fromList(GI)),
    S("rel", "Relative clauses", 14, "who / which / that / where / whose / when", "Adding information about a person, thing or place.",
      ["who = people, which = things, that = people or things (defining only), where = places, whose = possession.",
       "Commas = extra information (non-defining): my brother, who lives in London, ... - here you can't use 'that'.",
       "Object pronoun can be dropped: the film (that) we watched."], "\u0628\u0631\u0627\u06cc \u062a\u0648\u0636\u06cc\u062d \u062f\u0631\u0628\u0627\u0631\u0647\u0654 \u0634\u062e\u0635 \u06cc\u0627 \u0686\u06cc\u0632: who \u0628\u0631\u0627\u06cc \u0627\u0634\u062e\u0627\u0635\u060c which \u0628\u0631\u0627\u06cc \u0627\u0634\u06cc\u0627\u0621\u060c where \u0628\u0631\u0627\u06cc \u0645\u06a9\u0627\u0646.", fromList(REL)),
    S("inv", "Inversion (Never / Hardly / Not only)", 15, "negative adverb + auxiliary + subject", "Formal or dramatic emphasis, common in stories and speeches.",
      ["Never have I seen such a beautiful place.", "Hardly had we sat down when the phone rang.", "Not only did she win, but she also broke the record."], "",
      function (r) { var sub = pickSub(r), a = pickVerb(r, "e"), b = pickVerb(r, "e"), k = r(); var x;
        if (k < 0.3) x = "Not only [did " + sub.s + " " + a.v.b + "] " + fill(a.o, sub) + ", but " + sub.sp + " also " + b.v.past + " " + fill(b.o, sub);
        else if (k < 0.55) x = "Hardly [had " + sub.s + " " + a.v.pp + "] " + fill(a.o, sub) + " when " + one(r, ["the phone rang", "the doorbell rang", "the lights went out"]);
        else if (k < 0.8) x = "No sooner [had " + sub.s + " " + a.v.pp + "] " + fill(a.o, sub) + " than " + one(r, ["it started to rain", "the manager called", "the alarm went off"]);
        else x = "Never before [had " + sub.s + " " + a.v.pp + "] " + fill(a.o, sub) + " so quickly";
        return {s: fin(x), hint: a.v.b}; }),
    S("cleft", "Cleft sentences (It was... / What...)", 15, "It was X who/that... / What I need is...", "Focusing on one part of the sentence.",
      ["It was Sara who called (not someone else).", "What I love about Glasgow is the people."], "", withSub(CLEFT))
  ];
  G.structs = ST;
  G.byId = {};
  ST.forEach(function (s) { G.byId[s.id] = s; });

  // ---------- stories ----------
  // Each theme gives short verb phrases ("verb|rest"); the generator conjugates them for a random character.
  var THEMES = [
    {t: "{N}'s new job", img: "office desk laptop", job: "work|as a graphic designer for a small company in Glasgow",
      habit: ["start|work at half past eight", "check|{pos} emails on the train", "have|lunch with {pos} colleagues"], ut: ["work|in a busy restaurant", "do|night shifts in a hotel"],
      bg: ["prepare|a presentation for an important client", "design|a new logo for a client"], ev: ["the computer suddenly crashed", "all the lights went out", "the fire alarm went off"],
      before: ["save|most of the work", "send|the first draft to {pos} boss"], long: ["work|on the design"], dur: ["for almost five hours", "since early morning"],
      friend: [["{pos} manager, Paul", "he"], ["{pos} colleague Fiona", "she"]], say: [["will", "call|the IT department straight away"], ["m:can", "finish|it together tomorrow"]],
      pas: [["the problem", "fix|by a technician within an hour"], ["the meeting", "move|to the next day"]], ded: [["someone", "unplug|the main computer by mistake"]],
      reg: ["back|up {pos} work more often"], c3: [["back|up the files", "lose|so much work", 0, 1]], now: ["finish|three big projects", "get|a pay rise"],
      wish: ["have|a faster computer"], c2: [["get|a promotion", "buy|a flat near the office"]], plan: ["ask|for more responsibility"], nowc: "learn|new design software", fut: ["design|websites for twenty new clients"]},
    {t: "Moving flat", img: "moving boxes apartment", job: "live|in a small flat in the West End of Glasgow",
      habit: ["walk|to the park on Sunday mornings", "buy|fresh bread from the bakery downstairs"], ut: ["share|a house with four students", "live|with {pos} parents"],
      bg: ["carry|heavy boxes up the stairs", "pack|the last few boxes"], ev: ["the bottom of a box broke", "the lift stopped working", "it started to pour with rain"],
      before: ["label|every box", "book|a van for the whole day"], long: ["pack"], dur: ["for three days", "since six in the morning"],
      friend: [["{pos} friend Callum", "he"], ["{pos} neighbour Mrs Brown", "she"]], say: [["will", "bring|some pizza for everyone"], ["m:can", "lend|{o} a trolley"]],
      pas: [["the sofa", "carry|up four floors by two strong neighbours"], ["the keys", "hand|over at five o'clock"]], ded: [["the previous tenant", "leave|the heating on all summer"]],
      reg: ["hire|a removal company"], c3: [["hire|professional movers", "hurt|{pos} back", 0, 1]], now: ["unpack|almost everything", "meet|all {pos} neighbours"],
      wish: ["have|a bigger kitchen"], c2: [["have|more space", "invite|friends round for dinner"]], plan: ["paint|the bedroom"], nowc: "decorate|the flat bit by bit", fut: ["make|the flat feel like home"]},
    {t: "A weekend in the Highlands", img: "scottish highlands loch mountains", job: "work|in Glasgow but love|the countryside",
      habit: ["go|hiking once a month", "take|photos of mountains and lochs"], ut: ["hate|walking", "spend|every weekend indoors"],
      bg: ["climb|a steep path near Glencoe", "drive|along a narrow road by the loch"], ev: ["thick fog came down", "a deer ran across the road", "{pos} phone lost its signal"],
      before: ["check|the weather forecast", "tell|a friend about the route"], long: ["walk"], dur: ["for six hours", "since dawn"],
      friend: [["{pos} friend Ryan", "he"], ["the hotel owner, Morag", "she"]], say: [["will", "keep|a room free for {o}"], ["gt", "make|hot soup for everyone"]],
      pas: [["the road", "close|because of a landslide"], ["the walkers", "rescue|by a mountain team"]], ded: [["the storm", "knock|down the signal tower"]],
      reg: ["bring|a paper map"], c3: [["take|a paper map", "get|lost", 0, 1]], now: ["climb|five Munros", "see|golden eagles twice"],
      wish: ["live|closer to the mountains"], c2: [["have|a car", "go|to the Highlands every weekend"]], plan: ["walk|the West Highland Way"], nowc: "plan|{pos} next trip", fut: ["climb|ten more Munros"]},
    {t: "Dinner for eight", img: "dinner party table food", job: "love|cooking for friends",
      habit: ["cook|a big meal every Sunday", "try|a new recipe every week"], ut: ["burn|everything", "live|on takeaways"],
      bg: ["make|a Persian rice dish", "roast|a chicken in the oven"], ev: ["the smoke alarm went off", "the guests arrived an hour early", "the oven suddenly stopped working"],
      before: ["prepare|the salad", "lay|the table"], long: ["cook"], dur: ["since lunchtime", "for five hours"],
      friend: [["{pos} friend Leila", "she"], ["{pos} brother Darius", "he"]], say: [["will", "bring|dessert"], ["m:can", "help|with the washing-up"]],
      pas: [["the rice", "burn|at the bottom"], ["the dessert", "eat|in five minutes"]], ded: [["someone", "turn|the oven off by mistake"]],
      reg: ["start|cooking earlier"], c3: [["start|earlier", "panic|so much", 0, 1]], now: ["cook|for twenty people", "learn|to make perfect tahdig"],
      wish: ["have|a bigger table"], c2: [["have|a garden", "have|barbecues every weekend"]], plan: ["write|down all {pos} recipes"], nowc: "experiment|with Persian recipes", fut: ["cook|every dish in {pos} new cookbook"]},
    {t: "The driving test", img: "driving lesson car learner", job: "take|the bus to work every day",
      habit: ["practise|driving with {pos} dad on Saturdays", "watch|driving videos online"], ut: ["be|afraid of motorways", "think|driving was easy"],
      bg: ["drive|through the city centre", "reverse|into a parking space"], ev: ["a cyclist suddenly appeared", "a bus pulled out in front", "the traffic lights changed"],
      before: ["take|thirty lessons", "pass|the theory test"], long: ["practise"], dur: ["for months", "for over a year"],
      friend: [["{pos} instructor, Mr Grant", "he"], ["{pos} sister Mina", "she"]], say: [["will", "pass|easily"], ["gt", "book|another lesson"]],
      pas: [["the test", "cancel|because of snow"], ["the result", "send|by email"]], ded: [["the examiner", "notice|the mistake"]],
      reg: ["look|in the mirror more carefully"], c3: [["check|the mirror", "fail|the test", 0, 1]], now: ["drive|to Edinburgh twice", "buy|a small car"],
      wish: ["have|more confidence"], c2: [["have|a car", "visit|{pos} friends more often"]], plan: ["drive|around the North Coast 500"], nowc: "drive|to work every day", fut: ["drive|ten thousand miles"]},
    {t: "The lost phone", img: "city street bus stop", job: "commute|into the city centre every day",
      habit: ["listen|to podcasts on the bus", "check|{pos} phone a hundred times a day"], ut: ["write|everything on paper", "remember|phone numbers"],
      bg: ["wait|for the bus in the rain", "buy|a coffee near the station"], ev: ["{sp} realised {pos} phone wasn't in {pos} pocket", "a stranger called {pos} name", "the bus drove past without stopping"],
      before: ["write|{pos} email address inside the phone case", "save|all {pos} photos online"], long: ["look|for it"], dur: ["for over an hour", "all afternoon"],
      friend: [["the cafe owner", "she"], ["a police officer", "he"]], say: [["will", "keep|it safe"], ["prp", "find|a phone like that"]],
      pas: [["the phone", "find|under a seat"], ["the phone", "hand|in to the police"]], ded: [["someone", "pick|it up"]],
      reg: ["put|a password on it"], c3: [["turn|on tracking", "worry|so much", 0, 1]], now: ["buy|a phone case with a strap", "back|up all {pos} photos"],
      wish: ["remember|things better"], c2: [["lose|it again", "know|what to do"]], plan: ["write|down important numbers"], nowc: "use|{pos} phone less", fut: ["learn|all the important numbers"]},
    {t: "Training for a half marathon", img: "runners marathon city", job: "work|in an office in the city centre",
      habit: ["run|along the river three times a week", "stretch|before breakfast"], ut: ["get|out of breath on the stairs", "eat|a lot of junk food"],
      bg: ["run|up a long hill", "jog|through the park"], ev: ["{sp} twisted {pos} ankle", "a dog started chasing {o}", "it began to hail"],
      before: ["run|ten miles", "buy|new running shoes"], long: ["train"], dur: ["for four months", "since January"],
      friend: [["{pos} coach, Ben", "he"], ["{pos} friend Aisha", "she"]], say: [["will", "run|the race with {o}"], ["prp", "never see|such quick progress"]],
      pas: [["the race", "start|by a famous athlete"], ["the medals", "give|out at the finish line"]], ded: [["the heat", "affect|everyone"]],
      reg: ["drink|more water"], c3: [["warm|up properly", "get|injured", 0, 1]], now: ["run|three races", "lose|five kilos"],
      wish: ["be|faster"], c2: [["train|harder", "finish|in under two hours"]], plan: ["run|a full marathon"], nowc: "train|with a running club", fut: ["run|a thousand miles"]},
    {t: "Exam week at university", img: "university library students studying", job: "study|engineering at Strathclyde University",
      habit: ["go|to the library after lectures", "make|flashcards for every topic"], ut: ["leave|everything until the last minute", "study|with music on"],
      bg: ["revise|in the library", "write|the last answer"], ev: ["the fire alarm went off", "{pos} pen ran out", "the lights flickered"],
      before: ["finish|all the past papers", "make|a revision plan"], long: ["revise"], dur: ["for twelve hours a day", "for weeks"],
      friend: [["{pos} lecturer, Dr Khan", "she"], ["{pos} classmate Tom", "he"]], say: [["will", "pass|without any problems"], ["prp", "help|{o} a lot"]],
      pas: [["the exam", "postpone|for an hour"], ["the results", "publish|online"]], ded: [["the exam", "be|harder than last year"]],
      reg: ["sleep|more the night before"], c3: [["sleep|better", "make|so many silly mistakes", 0, 1]], now: ["pass|all {pos} exams", "get|a summer internship"],
      wish: ["have|more time"], c2: [["live|closer to campus", "go|to more lectures"]], plan: ["apply|for a master's degree"], nowc: "work|part-time in a cafe", fut: ["finish|{pos} degree"]},
    {t: "A friend's wedding", img: "scottish wedding ceremony", job: "work|as a nurse in Edinburgh",
      habit: ["meet|{pos} old school friends once a year", "send|cards for every birthday"], ut: ["hate|dancing", "be|very shy at parties"],
      bg: ["give|a speech", "dance|a ceilidh"], ev: ["the microphone stopped working", "the bride's dog ran in", "the rain started"],
      before: ["practise|the speech twenty times", "buy|a new outfit"], long: ["write|the speech"], dur: ["for weeks", "since the engagement"],
      friend: [["the groom, Hamid", "he"], ["the bride, Emma", "she"]], say: [["prp", "never laugh|so much"], ["will", "remember|this day forever"]],
      pas: [["the cake", "cut|at midnight"], ["the photos", "take|by a professional photographer"]], ded: [["the band", "play|for five hours"]],
      reg: ["wear|more comfortable shoes"], c3: [["wear|flat shoes", "hurt|{pos} feet", 0, 1]], now: ["be|to four weddings this year", "learn|three ceilidh dances"],
      wish: ["dance|better"], c2: [["get|married", "have|a small wedding on a beach"]], plan: ["visit|the couple in their new house"], nowc: "go|to dance classes", fut: ["save|enough for {pos} own wedding"]},
    {t: "Opening a small cafe", img: "small coffee shop interior", job: "dream|of running {pos} own business",
      habit: ["get|up at five to bake", "talk|to every customer"], ut: ["work|in a bank", "drink|instant coffee"],
      bg: ["serve|the first customers", "paint|the walls"], ev: ["the coffee machine broke", "a food critic walked in", "the water was cut off"],
      before: ["borrow|money from the bank", "do|a barista course"], long: ["plan|the cafe"], dur: ["for two years", "since university"],
      friend: [["{pos} business partner, Lucy", "she"], ["{pos} accountant, Mr Ross", "he"]], say: [["will", "make|a profit by summer"], ["gt", "design|the menu"]],
      pas: [["the cafe", "review|in a local newspaper"], ["the machine", "repair|the same day"]], ded: [["someone", "recommend|the cafe online"]],
      reg: ["buy|a second machine"], c3: [["have|a spare machine", "lose|customers", 0, 1]], now: ["serve|ten thousand coffees", "hire|two new staff"],
      wish: ["have|more seats"], c2: [["find|a bigger place", "open|in the evenings"]], plan: ["open|a second cafe"], nowc: "test|new recipes for the menu", fut: ["pay|back the loan"]},
    {t: "A visit to the doctor", img: "doctor surgery waiting room", job: "rarely get|ill",
      habit: ["drink|lots of water", "walk|to work"], ut: ["get|a cold every winter", "sleep|only five hours a night"],
      bg: ["sit|in the waiting room", "fill|in a long form"], ev: ["{pos} name was finally called", "a baby started crying", "the receptionist called {o} over"],
      before: ["book|the appointment online", "take|some painkillers"], long: ["feel|unwell"], dur: ["for about a week", "since the weekend"],
      friend: [["the doctor", "she"], ["the pharmacist", "he"]], say: [["will", "feel|better in a few days"], ["must", "rest|for a week"]],
      pas: [["a prescription", "give|to {o}"], ["blood tests", "do|the same day"]], ded: [["{sp}", "catch|a virus at work"]],
      reg: ["see|a doctor sooner"], c3: [["rest|more", "get|so ill", 0, 1]], now: ["feel|much better", "start|going to the gym"],
      wish: ["have|a healthier lifestyle"], c2: [["exercise|more", "feel|stronger"]], plan: ["eat|more vegetables"], nowc: "go|to the gym three times a week", fut: ["finish|the treatment"]},
    {t: "Winter without heating", img: "snow winter tenement window", job: "rent|an old flat with big windows",
      habit: ["wear|two jumpers at home in winter", "drink|hot tea all evening"], ut: ["love|winter", "keep|the heating on all day"],
      bg: ["have|a hot shower", "work|from home"], ev: ["the water went cold", "the boiler made a loud bang", "the radiators stopped working"],
      before: ["report|the problem to the landlord", "buy|an electric heater"], long: ["wait|for an engineer"], dur: ["for three days", "since Monday"],
      friend: [["the landlord, Mr Wilson", "he"], ["{pos} neighbour Sophie", "she"]], say: [["will", "send|an engineer tomorrow"], ["m:can", "lend|{o} a heater"]],
      pas: [["the boiler", "replace|after a week"], ["a new part", "order|from England"]], ded: [["the pipes", "freeze|in the night"]],
      reg: ["have|the boiler checked in autumn"], c3: [["get|the boiler serviced", "freeze|all week", 0, 1]], now: ["buy|thick curtains", "save|money on bills"],
      wish: ["have|a modern flat"], c2: [["own|the flat", "install|a new heating system"]], plan: ["move|somewhere warmer"], nowc: "look|for a new flat", fut: ["find|a better flat"]}
  ];
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  function vp2(s) { var p = s.split("|"); return {v: V(p[0]), o: p[1] || ""}; }
  // conjugate "verb|rest" (supports two joined phrases "a|b but love|c")
  function cj(sub, s, T, F, opt) {
    if (s.indexOf(" but ") > 0 && s.indexOf("|") !== s.lastIndexOf("|")) {
      var parts = s.split(" but "), a = vp2(parts[0]), b = vp2(parts[1]);
      return clause(sub, chain(sub, a.v, T, F || "aff"), F || "aff", fill(a.o, sub), opt) + " but [" + chain(sub, b.v, T, "aff").join(" ") + "] " + fill(b.o, sub);
    }
    var x = vp2(s);
    if (x.v.b.indexOf("never ") === 0) { var vv = V(x.v.b.slice(6)); return clause(sub, chain(sub, vv, T, "aff"), "aff", fill(x.o, sub), {adv: "never", subj: opt && opt.subj}); }
    if (x.v.b.indexOf("rarely ") === 0) { var v2 = V(x.v.b.slice(7)); return (opt && opt.subj || sub.s) + " rarely [" + chain(sub, v2, T, "aff").join(" ") + "] " + fill(x.o, sub); }
    return clause(sub, chain(sub, x.v, T, F || "aff"), F || "aff", fill(x.o, sub), opt);
  }
  function L(s, id, d, why) { return {s: fin(s), id: id, d: d, why: why}; }
  G.story = function (seed) {
    var r = rng(seed), th = THEMES[seed % THEMES.length], nm = pickName(r), sp = pron(nm.pr), fr = one(r, th.friend), frs = pron(fr[1]);
    var frName = fill(fr[0], nm), N = nm.s, SP = cap(sp.s);
    if (frName.indexOf(", ") > 0) frName += ",";
    var me = {s: N, sp: sp.s, o: sp.o, pos: sp.pos, p: 3, n: sp.n, pr: nm.pr}, he = {s: sp.s, sp: sp.s, o: sp.o, pos: sp.pos, p: 3, n: sp.n, pr: nm.pr};
    var day = one(r, DAYS), bg = one(r, th.bg), ev = fill(one(r, th.ev), he), before = one(r, th.before), lg = one(r, th.long), dur = one(r, th.dur);
    var say = one(r, th.say), pas = one(r, th.pas), ded = one(r, th.ded), reg = one(r, th.reg), c3 = one(r, th.c3), now = one(r, th.now), c2 = one(r, th.c2);
    var lines = [], qs = [];
    var lgv = vp2(lg), lgFull = lgv.v.b + (lgv.o ? " " + fill(lgv.o, he) : "");
    lines.push(L(cj(me, th.job, "pres"), "pres", "pres", "Present simple: a permanent fact about " + N + "."));
    lines.push(L(cj(he, one(r, th.habit), "pres"), "pres", "pres", "Present simple: a routine or habit."));
    lines.push(L(cj(he, one(r, th.ut), "ut") + ", but not any more", "ut", "ut", "used to: a past habit or state that is not true now."));
    var bgv = vp2(bg);
    lines.push(L("Last " + day + ", " + cj(he, bg, "pc", "aff", {subj: sp.s}) + " when " + ev, "pc", "pc", "Past continuous (longer background action) + past simple (the short action that interrupted it)."));
    qs.push(["What was " + N + " doing when " + ev + "?", fin(SP + " was " + bgv.v.ing + " " + fill(bgv.o, he))]);
    var bv = vp2(before);
    lines.push(L(one(r, ["Luckily, ", "Fortunately, ", ""]) + cj(he, before, "pp", "aff", {adv: "already"}) + " " + one(r, ["before that", "earlier that day", "the day before"]), "pp", "pp", "Past perfect: this happened BEFORE the other past events."));
    qs.push(["What had " + N + " already done?", fin(SP + " had already " + bv.v.pp + " " + fill(bv.o, he))]);
    lines.push(L(/hour|morning|dawn/.test(dur) ? cj(he, lg, "ppc") + " " + dur + ", so " + sp.s + " " + info(sp).BEs + " exhausted" : "By then, " + cj(he, lg, "ppc", "aff", {subj: sp.s}) + " " + dur, "ppc", "ppc", "Past perfect continuous: how long an activity had continued up to that past moment - and its result."));
    qs.push(["How long had " + N + " been " + lgv.v.ing + (lgv.o ? " " + fill(lgv.o, he) : "") + "?", fin(SP + " had been " + lgv.v.ing + (lgv.o ? " " + fill(lgv.o, he) : "") + " " + dur)]);
    var sv = vp2(say[1]), T2 = BACK[say[0]] || (say[0] === "must" ? "hdt" : say[0]);
    var dsub = pron("I"), direct = cap(plain(cj(dsub, say[1].replace("{o}", "you"), say[0] === "must" ? "m:must" : say[0], "aff")));
    var repl = cj(frs, say[1].replace("{o}", sp.o), T2, "aff", {subj: frs.s}).replace("{o}", sp.o).replace(" tomorrow", " the next day");
    lines.push(L(cap(frName) + " said that " + repl, "rss", "rs", 'Reported speech: "' + direct + '" becomes "' + plain(repl) + '" - the tense moves one step back.'));
    qs.push(["What did " + frName + " say?", fin(cap(frs.s) + " said that " + plain(repl))]);
    var pv = vp2(pas[1]), psub = {s: fill(pas[0], he), p: 3, n: 1, pr: "it", pos: "its"};
    if (/s$/.test(pas[0]) && !/ss$/.test(pas[0])) psub.n = 2;
    lines.push(L(cap(clause(psub, pchain(psub, pv.v, "ps", "aff"), "aff", fill(pv.o, he))), "pvps", "pv", "Passive: the focus is on what happened to the thing, not who did it."));
    var dv = vp2(ded[1]);
    lines.push(L(cap(fill(ded[0], he)) + " [must have " + dv.v.pp + "] " + fill(dv.o, he), "mustv", "md", "must have + past participle: a confident guess about the past."));
    var rv = vp2(reg);
    lines.push(L(SP + " thinks " + sp.s + " [should have " + rv.v.pp + "] " + fill(rv.o, he), "shv", "sh", "should have + past participle: regret - it didn't happen."));
    var a = vp2(c3[0]), b = vp2(c3[1]);
    lines.push(L("If " + sp.s + " [had " + a.v.pp + "] " + fill(a.o, he) + ", " + sp.s + " [" + (c3[3] ? "wouldn't" : "would") + " have " + b.v.pp + "] " + fill(b.o, he), "c3", "c3",
      "Third conditional: an imaginary past and its imaginary result."));
    var nv = vp2(now);
    lines.push(L("Since then, " + cj(he, now, "prp", "aff", {subj: sp.s}), "prp", "prp", "Present perfect: from that past moment up to now, no finished time."));
    var nc = vp2(th.nowc);
    lines.push(L(SP + " [" + info(sp).HAVE + " been " + nc.v.ing + "] " + fill(nc.o, he) + " " + one(r, ["recently", "lately", "since then"]), "prpc", "prpc", "Present perfect continuous: an activity that started recently and is still going on."));
    var wv = vp2(one(r, th.wish)), wpast = wv.v.b === "be" ? "were" : wv.v.past;
    lines.push(L(SP + " " + (info(sp).s3 ? "wishes" : "wish") + " " + sp.s + " [" + wpast + "] " + fill(wv.o, he), "wish", "sh", "wish + past simple: wanting the present to be different."));
    var x = vp2(c2[0]), y = vp2(c2[1]);
    lines.push(L("If " + sp.s + " [" + (x.v.b === "be" ? "were" : x.v.past) + "] " + fill(x.o, he) + ", " + sp.s + " [would " + y.v.b + "] " + fill(y.o, he), "c2", "c2",
      "Second conditional: an imaginary present or future situation."));
    var pl = vp2(one(r, th.plan));
    lines.push(L("Next " + one(r, ["month", "year", "spring", "summer"]) + ", " + sp.s + " [" + info(sp).BEp + " going to " + pl.v.b + "] " + fill(pl.o, he), "gt", "gt", "be going to: a plan " + N + " has already decided (doing something, not going somewhere)."));
    qs.push(["What is " + N + " going to do?", fin(SP + " is going to " + pl.v.b + " " + fill(pl.o, he)).replace(" is going", " " + info(sp).BEp + " going")]);
    var fv = vp2(one(r, th.fut));
    lines.push(L("And by " + one(r, ["the end of next year", "this time next year", "2030"]) + ", " + sp.s + " [will have " + fv.v.pp + "] " + fill(fv.o, he), "fp", "wl", "Future perfect: something finished before a future time."));
    return {t: fill(th.t, me).replace(/^(\w)/, function (m) { return m.toUpperCase(); }), img: th.img, lines: lines, qs: qs, who: N};
  };
  G.themes = THEMES.length;
  window.GRAM = G;
})();
