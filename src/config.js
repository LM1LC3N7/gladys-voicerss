// -----------------------------------------------------------------------------
// Configuration: the values of the `config_schema`, checked. `readConfig`
// never throws: it returns `{ ok: true, ... }` or `{ ok: false, reason }`, the
// reason being an i18n key (an invalid value is never shown back).
// -----------------------------------------------------------------------------

import {
  ALL_VOICES,
  DEFAULT_DAILY_LIMIT,
  DEFAULT_VOICES,
  LANGUAGES,
  MAX_DAILY_LIMIT,
  MAX_RATE,
  MIN_DAILY_LIMIT,
  MIN_RATE,
  NO_OVERRIDE,
  VOICES,
} from './constants.js';

export const DEFAULTS = {
  voice_fr: DEFAULT_VOICES.fr,
  voice_en: DEFAULT_VOICES.en,
  voice_de: DEFAULT_VOICES.de,
  voice_override: NO_OVERRIDE,
  default_language: 'en',
  speaking_rate: 0,
  daily_request_limit: DEFAULT_DAILY_LIMIT,
};

// A VoiceRSS API key: 32 hexadecimal characters; letters and digits from 16 to
// 64 accepted (no space, no control character, nothing to escape in a form).
const KEY = /^[A-Za-z0-9]{16,64}$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const pick = (value, allowed, fallback) => {
  // A choice that is not a string (a number, an array) is not a choice: refused.
  if (value !== undefined && value !== null && typeof value !== 'string') return { bad: true };
  const v = text(value);
  if (v === '') return { value: fallback };
  return allowed.includes(v) ? { value: v } : { bad: true };
};

/** A strict whole number between min and max ('' or absent: the fallback). */
function integer(raw, min, max, fallback) {
  if (raw === undefined || raw === null || raw === '') return { value: fallback };
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= min && raw <= max ? { value: raw } : { bad: true };
  }
  if (typeof raw !== 'string' || !/^-?\d{1,9}$/.test(raw.trim())) return { bad: true };
  const n = Number(raw.trim());
  return n >= min && n <= max ? { value: n } : { bad: true };
}

/**
 * @param {Record<string, unknown>} raw the values from Gladys
 */
export function readConfig(raw = {}) {
  const config = raw && typeof raw === 'object' ? raw : {};
  const key = text(config.api_key);
  if (!key) return { ok: false, reason: 'not_configured' };
  if (!KEY.test(key)) return { ok: false, reason: 'key_invalid' };

  const voices = {};
  for (const lang of LANGUAGES) {
    const voice = pick(config[`voice_${lang}`], VOICES[lang], DEFAULT_VOICES[lang]);
    if (voice.bad) return { ok: false, reason: 'voice_invalid' };
    voices[lang] = voice.value;
  }
  const override = pick(config.voice_override, [NO_OVERRIDE, ...ALL_VOICES], NO_OVERRIDE);
  if (override.bad) return { ok: false, reason: 'voice_invalid' };
  const language = pick(config.default_language, LANGUAGES, DEFAULTS.default_language);
  if (language.bad) return { ok: false, reason: 'language_invalid' };
  const rate = integer(config.speaking_rate, MIN_RATE, MAX_RATE, DEFAULTS.speaking_rate);
  if (rate.bad) return { ok: false, reason: 'rate_invalid' };
  const limit = integer(
    config.daily_request_limit,
    MIN_DAILY_LIMIT,
    MAX_DAILY_LIMIT,
    DEFAULTS.daily_request_limit,
  );
  if (limit.bad) return { ok: false, reason: 'limit_invalid' };

  return {
    ok: true,
    key,
    voices,
    override: override.value === NO_OVERRIDE ? null : override.value,
    defaultLanguage: language.value,
    rate: rate.value,
    dailyLimit: limit.value,
  };
}

/** The Gladys language of a request ('fr', 'fr-FR', 'FR' -> 'fr'); the default otherwise. */
export function languageOf(config, language) {
  const lang = typeof language === 'string' ? language.slice(0, 2).toLowerCase() : '';
  return LANGUAGES.includes(lang) ? lang : config.defaultLanguage;
}

/** The voice id of a request: the override when set, else the voice of its language. */
export function voiceFor(config, language) {
  return config.override ?? config.voices[languageOf(config, language)];
}

/** `fr-fr:Bette` -> { hl: 'fr-fr', name: 'Bette' }. */
export function splitVoice(id) {
  const at = id.indexOf(':');
  return { hl: id.slice(0, at), name: id.slice(at + 1) };
}
