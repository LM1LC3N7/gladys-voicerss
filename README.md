# VoiceRSS for Gladys Assistant

Unofficial [Gladys Assistant](https://gladysassistant.com) integration: a **text-to-speech provider** (manifest type `tts`)
that speaks the Gladys announcements with the voices of
[VoiceRSS](https://www.voicerss.org), with your own API key (the free plan
gives 350 requests a day).

VoiceRSS and its logo are trademarks of their respective owner. This integration is unofficial and is not affiliated with, endorsed or sponsored by VoiceRSS.

- A voice for French, English and German, or one voice for every announcement
  among the 100 voices of the 49 VoiceRSS languages (Spanish, Italian, Dutch,
  Polish, Japanese…); speaking rate from -10 to 10;
- a daily request limit kept in `/data` (350 by default: the free plan), the
  same text in the same voice replayed from memory, no retry that would spend
  one more request;
- the official API through Node's own `fetch`, the key in the body of a POST,
  never in a URL: no dependency beyond the Gladys SDK.

Needs Gladys 5.3.0 or later. Never tested with a real VoiceRSS key yet.

Documentation: [English](docs/en.md) · [Français](docs/fr.md).

## Development

```bash
npm install
npm test            # node --test
npm run lint
npm run format:check
npm run mutants     # mutation check of the guards (scripts/mutants.json), with memcap
npm run cover       # regenerates cover.png
```

Rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md).
Open points and decisions: [TODO.md](TODO.md).

## Credits and license

Apache-2.0 ([LICENSE](LICENSE)). See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
