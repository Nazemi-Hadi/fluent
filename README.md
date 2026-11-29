# Fluent

Personal speaking & listening coach (PWA). Live at https://nazemi-hadi.github.io/fluent/. 16-week plan, 200 new words a day, no time cap.

Daily parts: New words (sort / learn / review), Sentence structures, Sound & shadowing, Stories & analysis, Topics & role-play.

- `course.js` - weeks, everyday chunks (weeks 1-4), tense prompts, shadowing, topics, role-plays, ear phrases, listening sources.
- `extras.js` - 160 extra phrases per week (phrasal verbs, collocations, idioms, spoken British, linking phrases) for weeks 1-4, plus memory and past/present/future speaking prompts.
- `words.js` - GENERATED: the Oxford 5000 B2-C1 additions (2,000 words from American_Oxford_5000.pdf) in study order, with definitions per part of speech (dictionaryapi.dev, Wiktionary fallback), IPA/audio, UK spellings and Persian meanings (Google Translate); plus Persian meanings for every phrase. Rebuild with the scripts in the session scratchpad (`build.py`).
- `app.js` - the app. Daily new words come from one study queue (chunks + extras + Oxford, ~100 per course day); self-paced, so you can learn ahead. Progress in localStorage `fluent.v1`, recordings in IndexedDB `fluent`.
- Keep all files ASCII-only (non-ASCII data is \u-escaped in words.js). Bump `CACHE` in `sw.js` on every change.
- `structures.js` - 16 sentence structures and 21 daily stories (16 sentences, one per structure, plus an 8-line dialogue). `[answer|hint]` marks the drill gap.
- `course2.js` - topics, role-plays and sound notes for weeks 5-16, minimal pairs for all weeks.
- Word sources (tools/): `ox.json` (Oxford 5000 B2-C1 from American_Oxford_5000.pdf), `newwords.json` (4000 Essential English Words 1-6, OCR'd from the book indexes with Windows OCR, plus 7 TOEFL/TPO lists from D:/vocab). `steady.py newitems.json` fills the caches (slow, rate-limited), then `python build.py ../words.js`.
