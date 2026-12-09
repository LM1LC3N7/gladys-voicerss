# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-09

### Changed

- Cover: the official logo of VoiceRSS (with its trademark notice)

## [0.1.1] - 2026-12-02

### Added

- First version: VoiceRSS as the text-to-speech provider of Gladys (type
  `tts`, Gladys 5.3.0+), with the user's own API key (official API, MP3
  24 kHz mono, the key in the body of a POST, never in a URL).
- A voice for each Gladys language (French, English, German) and one for an
  unknown language, or one voice for every announcement among the 100 voices
  of the 49 VoiceRSS languages; speaking rate from -10 to 10.
- Quota guards: a daily request limit kept in `/data` (350 by default, the
  free plan), clips replayed from memory for the same text and voice,
  identical requests at the same moment sharing one request, no retry, at
  most 2 requests at once.
- A key VoiceRSS refuses (unknown key, inactive account) never sent again
  until it changes or the Test button succeeds; a pause when VoiceRSS says
  the daily quota is used up (1 h, doubled up to 6 h) and after a throttling
  or a server error (60 s doubled up to 1 h, `Retry-After` up to 6 h), kept
  across a restart.
- "Test the voice" button.

[Unreleased]: https://github.com/LM1LC3N7/gladys-voicerss/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-voicerss/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-voicerss/releases/tag/v0.1.1
