// -----------------------------------------------------------------------------
// VoiceRSS text to speech through its official API (https://www.voicerss.org/api/):
// one POST to https://api.voicerss.org/ with the parameters (key, hl, v, r,
// c, f, src) in a form body, never in the URL: the key never appears in an
// address, a proxy log or an error. One request per call, never retried (a
// retried request costs one more of the daily quota and the answer has to fit
// the Gladys deadline); redirects never followed (the body would follow
// them); the clip read no further than 5 MB. VoiceRSS answers its errors as a
// text starting with "ERROR: " (the HTTP status is not documented): only
// the beginning of an answer is read for it, and only a fixed code taken from
// it goes on. Every failure becomes a SpeechError whose `kind` drives the app;
// its message never carries the key, the URL nor the body of the answer.
// -----------------------------------------------------------------------------

import {
  CODEC,
  ENDPOINT,
  FORMAT,
  MAX_AUDIO_BYTES,
  MAX_BODY_BYTES,
  MAX_ERROR_BYTES,
} from './constants.js';

export class SpeechError extends Error {
  /**
   * @param {'refused'|'denied'|'quota'|'throttled'|'unavailable'|'invalid'|'timeout'|'network'|'bad_answer'|'too_large'} kind
   */
  constructor(kind, { status, code, detail, retryAfterMs, sent = true } = {}) {
    super(`VoiceRSS: ${kind}${code ? ` (${code})` : ''}`);
    this.name = 'SpeechError';
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.retryAfterMs = retryAfterMs;
    // false only when the request certainly never reached VoiceRSS.
    this.sent = sent;
  }
}

// The connection itself failed: nothing left this machine.
const NOT_SENT = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
]);

/** Seconds of a Retry-After header (numbers only), bounded by the caller. */
function retryAfterOf(headers) {
  const raw = headers?.get?.('retry-after');
  if (typeof raw !== 'string' || !/^\d{1,6}$/.test(raw.trim())) return undefined;
  return Number(raw.trim()) * 1000;
}

// The error texts of the documentation, lower-cased, and what each means.
// Only the API key unknown to VoiceRSS and an inactive account refuse the key.
const ERRORS = [
  ['the api key is not available', 'refused', 'key_unknown'],
  ['the account is inactive', 'refused', 'account_inactive'],
  ['requests count limitation is exceeded', 'quota', 'quota'],
  ['the subscription is expired', 'quota', 'quota'],
  ['the request content length is too large', 'invalid', 'too_long'],
  ['the language does not support', 'invalid', 'language'],
  ['the subscription does not support ssml', 'invalid', 'ssml'],
  ['is not specified', 'invalid', 'missing_parameter'],
];

const ERROR_PREFIX = /^\s*ERROR\s*:/i;

/** True when the beginning of an answer is a VoiceRSS error text. */
export const isErrorText = (bytes) =>
  ERROR_PREFIX.test(Buffer.from(bytes.subarray(0, 64)).toString('latin1'));

/** The SpeechError of a VoiceRSS error text (only a fixed code is kept, never the text). */
export function classifyErrorText(bytes, status) {
  const said = Buffer.from(bytes.subarray(0, MAX_ERROR_BYTES)).toString('latin1').toLowerCase();
  const hit = ERRORS.find(([words]) => said.includes(words));
  const [, kind, code] = hit ?? [null, 'invalid', 'unknown_error'];
  return new SpeechError(kind, { status, code, detail: code });
}

/** The SpeechError of an HTTP status other than 200 without an error text. */
export function classifyStatus(status, headers) {
  // 401/403 are not documented by VoiceRSS: never a refusal of the key (only
  // its own error text says that).
  if (status === 401 || status === 403) {
    return new SpeechError('denied', { status, code: `HTTP ${status}` });
  }
  if (status === 429) {
    return new SpeechError('throttled', {
      status,
      code: `HTTP ${status}`,
      retryAfterMs: retryAfterOf(headers),
    });
  }
  if (status >= 500) {
    return new SpeechError('unavailable', {
      status,
      code: `HTTP ${status}`,
      retryAfterMs: retryAfterOf(headers),
    });
  }
  if (status >= 300 && status < 400) {
    return new SpeechError('bad_answer', { status, code: `HTTP ${status}` });
  }
  return new SpeechError('invalid', { status, code: `HTTP ${status}`, detail: `HTTP ${status}` });
}

/** The SpeechError of a failed fetch (no HTTP answer). */
export function classifyNetwork(err, signal) {
  if (err instanceof SpeechError) return err;
  if (signal?.aborted || err?.name === 'AbortError' || err?.name === 'TimeoutError') {
    return new SpeechError('timeout', { code: 'timeout' });
  }
  const code = err?.cause?.code ?? err?.code;
  const known = typeof code === 'string' && /^[A-Z_]{2,40}$/.test(code) ? code : 'network';
  return new SpeechError('network', { code: known, sent: !NOT_SENT.has(code) });
}

/** Reads a fetch body to a Buffer, never past `max` bytes; `signal` aborts it. */
export async function readBounded(body, max, signal, { cut = false } = {}) {
  if (!body) return Buffer.alloc(0);
  const reader = body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > max) {
        reader.cancel().catch(() => {});
        if (cut) {
          chunks.push(value.subarray(0, max - size));
          size = max;
          break;
        }
        throw new SpeechError('too_large', { code: 'too_large' });
      }
      size += value.length;
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof SpeechError) throw err;
    reader.cancel().catch(() => {});
    throw classifyNetwork(err, signal);
  }
  return Buffer.concat(chunks, size);
}

/** An MP3 clip: an ID3 tag or an MPEG audio frame sync. */
export function looksLikeMp3(audio) {
  if (audio.length < 4) return false;
  if (audio[0] === 0x49 && audio[1] === 0x44 && audio[2] === 0x33) return true; // 'ID3'
  return audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
}

/** The form body of a request (URL-encoded UTF-8). */
export function formOf({ key, hl, voice, rate, text }) {
  return new URLSearchParams({
    key,
    hl,
    v: voice,
    r: String(rate),
    c: CODEC,
    f: FORMAT,
    src: text,
  }).toString();
}

/**
 * One client per key: `synthesize` resolves `{ audio }` (VoiceRSS does not
 * say what is left of the quota: the app counts the requests).
 * @param {{ key: string, endpoint?: string, userAgent: string, fetch?: typeof fetch }} options
 */
export function createSpeech({ key, endpoint = ENDPOINT, userAgent, fetch: fetchImpl = fetch }) {
  return {
    /** @param {{ hl: string, voice: string, rate: number, text: string, signal: AbortSignal }} request */
    async synthesize({ hl, voice, rate, text, signal }) {
      const body = formOf({ key, hl, voice, rate, text });
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        throw new SpeechError('invalid', { code: 'too_long', detail: 'too_long', sent: false });
      }
      let res;
      try {
        res = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': userAgent,
            Accept: 'audio/mpeg, text/plain;q=0.5',
          },
          body,
          redirect: 'manual',
          signal,
        });
      } catch (err) {
        throw classifyNetwork(err, signal);
      }
      if (res.status !== 200) {
        // Only the beginning is read, for a VoiceRSS error text.
        let head;
        try {
          head = await readBounded(res.body, MAX_ERROR_BYTES, signal, { cut: true });
        } catch {
          head = Buffer.alloc(0);
        }
        if (isErrorText(head)) throw classifyErrorText(head, res.status);
        throw classifyStatus(res.status, res.headers);
      }
      const length = Number(res.headers.get('content-length'));
      if (Number.isFinite(length) && length > MAX_AUDIO_BYTES) {
        res.body?.cancel().catch(() => {});
        throw new SpeechError('too_large', { code: 'too_large' });
      }
      const audio = await readBounded(res.body, MAX_AUDIO_BYTES, signal);
      // VoiceRSS answers its errors with a 200 and a text.
      if (isErrorText(audio)) throw classifyErrorText(audio, res.status);
      if (audio.length === 0) throw new SpeechError('bad_answer', { code: 'empty' });
      if (!looksLikeMp3(audio)) throw new SpeechError('bad_answer', { code: 'not_mp3' });
      return { audio };
    },
    destroy() {},
  };
}
