# Parallel helper: Persian translations for the new words, starting from the END of the list (steady.py starts at the front).
import json, os, sys, time, urllib.request, urllib.parse
items = json.load(open("newitems.json"))[::-1]
C = "cache_tr2.json"
def load(f):
    for a in range(5):
        try: return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
        except Exception: time.sleep(2)   # the other job may be writing this file
    raise SystemExit("could not read " + f + " - not starting with an empty cache")
out = load(C)
n = 0
for it in items:
    k = it["w"]
    if k in out: continue
    tr = load("cache_tr.json") if n % 100 == 0 or n == 0 else tr
    if k in tr: print("met steady.py at", k, flush=True); break
    u = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fa&dt=t&dt=bd&q=" + urllib.parse.quote(k)
    try:
        out[k] = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read().decode("utf-8"))
    except Exception as e:
        print("pause", k, e, flush=True); time.sleep(300); continue
    n += 1; time.sleep(1.0)
    if n % 100 == 0: json.dump(out, open(C, "w", encoding="utf-8")); print(n, k, flush=True)
json.dump(out, open(C, "w", encoding="utf-8")); print("done", len(out), flush=True)
