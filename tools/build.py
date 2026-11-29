# Build fluent/words.js: every single word (Oxford 5000 B2-C1, 4000 Essential English Words 1-6, TOEFL/TPO lists)
# in study order with dictionary data, plus Persian meanings for all phrases.
# Usage: python build.py ../words.js   (run from tools/, caches are filled by steady.py)
import json, random, sys, os
from wordfreq import zipf_frequency as zf
OUT = sys.argv[1]
def load(f): return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
ox = json.load(open("ox.json"))
new = load("newwords.json")               # word -> sources, e.g. ["E1", "T"]
cache, wk, tr, tt, phr = load("cache_ox.json"), load("cache_wk.json"), load("cache_tr.json"), load("cache_tt.json"), load("cache_phr.json")
for k, v in load("cache_tr2.json").items(): tr.setdefault(k, v)
UK = {"aluminum": "aluminium", "catalog": "catalogue", "councilor": "councillor", "counseling": "counselling",
      "counselor": "counsellor", "endeavor": "endeavour", "enroll": "enrol", "favorable": "favourable", "flavor": "flavour",
      "fulfill": "fulfil", "harbor": "harbour", "liter": "litre", "rumor": "rumour", "skeptical": "sceptical",
      "tumor": "tumour", "fiber": "fibre", "neighboring": "neighbouring", "color": "colour", "honor": "honour",
      "labor": "labour", "neighbor": "neighbour", "behavior": "behaviour", "center": "centre", "theater": "theatre",
      "meter": "metre", "defense": "defence", "license": "licence", "offense": "offence", "gray": "grey",
      "program": "programme", "traveler": "traveller", "jewelry": "jewellery", "humor": "humour", "favor": "favour",
      "vapor": "vapour", "armor": "armour", "odor": "odour", "vigor": "vigour", "rigor": "rigour", "fervor": "fervour",
      "valor": "valour", "savior": "saviour", "mold": "mould", "plow": "plough", "pajamas": "pyjamas", "cozy": "cosy",
      "maneuver": "manoeuvre", "anesthetic": "anaesthetic", "esthetic": "aesthetic", "archeology": "archaeology",
      "archeological": "archaeological", "judgment": "judgement", "catalogue": "", "dialog": "dialogue", "sulfur": "sulphur"}
SKIP = {"hopefully"}  # already taught as a course chunk
POSMAP = {"noun": "noun", "verb": "verb", "adjective": "adjective", "adverb": "adverb", "preposition": "preposition",
          "conjunction": "conjunction", "pronoun": "pronoun", "determiner": "determiner", "exclamation": "interjection", "number": "numeral"}
OKPOS = ("noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "interjection")
def clean(w):
    h = ""
    if " (" in w: w, h = w.split(" (", 1); h = h.rstrip(")")
    while w and w[-1].isdigit(): w = w[:-1]
    return w.strip(), h

def defs_for(key, d, poslist, single):
    out = []
    for pos in poslist:
        ms = [m for e in d for m in e.get("meanings", []) if m.get("partOfSpeech") == POSMAP.get(pos, pos)]
        ds = [x for m in ms for x in m.get("definitions", [])]
        if not ds:
            for wpos, wdefs in wk.get(key, []):
                if wpos == POSMAP.get(pos, pos) and wdefs:
                    out.append([pos, wdefs[0][0], wdefs[0][1]])
                    if len(wdefs) > 1 and single: out.append([pos, wdefs[1][0], wdefs[1][1]])
                    break
            continue
        ex = ds[0].get("example") or ""
        out.append([pos, ds[0]["definition"], ex])
        sec = next((x for x in ds[1:5] if x.get("example") and len(x["definition"]) < 130), None)
        if sec and len(out) < 3 and single:
            out.append([pos, sec["definition"], sec["example"]])
        elif not ex:
            out[-1][2] = next((x["example"] for x in ds[1:4] if x.get("example")), "")
    return out

def persian(t, poslist):
    if not t: return ""
    bd = t[1] if len(t) > 1 and isinstance(t[1], list) else []
    parts = []
    for pos in poslist:
        for b in bd:
            if b and b[0] == pos and b[1]: parts.append(", ".join(b[1][:3]))
    return " / ".join(parts) or (t[0][0][0] if t[0] and t[0][0] and t[0][0][0] else "")

def row(key, w, hint, poslist, levels, src):
    c = cache.get(key, {})
    d = c.get("d") or []
    if not poslist:  # words from 4000E / TOEFL: take the parts of speech the dictionary lists first
        seen = []
        for e in d:
            for m in e.get("meanings", []):
                p = m.get("partOfSpeech")
                if p in OKPOS and p not in seen: seen.append(p)
        if not seen:
            for wpos, _ in wk.get(key, []):
                if wpos in OKPOS and wpos not in seen: seen.append(wpos)
        poslist = [p.replace("interjection", "exclamation") for p in seen[:2]]
    ph = [p for e in d for p in e.get("phonetics", [])]
    uk = next((p for p in ph if p.get("audio", "").endswith("-uk.mp3")), None)
    au = uk or next((p for p in ph if p.get("audio")), None)
    ipa = (uk or {}).get("text") or next((p.get("text") for p in ph if p.get("text")), "") or (d[0].get("phonetic", "") if d else "")
    defs = defs_for(key, d, list(dict.fromkeys(poslist)), len(poslist) == 1)
    if defs and not any(x[2] for x in defs) and tt.get(w): defs[0][2] = tt[w][0]
    fa = persian(c.get("t") or tr.get(key), list(dict.fromkeys(poslist)))
    return {"w": w, "h": hint, "p": ",".join(poslist), "l": ",".join(levels), "i": ipa, "a": (au or {}).get("audio", ""),
            "d": defs, "f": fa, "uk": UK.get(w, ""), "s": ",".join(src), "dead": bool(c.get("d404")) and not wk.get(key) and not defs}

rows = []
built = load("ox_built.json")   # Oxford rows from the earlier full build (recovered from git b461689)
for o in ox:
    w, hint = clean(o["w"])
    if w in SKIP: continue
    r = row(o["w"], w, hint, o["pos"], o["lv"], ["O"])
    old = built.get(w)
    if old and not r["d"]:
        r.update({"i": old["i"], "a": old["a"], "d": old["d"], "f": old["f"] or r["f"], "uk": old.get("uk", r["uk"])})
    rows.append(r)
oxset = {r["w"].lower() for r in rows}
for w, src in new.items():
    if w in oxset or w in SKIP: continue
    r = row(w, w, "", [], [], src)
    if r["dead"] and src == ["T"]: continue        # TOEFL extraction noise that no dictionary knows
    rows.append(r)
for r in rows: r.pop("dead", None)

# Study order: most useful (frequent) words first, word families kept together, levels mixed within a band.
for r in rows: r["z"] = zf(r["w"], "en")
rows.sort(key=lambda r: r["w"].lower())
clusters, cur = [], []
for r in rows:
    if cur and len(cur) < 6 and len(r["w"]) >= 5 and r["w"][:5].lower() == cur[-1]["w"][:5].lower():
        cur.append(r)
    else:
        if cur: clusters.append(cur)
        cur = [r]
clusters.append(cur)
rnd = random.Random(4000)
rnd.shuffle(clusters)
clusters.sort(key=lambda c: -round(max(x["z"] for x in c) * 2) / 2)   # 0.5-wide frequency bands, shuffled inside
order = [r for c in clusters for r in c]
for r in order: r.pop("z", None)
js = "// Generated by tools/build.py - Oxford 5000 B2-C1, 4000 Essential English Words 1-6 and TOEFL/TPO lists, with dictionary data and Persian. Do not edit.\n"
js += "COURSE.lex = " + json.dumps(order, ensure_ascii=True, separators=(",", ":")) + ";\n"
js += "COURSE.fa = " + json.dumps(phr, ensure_ascii=True, separators=(",", ":")) + ";\n"
open(OUT, "w", encoding="ascii").write(js)
print(len(order), "words; with definitions:", sum(1 for r in order if r["d"]), "with Persian:", sum(1 for r in order if r["f"]),
      "with IPA:", sum(1 for r in order if r["i"]), "with example:", sum(1 for r in order if any(x[2] for x in r["d"])))
print("sources:", {k: sum(1 for r in order if k in r["s"].split(",")) for k in ["O", "E1", "E2", "E3", "E4", "E5", "E6", "T"]})
