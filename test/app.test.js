// -----------------------------------------------------------------------------
// The provider end to end through the SDK's fake Gladys, with a scripted VoiceRSS
// and the virtual clock: voices, cache, limit, pauses, refusals, queue,
// configuration and /data failures, status, secrets.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { cleanText, fp8, nextDay } from '../src/app.js';
import { SpeechError } from '../src/voicerss.js';
import { createMemoryStore } from '../src/store.js';
import { testClock } from './helpers/clock.js';
import {
  CONFIG,
  HOUR,
  KEY,
  KEY_2,
  MINUTE,
  MP3,
  REFUSED,
  SECOND,
  SELECTOR,
  START,
  fakeSpeech,
  hangUntilAbort,
  lastStatus,
  makeApp,
  settle,
} from './helpers/app.js';

const AUDIO = `audio/mpeg;base64,${MP3.toString('base64')}`;
const refused = () => {
  throw new SpeechError('refused', REFUSED);
};
const quota = () => {
  throw new SpeechError('quota', { status: 200, code: 'quota', detail: 'quota' });
};
const throttled = (retryAfterMs) => () => {
  throw new SpeechError('throttled', { status: 429, code: 'HTTP 429', retryAfterMs });
};

test('a text becomes an MP3 clip in the voice of the language', async () => {
  const { gladys, api } = await makeApp({ config: { ...CONFIG, voice_en: 'en-gb:Alice' } });
  const fr = await gladys.fake.ttsSynthesize('Bonjour', 'fr');
  assert.deepEqual(fr, { success: true, data: { audio: AUDIO } });
  await gladys.fake.ttsSynthesize('Hello', 'en-GB');
  await gladys.fake.ttsSynthesize('Hallo', 'DE');
  await gladys.fake.ttsSynthesize('Hola', 'es');
  await gladys.fake.ttsSynthesize('Unknown', null);
  assert.deepEqual(
    api.calls.map((c) => [c.hl, c.name, c.rate, c.text]),
    [
      ['fr-fr', 'Bette', 0, 'Bonjour'],
      ['en-gb', 'Alice', 0, 'Hello'],
      ['de-de', 'Hanna', 0, 'Hallo'],
      ['en-gb', 'Alice', 0, 'Hola'],
      ['en-gb', 'Alice', 0, 'Unknown'],
    ],
  );
  // One client for the same key, with the user agent of the module.
  assert.equal(api.clients.length, 1);
  assert.deepEqual(api.clients[0].options, { key: KEY, userAgent: 'gladys-voicerss/test' });
  assert.deepEqual(lastStatus(gladys), [
    true,
    'VoiceRSS answered (voices fr-fr:Bette, en-gb:Alice, de-de:Hanna).',
  ]);
});

test('the default language, the rate and the voice for every announcement come from the configuration', async () => {
  const { gladys, api } = await makeApp({
    config: { ...CONFIG, default_language: 'fr', speaking_rate: '-3' },
  });
  await gladys.fake.ttsSynthesize(`Tom & "Jerry" <b>`, null);
  assert.deepEqual(
    [api.calls[0].hl, api.calls[0].name, api.calls[0].rate, api.calls[0].text],
    ['fr-fr', 'Bette', -3, `Tom & "Jerry" <b>`],
  );
  // A voice for every announcement (a language Gladys does not offer).
  const es = await makeApp({
    config: { ...CONFIG, voice_override: 'es-es:Diego', speaking_rate: 4 },
  });
  for (const lang of ['fr', 'en', 'de', null]) await es.gladys.fake.ttsSynthesize('Hola', lang);
  // The same text in the same voice: asked once, whatever the language.
  assert.deepEqual(
    es.api.calls.map((c) => [c.hl, c.name, c.rate]),
    [['es-es', 'Diego', 4]],
  );
  assert.match(lastStatus(es.gladys)[1], /voices es-es:Diego\)/);
});

test('control characters become spaces, 2,000 characters at most; empty text sends nothing', async () => {
  const { gladys, api } = await makeApp();
  await gladys.fake.ttsSynthesize(`a\u0000b\u001bc\nd${'x'.repeat(3000)}`, 'en');
  assert.equal(api.calls[0].text.slice(0, 7), 'a b c\nd');
  assert.equal(api.calls[0].text.length, 2000);
  const empty = await gladys.fake.ttsSynthesize(' \u0000 ', 'fr');
  assert.deepEqual(empty, { success: false, error: 'Rien à dire : le texte est vide.' });
  assert.equal(api.calls.length, 1);
});

test('the same text in the same voice is served from memory, not billed twice', async () => {
  const { gladys, api, app, clock } = await makeApp();
  await gladys.fake.ttsSynthesize('Door open', 'en');
  const again = await gladys.fake.ttsSynthesize('Door open', 'en');
  assert.deepEqual(again.data, { audio: AUDIO });
  assert.equal(api.calls.length, 1);
  assert.equal(app.usage.used, 1);
  await gladys.fake.ttsSynthesize('Door open', 'fr'); // another voice
  assert.equal(api.calls.length, 2);
  // 21 other texts: the first one is evicted (20 clips at most).
  for (let i = 0; i < 21; i += 1) await gladys.fake.ttsSynthesize(`Text ${i}`, 'en');
  await gladys.fake.ttsSynthesize('Door open', 'en');
  assert.equal(api.calls.length, 24);
  // A day later the clip is asked again.
  await gladys.fake.ttsSynthesize('Text 20', 'en');
  assert.equal(api.calls.length, 24);
  await clock.advance(24 * HOUR + SECOND);
  await gladys.fake.ttsSynthesize('Text 20', 'en');
  assert.equal(api.calls.length, 25);
});

test('invalid configuration: nothing sent, the reason in the status, the value never shown', async () => {
  const cases = [
    [{ api_key: 'short0123' }, 'not valid'],
    [{ api_key: `${KEY}\r\nX-Evil: 1` }, 'not valid'],
    [{ api_key: `${KEY.slice(0, 16)}&hl=xx` }, 'not valid'],
    [{ api_key: `${KEY.slice(0, 16)} ${KEY.slice(16)}x` }, 'not valid'],
    [{ api_key: 'é'.repeat(32) }, 'not valid'],
    [{ api_key: 'a'.repeat(65) }, 'not valid'],
    [{ ...CONFIG, voice_fr: 'en-us:Linda' }, 'Unknown voice.'],
    [{ ...CONFIG, voice_fr: 'fr-fr:Nobody' }, 'Unknown voice.'],
    [{ ...CONFIG, voice_en: ['en-us:Linda'] }, 'Unknown voice.'],
    [{ ...CONFIG, voice_override: 'xx-yy:Evil' }, 'Unknown voice.'],
    [{ ...CONFIG, default_language: 'es' }, 'Unknown default language.'],
    [{ ...CONFIG, speaking_rate: '11' }, 'from -10 to 10'],
    [{ ...CONFIG, speaking_rate: 1.5 }, 'from -10 to 10'],
    [{ ...CONFIG, speaking_rate: '1e1' }, 'from -10 to 10'],
    [{ ...CONFIG, daily_request_limit: '12.5' }, 'whole number'],
    [{ ...CONFIG, daily_request_limit: 0 }, 'whole number'],
    [{ ...CONFIG, daily_request_limit: '1000001' }, 'whole number'],
    [{}, 'Enter the API key of your VoiceRSS account'],
  ];
  for (const [config, reason] of cases) {
    const { gladys, api } = await makeApp({ config });
    const ack = await gladys.fake.ttsSynthesize('Hello', 'en');
    assert.equal(ack.success, false);
    assert.equal(api.calls.length, 0);
    const [connected, message] = lastStatus(gladys);
    assert.equal(connected, false);
    assert.ok(message.includes(reason), message);
    for (const value of Object.values(config)) {
      // The key itself, and a number too short to be told from the text of the bounds.
      if (value === KEY || String(value).length < 2) continue;
      assert.ok(!message.includes(String(value)) && !ack.error.includes(String(value)));
    }
  }
});

test('a key refused by VoiceRSS: kept refused across a restart, a new key is tried, Test lifts it', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech(refused);
  const first = await makeApp({ store, api });
  const ack = await first.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(ack.success, false);
  assert.match(ack.error, /VoiceRSS refused this API key/);
  await first.gladys.fake.ttsSynthesize('Hello again', 'en');
  assert.equal(api.calls.length, 1, 'never sent again by itself');
  assert.equal(lastStatus(first.gladys)[0], false);
  // /data keeps 8 bits of a salted hash, never a key.
  const saved = JSON.stringify(store.data);
  assert.ok(!saved.includes(KEY));
  assert.match(store.data.refused.salt, /^[0-9a-f]{32}$/);
  assert.equal(store.data.refused.fp.length, 2);
  assert.ok(store.data.refused.fp.every((b) => Number.isInteger(b) && b >= 0 && b <= 255));
  // Saving the same keys again changes nothing.
  await first.gladys.fake.configUpdated({ ...CONFIG });
  await first.gladys.fake.ttsSynthesize('Hello 3', 'en');
  assert.equal(api.calls.length, 1);
  await first.app.stop();

  // Restart with the same keys: still refused, nothing sent.
  const second = await makeApp({ store, api });
  assert.match(lastStatus(second.gladys)[1], /VoiceRSS refused this API key/);
  await second.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 1);
  // The Test button sends anyway; its success lifts the refusal.
  api.answer = () => ({ audio: MP3 });
  const tested = await second.gladys.fake.action('test_voice', {});
  assert.equal(tested.success, true);
  assert.match(tested.data.message.en, /voice en-us:Linda, 1 KB/);
  assert.equal(api.calls.length, 2);
  assert.equal(store.data.refused, null);
  await second.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 3);
  await second.app.stop();
});

test('new keys after a refusal are always tried', async () => {
  const api = fakeSpeech(refused);
  const { gladys } = await makeApp({ api });
  await gladys.fake.ttsSynthesize('Hello', 'en');
  api.answer = () => ({ audio: MP3 });
  await gladys.fake.configUpdated({ api_key: KEY_2 });
  const ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(ack.success, true);
  assert.equal(api.calls.length, 2);
  assert.equal(api.destroyed, 1, 'the client of the old keys is closed');
  assert.equal(api.calls[1].options.key, KEY_2);
});

test('an HTTP 403 (not documented by VoiceRSS) is not a refusal of the key, nor a pause', async () => {
  const api = fakeSpeech(() => {
    throw new SpeechError('denied', { status: 403, code: 'HTTP 403' });
  });
  const { gladys } = await makeApp({ api });
  const ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(ack.error, /VoiceRSS denied the request \(HTTP 403\)/);
  assert.equal(
    lastStatus(gladys)[1],
    'VoiceRSS denied the request (HTTP 403). The key itself is not taken as refused.',
  );
  const again = await gladys.fake.ttsSynthesize('Hello 2', 'en');
  assert.match(again.error, /HTTP 403/);
  api.answer = () => ({ audio: MP3 });
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 3);
  assert.equal(lastStatus(gladys)[0], true);
});

test('the daily quota used up (VoiceRSS says so): 1 h, doubled up to 6 h, kept across a restart, Test included', async () => {
  const store = createMemoryStore();
  const clock = testClock({ start: START });
  const api = fakeSpeech(quota);
  const first = await makeApp({ store, api, clock });
  const ack = await first.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(
    ack.error,
    /daily requests of the plan are used up.*no request before 11:00 \(UTC\)/,
  );
  assert.match(lastStatus(first.gladys)[1], /used up/);
  assert.equal(first.app.usage.used, 0, 'answered with an error: given back');
  assert.equal(store.data.pause.kind, 'quota');
  assert.equal((await first.gladys.fake.action('test_voice', {})).success, false);
  await clock.advance(30 * MINUTE);
  await first.app.stop();
  // Restarted: still paused, the reason said.
  const second = await makeApp({ store, api, clock });
  assert.match(lastStatus(second.gladys)[1], /used up.*11:00/);
  await second.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 1);
  const steps = [];
  for (let i = 0; i < 5; i += 1) {
    await clock.advance(6 * HOUR + SECOND);
    await second.gladys.fake.ttsSynthesize('Hello', 'en');
    steps.push(second.app.pauseStep / HOUR);
  }
  assert.deepEqual(steps, [2, 4, 6, 6, 6]);
  assert.equal(api.calls.length, 6);
  api.answer = () => ({ audio: MP3 });
  await clock.advance(6 * HOUR + SECOND);
  assert.equal((await second.gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(second.app.pauseStep, 0);
  assert.equal(store.data.pause, null);
});

test('throttled: a pause of 60 s doubled up to 1 h on every path, Retry-After up to 6 h', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech(throttled());
  const { gladys, clock, app } = await makeApp({ store, api });
  let ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(ack.error, /no request before 10:01 \(UTC\)/);
  assert.equal(lastStatus(gladys)[0], false);
  // During the pause: nothing sent, the Test button included.
  await clock.advance(59 * SECOND);
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal((await gladys.fake.action('test_voice', {})).success, false);
  assert.equal(api.calls.length, 1);
  await clock.advance(2 * SECOND);
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 2);
  assert.equal(app.pauseStep, 2 * MINUTE);
  // Doubling stops at 1 h.
  for (let i = 0; i < 8; i += 1) {
    await clock.advance(HOUR + SECOND);
    await gladys.fake.ttsSynthesize('Hello', 'en');
  }
  assert.equal(app.pauseStep, HOUR);
  // A Retry-After longer than the step is honored, never beyond 6 h.
  api.answer = throttled(30 * HOUR);
  await clock.advance(HOUR + SECOND);
  await gladys.fake.ttsSynthesize('Hello', 'en');
  const calls = api.calls.length;
  await clock.advance(6 * HOUR - MINUTE);
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, calls);
  // Kept in /data (wall time and step).
  assert.ok(store.data.pause.until > clock.now());
  assert.equal(store.data.pause.step, HOUR);
  await clock.advance(2 * MINUTE);
  api.answer = () => ({ audio: MP3 });
  ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(ack.success, true);
  assert.equal(app.pauseStep, 0, 'a success resets the step');
  assert.equal(store.data.pause, null);
});

test('a server error pauses too; the pause survives a restart; a far future date is invalid', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech(() => {
    throw new SpeechError('unavailable', { status: 503, code: 'HTTP 503' });
  });
  const clock = testClock({ start: START });
  const first = await makeApp({ store, api, clock });
  await first.gladys.fake.ttsSynthesize('Hello', 'en');
  await first.app.stop();
  await clock.advance(30 * SECOND);
  const second = await makeApp({ store, api, clock });
  await second.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 1, 'still paused after the restart');
  await clock.advance(31 * SECOND);
  await second.gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.length, 2);
  await second.app.stop();

  const far = createMemoryStore({ pause: { until: clock.now() + 7 * HOUR, step: 60_000 } });
  const third = await makeApp({ store: far, api: fakeSpeech(), clock });
  assert.equal((await third.gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
});

test('the daily limit: counted before sending, given back on an answered error, kept on a timeout', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech();
  const config = { ...CONFIG, daily_request_limit: 4 };
  const { gladys, clock, app } = await makeApp({ store, api, config });
  let seenBefore;
  api.answer = () => {
    seenBefore = store.data.usage?.used;
    return { audio: MP3 };
  };
  await gladys.fake.ttsSynthesize('One', 'en');
  assert.equal(seenBefore, 1, 'saved before the request left');
  api.answer = () => ({ audio: MP3 });
  await gladys.fake.ttsSynthesize('Two', 'en');
  assert.equal(app.usage.used, 2);
  // An error answer: given back.
  api.answer = () => {
    throw new SpeechError('invalid', { status: 200, code: 'language', detail: 'language' });
  };
  const invalid = await gladys.fake.ttsSynthesize('Three', 'en');
  assert.match(invalid.error, /VoiceRSS refused the request \(language\)/);
  assert.equal(app.usage.used, 2);
  // A timeout may have been counted by VoiceRSS: kept.
  api.answer = hangUntilAbort;
  const pending = gladys.fake.ttsSynthesize('Four', 'en');
  await settle();
  assert.equal(api.calls.length, 4);
  await clock.advance(26 * SECOND);
  assert.match((await pending).error, /did not answer in time/);
  assert.equal(app.usage.used, 3);
  api.answer = () => ({ audio: MP3 });
  assert.equal((await gladys.fake.ttsSynthesize('Five', 'en')).success, true);
  // At the limit: refused before sending.
  const calls = api.calls.length;
  const over = await gladys.fake.ttsSynthesize('Six', 'fr');
  assert.match(over.error, /limite quotidienne de 4 requêtes est atteinte \(4 envoyées/);
  assert.equal(api.calls.length, calls);
  assert.match(lastStatus(gladys)[1], /daily limit of 4 requests/);
  // A repeated sentence is still served from memory.
  assert.equal((await gladys.fake.ttsSynthesize('Five', 'en')).success, true);
  assert.equal(store.data.usage.day, '2026-11-11');
  // A new day (UTC) starts from zero.
  await clock.advance(14 * HOUR);
  assert.equal((await gladys.fake.ttsSynthesize('Seven', 'en')).success, true);
  assert.deepEqual(store.data.usage, { day: '2026-11-12', used: 1 });
});

test('the count survives a restart; a connection never made is given back', async () => {
  const store = createMemoryStore({ usage: { day: '2026-11-11', used: 349 } });
  const api = fakeSpeech(() => {
    throw new SpeechError('network', { code: 'ECONNREFUSED', sent: false });
  });
  const { gladys, app } = await makeApp({ store, api });
  assert.equal(app.usage.used, 349);
  const ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(ack.error, /could not be reached/);
  assert.equal(app.usage.used, 349);
  api.answer = () => ({ audio: MP3 });
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal((await gladys.fake.ttsSynthesize('Hello 2', 'en')).success, false);
  assert.equal(api.calls.length, 2);
});

test('2 requests in flight, 8 waiting, the next refused; a waiter gives up at the deadline', async () => {
  const releases = [];
  const api = fakeSpeech((call) => {
    const aborted = hangUntilAbort(call);
    return Promise.race([
      aborted,
      new Promise((resolve) => releases.push(() => resolve({ audio: MP3 }))),
    ]);
  });
  const { gladys, clock } = await makeApp({ api });
  const acks = [];
  for (let i = 0; i < 11; i += 1) acks.push(gladys.fake.ttsSynthesize(`Text ${i}`, 'en'));
  await settle();
  assert.equal(api.calls.length, 2);
  const busy = await acks[10];
  assert.match(busy.error, /Too many announcements at once/);
  releases[0]();
  await settle();
  assert.equal(api.calls.length, 3);
  // The others wait; at the deadline they give up, never sent.
  await clock.advance(25 * SECOND);
  const results = await Promise.all(acks.slice(0, 10));
  assert.equal(results.filter((r) => r.success).length, 1);
  assert.ok(results.slice(3).every((r) => /did not answer in time/.test(r.error)));
  assert.equal(api.calls.length, 3);
});

test('a request that hangs is aborted at 25 s, inside the 30 s of Gladys', async () => {
  const api = fakeSpeech(hangUntilAbort);
  const { gladys, clock } = await makeApp({ api });
  const pending = gladys.fake.ttsSynthesize('Hello', 'en');
  await clock.advance(24 * SECOND);
  assert.equal(api.calls[0].signal.aborted, false);
  await clock.advance(1 * SECOND + 1);
  assert.equal(api.calls[0].signal.aborted, true);
  assert.equal((await pending).success, false);
});

test('getConfig failing in connected: retried 5 s, 10 s, 20 s... without end, then ready', async () => {
  const gladys = createFakeGladys({ selector: SELECTOR, config: CONFIG });
  const real = gladys.getConfig.bind(gladys);
  // The SDK reads the configuration itself while connecting (call 1); the
  // app's reads in its 'connected' listener (calls 2, 3, 4) fail.
  let calls = 0;
  const tries = [];
  const clock = testClock({ start: START });
  gladys.getConfig = async () => {
    calls += 1;
    if (calls === 1) return real();
    tries.push(clock.monotonic());
    if (calls <= 4) throw new Error('503');
    return real();
  };
  const { api } = await makeApp({ gladys, clock, connect: true });
  assert.equal(tries.length, 1);
  assert.match(lastStatus(gladys)[1], /could not be read from Gladys yet/);
  // A synthesis meanwhile waits 3 s at most, then says why.
  const early = gladys.fake.ttsSynthesize('Hello', 'en');
  await clock.advance(3 * SECOND + 1);
  assert.match((await early).error, /configuration could not be read/);
  await clock.advance(2 * SECOND);
  assert.equal(tries.length, 2);
  await clock.advance(10 * SECOND);
  assert.equal(tries.length, 3);
  await clock.advance(20 * SECOND);
  assert.equal(tries.length, 4);
  assert.deepEqual(
    tries.slice(1).map((at, i) => Math.round((at - tries[i]) / 1000)),
    [5, 10, 20],
  );
  assert.deepEqual(lastStatus(gladys), [
    true,
    'Ready. The key is checked by VoiceRSS at the first announcement or with the Test button.',
  ]);
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 1);
});

test('a reconnection reads the configuration again and republishes the status', async () => {
  const { gladys, api } = await makeApp();
  await gladys.fake.ttsSynthesize('Hello', 'en');
  const statuses = gladys.fake.connectionStatuses.length;
  gladys.fake.config = { ...CONFIG, voice_en: 'en-us:John' };
  await gladys.disconnect();
  await gladys.connect();
  await settle();
  assert.ok(gladys.fake.connectionStatuses.length > statuses);
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.equal(api.calls.at(-1).voice, 'en-us:John');
});

test('/data unreadable: never overwritten, read again every 10 s, one read at a time, merged', async () => {
  const store = createMemoryStore({ usage: { day: '2026-11-11', used: 100 } });
  store.unreadable = true;
  const { gladys, clock, app } = await makeApp({ store });
  assert.equal(store.loads, 1);
  // Synthesis still works; nothing written over the unreadable file.
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(store.saves, 0);
  await clock.advance(10 * SECOND);
  assert.equal(store.loads, 2);
  // A slow read: no second read while it hangs.
  store.unreadable = false;
  store.hang = true;
  await clock.advance(10 * SECOND);
  assert.equal(store.loads, 3);
  await clock.advance(30 * SECOND);
  assert.equal(store.loads, 3);
  assert.equal(app.storeReady, false);
  app.loadStore(); // asked again meanwhile: still one read
  assert.equal(store.loads, 3);
  // Readable at last: the count of before and since is merged, then saved.
  store.hang = false;
  app.loading = null; // the hung read is abandoned (test only)
  await app.loadStore();
  assert.equal(app.usage.used, 101);
  assert.deepEqual(store.data.usage, { day: '2026-11-11', used: 101 });
});

test('a slow /data delays the first synthesis 2 s at most; a failing save blocks nothing', async () => {
  const store = createMemoryStore();
  store.hang = true;
  const { gladys, clock } = await makeApp({ store });
  const pending = gladys.fake.ttsSynthesize('Hello', 'en');
  await clock.advance(2 * SECOND + 1);
  assert.equal((await pending).success, true);

  const failing = createMemoryStore();
  failing.failSave = true;
  const second = await makeApp({ store: failing });
  assert.equal((await second.gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.ok(second.logger.lines.some((l) => l.includes('/data not saved')));
});

test('one status per change; secrets never in logs, statuses, /data or errors', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech(() => {
    throw new SpeechError('invalid', { status: 400, code: 'HTTP 400', detail: 'HTTP 400' });
  });
  const { gladys, logger } = await makeApp({ store, api });
  const started = gladys.fake.connectionStatuses.length;
  const ack = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(ack.error, /refused the request \(HTTP 400\)/);
  await gladys.fake.ttsSynthesize('Hello 2', 'en');
  api.answer = refused;
  await gladys.fake.ttsSynthesize('Hello 3', 'en');
  // After the start (a connection republishes the status on purpose).
  const statuses = gladys.fake.connectionStatuses.slice(started).map((s) => JSON.stringify(s));
  for (let i = 1; i < statuses.length; i += 1) assert.notEqual(statuses[i], statuses[i - 1]);
  const everything = [...logger.lines, ...statuses, JSON.stringify(store.data), ack.error].join(
    '\n',
  );
  for (const secret of [KEY, 'Hello']) {
    assert.ok(!everything.includes(secret), `${secret} leaked`);
  }
});

test('the Test button: a short sentence in the chosen voice, the outcome under the button', async () => {
  const { gladys, api } = await makeApp();
  const ack = await gladys.fake.action('test_voice', { language: 'de' });
  assert.equal(ack.success, true);
  assert.equal(api.calls[0].voice, 'de-de:Hanna');
  assert.equal(api.calls[0].text, 'Hallo, hier spricht VoiceRSS für Gladys.');
  assert.match(ack.data.message.fr, /voix de-de:Hanna, 1 Ko de MP3/);
  await gladys.fake.action('test_voice', { language: 'fr' });
  assert.equal(api.calls[1].voice, 'fr-fr:Bette');
  assert.equal(api.calls[1].text, 'Bonjour, ici VoiceRSS qui parle pour Gladys.');
  // Never cached: the button always asks VoiceRSS.
  await gladys.fake.action('test_voice', { language: 'fr' });
  assert.equal(api.calls.length, 3);
  // With a voice for every announcement: that voice, the English sentence.
  await gladys.fake.configUpdated({ ...CONFIG, voice_override: 'it-it:Bria' });
  await gladys.fake.action('test_voice', { language: 'fr' });
  assert.equal(api.calls[3].voice, 'it-it:Bria');
  assert.equal(api.calls[3].text, 'Hello, this is VoiceRSS speaking for Gladys.');
});

test('stop: waiters rejected, requests aborted, no timer left', async () => {
  const api = fakeSpeech(hangUntilAbort);
  const store = createMemoryStore();
  store.unreadable = true;
  const { gladys, app, clock } = await makeApp({ api, store });
  const acks = [0, 1, 2].map((i) => gladys.fake.ttsSynthesize(`T${i}`, 'en'));
  await settle();
  await app.stop();
  const results = await Promise.all(acks);
  assert.ok(results.every((r) => r.success === false));
  assert.ok(api.calls.every((c) => c.signal.aborted));
  assert.equal(clock.pending, 0);
  const loads = store.loads;
  await clock.advance(HOUR);
  assert.equal(store.loads, loads);
});

test('a pause in a slow /data still holds the first synthesis (read awaited 2 s at most)', async () => {
  const clock = testClock({ start: START });
  const store = createMemoryStore({ pause: { until: START + 5 * MINUTE, step: MINUTE } });
  const load = store.load;
  store.load = () =>
    new Promise((resolve) => clock.timers.setTimeout(() => resolve(load()), SECOND));
  const { gladys, api } = await makeApp({ store, clock });
  const pending = gladys.fake.ttsSynthesize('Hello', 'en');
  await settle();
  await clock.advance(SECOND + 1);
  const ack = await pending;
  assert.match(ack.error, /no request before 10:05/);
  assert.equal(api.calls.length, 0);
});

test('one client per key: a change of key makes a new one', async () => {
  const { app, api } = await makeApp();
  const base = { ok: true, key: KEY };
  const a = app.clientFor(base);
  assert.equal(app.clientFor({ ...base, rate: 3 }), a);
  const b = app.clientFor({ ...base, key: KEY_2 });
  assert.notEqual(b, a);
  assert.equal(b.options.key, KEY_2);
  assert.equal(api.destroyed, 1);
});

test('identical requests at the same time share one VoiceRSS request (a scene on 5 speakers)', async () => {
  const releases = [];
  const api = fakeSpeech(
    () => new Promise((resolve) => releases.push(() => resolve({ audio: MP3 }))),
  );
  const { gladys, app } = await makeApp({ api });
  const text = 'The door is open now';
  const acks = [0, 1, 2, 3, 4].map(() => gladys.fake.ttsSynthesize(text, 'en'));
  await settle();
  assert.equal(api.calls.length, 1);
  releases[0]();
  const results = await Promise.all(acks);
  assert.ok(results.every((r) => r.success && r.data.audio === AUDIO));
  assert.equal(app.usage.used, 1);
  assert.equal(app.shared.size, 0);
  // A shared failure: one request, every caller told, never sent again by itself.
  api.answer = () => {
    throw new SpeechError('invalid', { status: 400, code: 'HTTP 400', detail: 'HTTP 400' });
  };
  const failed = await Promise.all([1, 2, 3].map(() => gladys.fake.ttsSynthesize('Other', 'en')));
  assert.ok(failed.every((r) => r.success === false && /refused the request/.test(r.error)));
  assert.equal(api.calls.length, 2);
  assert.equal(app.shared.size, 0);
});

for (const variant of ['throttled', 'refused', 'limit']) {
  test(`the guard is checked again after the queue: ${variant}`, async () => {
    const releases = [];
    const api = fakeSpeech(
      () =>
        new Promise((resolve, reject) =>
          releases.push((err) => (err ? reject(err) : resolve({ audio: MP3 }))),
        ),
    );
    const config = { ...CONFIG, daily_request_limit: 100 };
    const { gladys } = await makeApp({ api, config });
    const running = [0, 1].map((i) => gladys.fake.ttsSynthesize(`${i}`.repeat(400), 'en'));
    const waiting = [2, 3, 4].map((i) => gladys.fake.ttsSynthesize(`${i}`.repeat(300), 'en'));
    await settle();
    assert.equal(api.calls.length, 2);
    if (variant === 'throttled') {
      releases[0](new SpeechError('throttled', { status: 429, code: 'HTTP 429' }));
    } else if (variant === 'refused') {
      releases[0](new SpeechError('refused', REFUSED));
    } else {
      await gladys.fake.configUpdated({ ...CONFIG, daily_request_limit: 2 });
      releases[0]();
    }
    await settle();
    releases[1]?.();
    await Promise.all(running);
    const results = await Promise.all(waiting);
    const expected = {
      throttled: /no request before/,
      refused: /VoiceRSS refused this API key/,
      limit: /daily limit of 2 requests is reached/,
    }[variant];
    for (const r of results) assert.match(r.error, expected);
    assert.equal(api.calls.length, 2, 'none of the waiting requests left');
  });
}

test('each refusal draws a new salt; another day in /data is not counted', async () => {
  const store = createMemoryStore({ usage: { day: '2026-11-10', used: 999_000 } });
  const api = fakeSpeech(refused);
  const { gladys, app } = await makeApp({ store, api });
  assert.equal(app.usage.used, 0, 'yesterday does not count today');
  assert.deepEqual(store.data.usage, { day: '2026-11-11', used: 0 }, 'never saved as yesterday');
  await gladys.fake.ttsSynthesize('Hello', 'en');
  const first = store.data.refused.salt;
  await gladys.fake.action('test_voice', {});
  assert.equal(api.calls.length, 2);
  assert.notEqual(store.data.refused.salt, first);
});

/** Keys that differ from KEY only in their last 3 characters. */
function* candidates() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const a of abc)
    for (const b of abc) for (const c of abc) yield `${KEY.slice(0, 29)}${a}${b}${c}`;
}

test('a new key sharing the 8-bit fingerprint of a refused one is still tried (same process)', async () => {
  const store = createMemoryStore();
  const api = fakeSpeech(refused);
  const { gladys } = await makeApp({ store, api });
  await gladys.fake.ttsSynthesize('Hello', 'en');
  const { salt, fp } = store.data.refused;
  const base = {};
  let twin;
  for (const key of candidates()) {
    if (key !== KEY && fp8(salt, 'a', { ...base, key }) === fp[0]) {
      twin = key;
      break;
    }
  }
  assert.ok(twin, 'a collision exists among 17,576 candidates');
  api.answer = () => ({ audio: MP3 });
  await gladys.fake.configUpdated({ ...CONFIG, api_key: twin });
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 2);
});

test('after a restart, a key sharing only the first fingerprint is tried; the same key stays refused', async () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const base = {};
  let twin;
  for (const key of candidates()) {
    if (
      key !== KEY &&
      fp8(salt, 'a', { ...base, key }) === fp8(salt, 'a', { ...base, key: KEY }) &&
      fp8(salt, 'b', { ...base, key }) !== fp8(salt, 'b', { ...base, key: KEY })
    ) {
      twin = key;
      break;
    }
  }
  assert.ok(twin, 'a key matching the first byte only exists');
  const store = createMemoryStore({
    refused: { salt, fp: [fp8(salt, 'a', { key: KEY }), fp8(salt, 'b', { key: KEY })] },
  });
  const api = fakeSpeech(() => ({ audio: MP3 }));
  const same = await makeApp({ store, api });
  assert.equal((await same.gladys.fake.ttsSynthesize('Hello', 'en')).success, false);
  assert.equal(api.calls.length, 0, 'the same key: refused, nothing sent');
  await same.app.stop();
  const other = await makeApp({ store, api, config: { ...CONFIG, api_key: twin } });
  assert.equal((await other.gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 1, 'a key matching one byte only is tried');
  await other.app.stop();
});

test('a refusal kept in /data with one fingerprint only (old format) is ignored', async () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const store = createMemoryStore({ refused: { salt, fp: fp8(salt, 'a', { key: KEY }) } });
  const api = fakeSpeech(() => ({ audio: MP3 }));
  const { gladys, app } = await makeApp({ store, api });
  assert.equal(app.refused, null);
  assert.equal(app.storeReady, true, '/data read, the old refusal dropped');
  assert.equal(store.data.refused, null, 'and rewritten without it');
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 1);
});

test('a late 429 never shortens a quota pause', async () => {
  const api = fakeSpeech(quota);
  const { gladys, app, clock } = await makeApp({ api });
  await gladys.fake.ttsSynthesize('Hello', 'en');
  for (const wait of [HOUR, 2 * HOUR]) {
    await clock.advance(wait + SECOND);
    await gladys.fake.ttsSynthesize('Hello', 'en');
  }
  assert.equal(app.pauseStep, 4 * HOUR);
  const until = app.pauseUntil;
  assert.equal(app.pauseKind, 'quota');
  // A request already in flight answers 429 during the quota pause.
  app.failed(new SpeechError('throttled', { status: 429, code: 'HTTP 429' }), { key: KEY });
  assert.equal(app.pauseUntil, until, 'the quota pause is kept');
  assert.equal(app.pauseKind, 'quota');
  await clock.advance(3 * HOUR);
  assert.ok(app.pausedFor() > 0, 'still paused after the 1 h of a 429');
});

test('fixed salt, a key matching both fingerprints: tried in the process, refused after a restart', async () => {
  const salt = 'fedcba9876543210fedcba9876543210';
  const pair = (key) => [fp8(salt, 'a', { key }), fp8(salt, 'b', { key })];
  const [a, b] = pair(KEY);
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let twin;
  search: for (const w of abc)
    for (const x of abc)
      for (const y of abc)
        for (const z of abc) {
          const key = `${KEY.slice(0, 28)}${w}${x}${y}${z}`;
          const [ka, kb] = pair(key);
          if (key !== KEY && ka === a && kb === b) {
            twin = key;
            break search;
          }
        }
  assert.ok(twin, 'a key matching both bytes exists among 1.6 million');
  const store = createMemoryStore();
  const api = fakeSpeech(refused);
  const { gladys, app } = await makeApp({ store, api, newSalt: () => salt });
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.deepEqual(store.data.refused, { salt, fp: [a, b] });
  api.answer = () => ({ audio: MP3 });
  await gladys.fake.configUpdated({ ...CONFIG, api_key: twin });
  assert.equal((await gladys.fake.ttsSynthesize('Hello', 'en')).success, true);
  assert.equal(api.calls.length, 2, 'in the process the full hash tells the keys apart');
  await app.stop();
  // After a restart only the fingerprints are left: the 1 in 65 536 case.
  const stored = createMemoryStore({ refused: { salt, fp: [a, b] } });
  const again = await makeApp({ store: stored, api, config: { ...CONFIG, api_key: twin } });
  assert.equal(again.app.refused.salt, salt);
  assert.equal(api.calls.length, 2);
  assert.equal((await again.gladys.fake.ttsSynthesize('Hello', 'en')).success, false);
  assert.equal(api.calls.length, 2, 'both fingerprints match: refused, the Test button clears it');
  await again.app.stop();
});

test('brute force: an 8-bit fingerprint points at about 1 key in 256, never at one key', () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const base = {};
  const target = fp8(salt, 'a', { ...base, key: KEY });
  let n = 0;
  let matches = 0;
  for (const key of candidates()) {
    n += 1;
    if (fp8(salt, 'a', { ...base, key }) === target) matches += 1;
  }
  // About n / 256 = 69 keys fit the fingerprint: it tells nothing of the key.
  assert.ok(matches > n / 256 / 2 && matches < (n / 256) * 2, `${matches} of ${n}`);
});

test('a cut connection stays counted; /data unread is said; an inactive account is refused too', async () => {
  const store = createMemoryStore();
  store.unreadable = true;
  const api = fakeSpeech(() => {
    throw new SpeechError('network', { code: 'ECONNRESET', sent: true });
  });
  const { gladys, app } = await makeApp({ store, api });
  assert.match(lastStatus(gladys)[1], /daily counter is not saved/);
  const cut = await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.match(cut.error, /connection was cut/);
  assert.equal(app.usage.used, 1, 'maybe counted by VoiceRSS: kept');
  api.answer = () => {
    throw new SpeechError('refused', { status: 200, code: 'account_inactive' });
  };
  assert.match((await gladys.fake.ttsSynthesize('Hello 2', 'en')).error, /inactive account/);
  await gladys.fake.ttsSynthesize('Hello 3', 'en');
  assert.equal(api.calls.length, 2, 'never sent again by itself');
});

test('the count reaches /data before the request leaves (1 s at most for a stuck volume)', async () => {
  const clock = testClock({ start: START });
  const store = createMemoryStore();
  const save = store.save;
  let delay = 500;
  store.save = (next) =>
    new Promise((resolve) => clock.timers.setTimeout(() => resolve(save(next)), delay));
  const { gladys, api } = await makeApp({ store, clock });
  const first = gladys.fake.ttsSynthesize('Hello', 'en');
  await settle();
  assert.equal(api.calls.length, 0, 'waits for the write');
  await clock.advance(500);
  assert.equal(api.calls.length, 1);
  assert.equal(store.data.usage.used, 1);
  assert.equal((await first).success, true);
  // A volume that never answers holds the request 1 s, not more.
  delay = 3_600_000;
  const second = gladys.fake.ttsSynthesize('Hello again', 'en');
  await settle();
  await clock.advance(999);
  assert.equal(api.calls.length, 1);
  await clock.advance(2);
  assert.equal(api.calls.length, 2);
  assert.equal((await second).success, true);
});

test('/data failing or slow never blocks a synthesis; the limit holds in memory; the status says it', async () => {
  const clock = testClock({ start: START });
  const store = createMemoryStore();
  store.failSave = true;
  const config = { ...CONFIG, daily_request_limit: 2 };
  const { gladys, api, app } = await makeApp({ store, clock, config });
  assert.equal((await gladys.fake.ttsSynthesize('One', 'en')).success, true);
  assert.equal(api.calls.length, 1);
  assert.match(
    lastStatus(gladys)[1],
    /daily counter is not saved.*only guaranteed until the next restart/,
  );
  // The limit still holds, counted in memory.
  assert.equal((await gladys.fake.ttsSynthesize('Two', 'en')).success, true);
  const over = await gladys.fake.ttsSynthesize('Three', 'en');
  assert.match(over.error, /daily limit/);
  assert.equal(api.calls.length, 2);
  assert.equal(app.usage.used, 2);
  // Writable again: the status says so no more.
  store.failSave = false;
  await gladys.fake.configUpdated({ ...CONFIG, daily_request_limit: 100 });
  await gladys.fake.ttsSynthesize('Three bis', 'en');
  assert.equal(lastStatus(gladys)[0], true);
  assert.doesNotMatch(lastStatus(gladys)[1], /not saved/);

  // A write that hangs: the request leaves after 1 s, the status says it.
  const save = store.save;
  store.save = () => new Promise(() => {});
  const pending = gladys.fake.ttsSynthesize('Four', 'en');
  await settle();
  await clock.advance(SECOND + 1);
  assert.equal((await pending).success, true);
  assert.match(lastStatus(gladys)[1], /daily counter is not saved/);
  store.save = save;
});

test('stop while the count is being written: nothing sent, no client made', async () => {
  const store = createMemoryStore();
  const { gladys, api, app, clock } = await makeApp({ store });
  store.save = () => new Promise(() => {});
  const pending = gladys.fake.ttsSynthesize('Hello', 'en');
  await settle();
  await app.stop();
  await clock.advance(SECOND + 1); // the 1 s budget of the write ends
  const ack = await pending;
  assert.equal(ack.success, false);
  assert.equal(api.calls.length, 0);
  assert.equal(api.clients.length, 0);
});

test('a read-only /data is said as soon as the first write fails, before any synthesis', async () => {
  const store = createMemoryStore();
  store.failSave = true;
  const { gladys, api } = await makeApp({ store });
  assert.equal(api.calls.length, 0);
  assert.match(lastStatus(gladys)[1], /daily counter is not saved/);
});

test('a voice or rate changed while a request waits in the queue: sent and cached with the new one', async () => {
  const releases = [];
  const api = fakeSpeech(
    () => new Promise((resolve) => releases.push(() => resolve({ audio: MP3 }))),
  );
  const { gladys, app } = await makeApp({ api });
  const running = [0, 1].map((i) => gladys.fake.ttsSynthesize(`${i}`, 'en'));
  const waiting = gladys.fake.ttsSynthesize('w', 'en');
  await settle();
  assert.equal(app.usage.used, 2);
  await gladys.fake.configUpdated({ ...CONFIG, speaking_rate: -5, voice_en: 'en-us:Mike' });
  releases[0]();
  await settle();
  assert.equal(api.calls.length, 3);
  assert.deepEqual([api.calls[2].voice, api.calls[2].rate], ['en-us:Mike', -5]);
  assert.equal(app.usage.used, 3);
  releases[1]();
  releases[2]();
  await Promise.all([...running, waiting]);
  // Cached under the voice and rate really used: asked again, not sent again.
  await gladys.fake.ttsSynthesize('w', 'en');
  assert.equal(api.calls.length, 3);
});

test('the Test button respects the daily limit: refused, nothing sent', async () => {
  const store = createMemoryStore({ usage: { day: '2026-11-11', used: 350 } });
  const { gladys, api } = await makeApp({ store });
  const ack = await gladys.fake.action('test_voice', {});
  assert.equal(ack.success, false);
  assert.match(JSON.stringify(ack), /daily limit of 350 requests is reached/);
  assert.equal(api.calls.length, 0);
});

test('a clock behind at start never overwrites the count of a later day kept in /data', async () => {
  // 2026-11-11 22:00 UTC, /data already on the 12th (the clock was right before).
  const clock = testClock({ start: Date.UTC(2026, 10, 11, 22, 0, 0) });
  const store = createMemoryStore({ usage: { day: '2026-11-12', used: 300 } });
  const { gladys, app } = await makeApp({ store, clock });
  assert.deepEqual(store.data.usage, { day: '2026-11-12', used: 300 });
  await gladys.fake.ttsSynthesize('Hello', 'en');
  assert.deepEqual(app.usage, { day: '2026-11-12', used: 301 });
  // Midnight: the 12th at last, the count goes on.
  await clock.advance(2 * HOUR + SECOND);
  await gladys.fake.ttsSynthesize('Hello again', 'en');
  assert.deepEqual(store.data.usage, { day: '2026-11-12', used: 302 });
});

test('cleanText: U+FFFE, U+FFFF and a lone surrogate become a space, even a surrogate left by the cut', () => {
  assert.equal(cleanText('a￾b￿c\uD800d'), 'a b c d');
  assert.equal(cleanText('ok 😀'), 'ok 😀');
  const cut = cleanText(`${'x'.repeat(1999)}😀`);
  assert.equal(cut.length, 1999); // the half pair at 2,000 becomes a space, then trimmed
  assert.ok(!/[\uD800-\uDFFF]/.test(cut.slice(-1)));
});

test('a day of /data far ahead or unreadable: never a block for days, never a lost count', async () => {
  assert.equal(nextDay('2026-11-11'), '2026-11-12');
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
  assert.equal(nextDay('2028-02-28'), '2028-02-29');
  // Far ahead (a clock that was ahead when /data was written): carried over onto today.
  const far = createMemoryStore({ usage: { day: '9999-12-31', used: 3 } });
  const config = { ...CONFIG, daily_request_limit: 4 };
  const a = await makeApp({ store: far, config });
  assert.deepEqual(far.data.usage, { day: '2026-11-11', used: 3 });
  assert.equal((await a.gladys.fake.ttsSynthesize('One', 'en')).success, true);
  assert.deepEqual(a.app.usage, { day: '2026-11-11', used: 4 });
  assert.match((await a.gladys.fake.ttsSynthesize('Two', 'en')).error, /daily limit/);
  // A new day (UTC) starts from zero again, as usual.
  await a.clock.advance(14 * HOUR);
  assert.equal((await a.gladys.fake.ttsSynthesize('Two', 'en')).success, true);
  assert.deepEqual(far.data.usage, { day: '2026-11-12', used: 1 });
  // Unreadable days: not counted, replaced by the current one.
  for (const day of ['zzzz', '2026-11', '2026-13-01', '2026-11-32', 20261111]) {
    const bad = createMemoryStore({ usage: { day, used: 999 } });
    const b = await makeApp({ store: bad });
    assert.deepEqual(bad.data.usage, { day: '2026-11-11', used: 0 }, String(day));
    assert.equal(b.app.usage.used, 0);
  }
});

test('a request past the limit is refused before the queue, without taking a place in it', async () => {
  const releases = [];
  const api = fakeSpeech(
    () => new Promise((resolve) => releases.push(() => resolve({ audio: MP3 }))),
  );
  const config = { ...CONFIG, daily_request_limit: 2 };
  const { gladys, app } = await makeApp({ api, config });
  const running = [0, 1].map((i) => gladys.fake.ttsSynthesize(`${i}`, 'en'));
  await settle();
  const over = gladys.fake.ttsSynthesize('z', 'en');
  await settle();
  assert.equal(app.waiting.length, 0, 'never queued');
  assert.match((await over).error, /daily limit of 2 requests is reached/);
  releases.forEach((r) => r());
  await Promise.all(running);
  assert.equal(api.calls.length, 2);
});
