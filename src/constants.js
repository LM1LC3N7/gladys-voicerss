// -----------------------------------------------------------------------------
// Fixed values: the VoiceRSS languages and voices, the voices offered per
// Gladys language, and the limits the integration holds itself to.
//
// The languages and voices are those of the official documentation
// (https://www.voicerss.org/api/, read on 2026-12-02): `hl` code, voices
// (F female, M male), the first one being the default of the language.
// -----------------------------------------------------------------------------

/** Every VoiceRSS language: name (en, fr) and voices `[name, 'F'|'M']`. */
export const VOICERSS_LANGUAGES = {
  'ar-eg': { en: 'Arabic (Egypt)', fr: 'Arabe (Égypte)', voices: [['Oda', 'F']] },
  'ar-sa': { en: 'Arabic (Saudi Arabia)', fr: 'Arabe (Arabie saoudite)', voices: [['Salim', 'M']] },
  'bg-bg': { en: 'Bulgarian', fr: 'Bulgare', voices: [['Dimo', 'M']] },
  'ca-es': { en: 'Catalan', fr: 'Catalan', voices: [['Rut', 'F']] },
  'zh-cn': {
    en: 'Chinese (China)',
    fr: 'Chinois (Chine)',
    voices: [
      ['Luli', 'F'],
      ['Shu', 'F'],
      ['Chow', 'F'],
      ['Wang', 'M'],
    ],
  },
  'zh-hk': {
    en: 'Chinese (Hong Kong)',
    fr: 'Chinois (Hong Kong)',
    voices: [
      ['Jia', 'F'],
      ['Xia', 'F'],
      ['Chen', 'M'],
    ],
  },
  'zh-tw': {
    en: 'Chinese (Taiwan)',
    fr: 'Chinois (Taïwan)',
    voices: [
      ['Akemi', 'F'],
      ['Lin', 'F'],
      ['Lee', 'M'],
    ],
  },
  'hr-hr': { en: 'Croatian', fr: 'Croate', voices: [['Nikola', 'M']] },
  'cs-cz': { en: 'Czech', fr: 'Tchèque', voices: [['Josef', 'M']] },
  'da-dk': { en: 'Danish', fr: 'Danois', voices: [['Freja', 'F']] },
  'nl-be': { en: 'Dutch (Belgium)', fr: 'Néerlandais (Belgique)', voices: [['Daan', 'M']] },
  'nl-nl': {
    en: 'Dutch (Netherlands)',
    fr: 'Néerlandais (Pays-Bas)',
    voices: [
      ['Lotte', 'F'],
      ['Bram', 'M'],
    ],
  },
  'en-au': {
    en: 'English (Australia)',
    fr: 'Anglais (Australie)',
    voices: [
      ['Zoe', 'F'],
      ['Isla', 'F'],
      ['Evie', 'F'],
      ['Jack', 'M'],
    ],
  },
  'en-ca': {
    en: 'English (Canada)',
    fr: 'Anglais (Canada)',
    voices: [
      ['Rose', 'F'],
      ['Clara', 'F'],
      ['Emma', 'F'],
      ['Mason', 'M'],
    ],
  },
  'en-gb': {
    en: 'English (Great Britain)',
    fr: 'Anglais (Royaume-Uni)',
    voices: [
      ['Alice', 'F'],
      ['Nancy', 'F'],
      ['Lily', 'F'],
      ['Harry', 'M'],
    ],
  },
  'en-in': {
    en: 'English (India)',
    fr: 'Anglais (Inde)',
    voices: [
      ['Eka', 'F'],
      ['Jai', 'F'],
      ['Ajit', 'M'],
    ],
  },
  'en-ie': { en: 'English (Ireland)', fr: 'Anglais (Irlande)', voices: [['Oran', 'M']] },
  'en-us': {
    en: 'English (United States)',
    fr: 'Anglais (États-Unis)',
    voices: [
      ['Linda', 'F'],
      ['Amy', 'F'],
      ['Mary', 'F'],
      ['John', 'M'],
      ['Mike', 'M'],
    ],
  },
  'fi-fi': { en: 'Finnish', fr: 'Finnois', voices: [['Aada', 'F']] },
  'fr-ca': {
    en: 'French (Canada)',
    fr: 'Français (Canada)',
    voices: [
      ['Emile', 'F'],
      ['Olivia', 'F'],
      ['Logan', 'F'],
      ['Felix', 'M'],
    ],
  },
  'fr-fr': {
    en: 'French (France)',
    fr: 'Français (France)',
    voices: [
      ['Bette', 'F'],
      ['Iva', 'F'],
      ['Zola', 'F'],
      ['Axel', 'M'],
    ],
  },
  'fr-ch': { en: 'French (Switzerland)', fr: 'Français (Suisse)', voices: [['Theo', 'M']] },
  'de-at': { en: 'German (Austria)', fr: 'Allemand (Autriche)', voices: [['Lukas', 'M']] },
  'de-de': {
    en: 'German (Germany)',
    fr: 'Allemand (Allemagne)',
    voices: [
      ['Hanna', 'F'],
      ['Lina', 'F'],
      ['Jonas', 'M'],
    ],
  },
  'de-ch': { en: 'German (Switzerland)', fr: 'Allemand (Suisse)', voices: [['Tim', 'M']] },
  'el-gr': { en: 'Greek', fr: 'Grec', voices: [['Neo', 'M']] },
  'he-il': { en: 'Hebrew', fr: 'Hébreu', voices: [['Rami', 'M']] },
  'hi-in': {
    en: 'Hindi',
    fr: 'Hindi',
    voices: [
      ['Puja', 'F'],
      ['Kabir', 'M'],
    ],
  },
  'hu-hu': { en: 'Hungarian', fr: 'Hongrois', voices: [['Mate', 'M']] },
  'id-id': { en: 'Indonesian', fr: 'Indonésien', voices: [['Intan', 'M']] },
  'it-it': {
    en: 'Italian',
    fr: 'Italien',
    voices: [
      ['Bria', 'F'],
      ['Mia', 'F'],
      ['Pietro', 'M'],
    ],
  },
  'ja-jp': {
    en: 'Japanese',
    fr: 'Japonais',
    voices: [
      ['Hina', 'F'],
      ['Airi', 'F'],
      ['Fumi', 'F'],
      ['Akira', 'M'],
    ],
  },
  'ko-kr': { en: 'Korean', fr: 'Coréen', voices: [['Nari', 'F']] },
  'ms-my': { en: 'Malay', fr: 'Malais', voices: [['Aqil', 'M']] },
  'nb-no': {
    en: 'Norwegian',
    fr: 'Norvégien',
    voices: [
      ['Marte', 'F'],
      ['Erik', 'M'],
    ],
  },
  'pl-pl': {
    en: 'Polish',
    fr: 'Polonais',
    voices: [
      ['Julia', 'F'],
      ['Jan', 'M'],
    ],
  },
  'pt-br': {
    en: 'Portuguese (Brazil)',
    fr: 'Portugais (Brésil)',
    voices: [
      ['Marcia', 'F'],
      ['Ligia', 'F'],
      ['Yara', 'F'],
      ['Dinis', 'M'],
    ],
  },
  'pt-pt': { en: 'Portuguese (Portugal)', fr: 'Portugais (Portugal)', voices: [['Leonor', 'F']] },
  'ro-ro': { en: 'Romanian', fr: 'Roumain', voices: [['Doru', 'M']] },
  'ru-ru': {
    en: 'Russian',
    fr: 'Russe',
    voices: [
      ['Olga', 'F'],
      ['Marina', 'F'],
      ['Peter', 'M'],
    ],
  },
  'sk-sk': { en: 'Slovak', fr: 'Slovaque', voices: [['Beda', 'M']] },
  'sl-si': { en: 'Slovenian', fr: 'Slovène', voices: [['Vid', 'M']] },
  'es-mx': {
    en: 'Spanish (Mexico)',
    fr: 'Espagnol (Mexique)',
    voices: [
      ['Juana', 'F'],
      ['Silvia', 'F'],
      ['Teresa', 'F'],
      ['Jose', 'M'],
    ],
  },
  'es-es': {
    en: 'Spanish (Spain)',
    fr: 'Espagnol (Espagne)',
    voices: [
      ['Camila', 'F'],
      ['Sofia', 'F'],
      ['Luna', 'F'],
      ['Diego', 'M'],
    ],
  },
  'sv-se': {
    en: 'Swedish',
    fr: 'Suédois',
    voices: [
      ['Molly', 'F'],
      ['Hugo', 'M'],
    ],
  },
  'ta-in': { en: 'Tamil', fr: 'Tamoul', voices: [['Sai', 'M']] },
  'th-th': { en: 'Thai', fr: 'Thaï', voices: [['Ukrit', 'M']] },
  'tr-tr': { en: 'Turkish', fr: 'Turc', voices: [['Omer', 'M']] },
  'vi-vn': { en: 'Vietnamese', fr: 'Vietnamien', voices: [['Chi', 'M']] },
};

/** A voice as the configuration stores it: `<hl>:<voice>` (e.g. `fr-fr:Bette`). */
export const voiceId = (hl, name) => `${hl}:${name}`;

/** Every voice id, in the order of the documentation. */
export const ALL_VOICES = Object.entries(VOICERSS_LANGUAGES).flatMap(([hl, l]) =>
  l.voices.map(([name]) => voiceId(hl, name)),
);

/** The Gladys languages, and the VoiceRSS voices offered for each. */
export const LANGUAGES = ['fr', 'en', 'de'];
export const VOICES = Object.fromEntries(
  LANGUAGES.map((lang) => [lang, ALL_VOICES.filter((v) => v.startsWith(`${lang}-`))]),
);

export const DEFAULT_VOICES = { fr: 'fr-fr:Bette', en: 'en-us:Linda', de: 'de-de:Hanna' };

/** "Every announcement in this voice": off by default. */
export const NO_OVERRIDE = 'none';

/** VoiceRSS speech rate: -10 (slowest) to 10 (fastest), 0 by default. */
export const MIN_RATE = -10;
export const MAX_RATE = 10;

/** The official endpoint (HTTPS); the parameters go in a form body (POST), never in the URL. */
export const ENDPOINT = 'https://api.voicerss.org/';
/** MP3, 24 kHz, 16 bit, mono: small clips every speaker plays. */
export const CODEC = 'MP3';
export const FORMAT = '24khz_16bit_mono';

export const ACTIONS = { TEST: 'test_voice' };

/** The SDK caps the text at 2,000 characters; the core truncates before the relay. */
export const MAX_TEXT = 2000;
/** VoiceRSS refuses a text above 100 KB; the form body is checked against it. */
export const MAX_BODY_BYTES = 100 * 1024;
/** The clip the SDK accepts (decoded), read no further. */
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
/** The beginning of an answer read to find a VoiceRSS error text. */
export const MAX_ERROR_BYTES = 1024;
/** Gladys waits 30 s for the ack: the whole answer fits in 25 s, queue included. */
export const DEADLINE_MS = 25_000;
/** Requests in flight at once; the others wait in a bounded queue. */
export const MAX_IN_FLIGHT = 2;
export const MAX_WAITING = 8;

/** Pause after a throttling or a server error: 60 s, doubled up to 1 h; a Retry-After up to 6 h. */
export const PAUSE_MIN_MS = 60_000;
export const PAUSE_MAX_MS = 3_600_000;
export const RETRY_AFTER_MAX_MS = 6 * 3_600_000;
/** VoiceRSS says the daily quota is used up: 1 h at least, doubled up to 6 h. */
export const QUOTA_PAUSE_MS = 3_600_000;

/** Clips kept in memory (same text, same voice: not asked twice). */
export const CACHE_MAX_ENTRIES = 20;
export const CACHE_MAX_CHARS = 20 * 1024 * 1024;
export const CACHE_TTL_MS = 24 * 3_600_000;

/** /data read again on this timer while it cannot be read; the first read waits this long. */
export const STORE_RETRY_MS = 10_000;
export const STORE_LOAD_BUDGET_MS = 2_000;
/** The count is written to /data before a request leaves, waited for this long at most. */
export const SAVE_BUDGET_MS = 1_000;
/** getConfig() retried without end: 5 s, doubled up to 60 s. */
export const CONFIG_RETRY_MIN_MS = 5_000;
export const CONFIG_RETRY_MAX_MS = 60_000;
/** A synthesis arriving before the configuration was read waits for it this long at most. */
export const CONFIG_WAIT_MS = 3_000;

/** The free plan gives 350 requests a day. */
export const DEFAULT_DAILY_LIMIT = 350;
export const MIN_DAILY_LIMIT = 1;
export const MAX_DAILY_LIMIT = 1_000_000;
