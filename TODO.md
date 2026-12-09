# TODO

## Before announcing

- [ ] Test on a real Gladys 5.3+ with a real VoiceRSS key (free plan): the
      Test button, a "Play a notification" scene action on a Sonos or Cast
      speaker, a wrong key, a voice for every announcement (Spanish).
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store
      (after the first release: the store validator needs the GHCR image).
- [ ] Store fields left out of the manifest on purpose (Louis' rule):
      keywords `VoiceRSS`, `TTS`, `text-to-speech`, `synthèse vocale`,
      `multilingual`; no `countries` (worldwide).

## To confirm on a real key (built without one)

- [ ] The HTTP status VoiceRSS answers with its "ERROR: " texts (200
      assumed; any status is handled: the text wins over the status).
- [ ] That a POST with a form body is accepted as documented ("POST: form
      parameters"), with `charset=UTF-8` in the `Content-Type`.
- [ ] The `Content-Type` of the clip (the MP3 is checked by its bytes, ID3 or
      an MPEG frame, whatever the type).
- [ ] Whether an answered error counts against the daily quota (assumed not:
      given back locally) and at what hour the VoiceRSS day starts (unknown:
      the local limit uses the UTC day; the quota pause lasts 1 h to 6 h).
- [ ] The voice list against the documentation again (49 languages, 100
      voices on 2026-12-02).

## Later

- A sentence of the Test button in the language of the override voice
  (English for a voice other than French or German today).
- SSML (`ssml=true`, paid plans only).

## Decisions

- **0.1.0 set by hand** in package.json, package-lock.json and the manifest
  (`docker_image` `ghcr.io/lm1lc3n7/gladys-voicerss:0.1.0`); the Release
  workflow takes over afterwards. SDK `^0.16.1` (latest on npm, 2026-12-02).
- **`gladys_version: ">=5.3.0"`**: the `tts` type arrived with Gladys 5.3.0.
- **Written from the template and the documentation only**: the Gladys 3
  module GSmurf/gladys-voicerss (2017) was neither read nor reused. The
  structure, guards and tests follow gladys-azure-speech (same author, same
  repository owner), adapted to a daily request quota.
- **POST with a form body, never GET**: the documentation offers both; with a
  POST the key and the text never appear in a URL (proxy logs, error messages
  of `fetch`). An error never carries the URL nor the key: only fixed codes
  (`network`, `ECONNRESET`, `key_unknown`…). HTTPS endpoint
  `https://api.voicerss.org/`.
- **`redirect: 'manual'`**: fetch would carry the form body (the key) to a
  redirect target; a 3xx is a bad answer.
- **No retry anywhere**: a retried request spends one more of the daily
  quota and the answer must fit the 30 s of Gladys (25 s budget).
- **The daily limit is a local guard**, one request per announcement not
  served from memory (VoiceRSS counts requests, not characters), counted
  before the request leaves, per UTC day, kept in `/data`; a later day in
  `/data` (clock behind) is never overwritten, a day further ahead is carried
  over onto today. Given back when VoiceRSS answered an error or the
  connection never opened; kept on a timeout, a cut connection, or a 200
  whose clip is unusable. Default 350 (the free plan).
- **Error texts**: VoiceRSS answers "ERROR: …" (status not documented).
  The first 1 KB of an answer other than 200 is read for it, the whole
  bounded body of a 200. Only "The API key is not available" and "The
  account is inactive" refuse the key; "requests count limitation is
  exceeded" / "subscription is expired" pause (1 h doubled up to 6 h: the
  VoiceRSS reset hour is unknown); the others are "invalid" with a fixed code.
  A 401/403 without such a text is "denied", never a refusal.
- **Refused key**: two 8-bit fingerprints (labels `a` and `b`) of an HMAC-SHA-256
  under a random salt in `/data` (never the key; the full hash stays in
  memory only, never in `/data` nor a log). After a restart, refused only if
  both match: another key collides with probability 1/65,536; the Test button
  clears it. A one-fingerprint `/data` of an older version is ignored. In the
  same process, a new key is compared with the full hash: always tried.
  A 429/5xx pause never shortens a longer pause already running (quota).
- **/data unreadable at start**: the daily counter restarts from 0 (alarm
  before quota, status "not saved"); a free key has no billing: accepted.
- **Pause** after 429/5xx: 60 s doubled up to 1 h, a `Retry-After` honored up
  to 6 h; on every path, the Test button included.
- **Voices**: one select per Gladys language (its variants: fr-fr, fr-ca,
  fr-ch…), plus "every announcement in this voice" among all 100 voices for
  the languages Gladys does not speak. Stored as `<hl>:<voice>` (e.g.
  `fr-fr:Bette`), split before the request.
- **Speaking rate**: a number field from -10 to 10 (the VoiceRSS `r`), strict
  whole number.
- **MP3 24 kHz 16 bit mono** (`c=MP3`, `f=24khz_16bit_mono`): small clips
  every speaker plays. The clip is recognised by its bytes (ID3 or MPEG frame
  sync), not by its `Content-Type`.
- **Cache**: 20 clips, 20 MB of base64, 24 h, in memory only; identical
  requests at the same moment share the request in flight.
- **/data never blocks a synthesis**: the count is checked in memory; the
  write is awaited 1 s at most; the status says when the counter is not saved.
- **No call at start-up or on a schedule**: the key is checked by the first
  announcement or the Test button. The status says "Ready", not "Connected".
- **No categories beyond `assistants`** (the spec of the `tts` type).
- Official logo (rule of Louis 2026-12-05): permitted. Logo = header image of https://www.voicerss.org (images/logo.png, unmodified); no press kit; https://www.voicerss.org/terms.aspx only has a general clause (no redistribution of the site content without consent), nothing on logos. Trademark owner not readable (footer: "Voice RSS © 2010-2026", the terms say only "the Company"): notice says "their respective owner".
