// -----------------------------------------------------------------------------
// src/voicerss.js with Node's real fetch against a local HTTP server playing the
// VoiceRSS API after its documentation (https://www.voicerss.org/api/): the
// request sent, the "ERROR: " texts, the bounds on the answer, no redirect
// followed, no retry, the key never in a URL nor an error.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import {
  SpeechError,
  classifyErrorText,
  classifyNetwork,
  classifyStatus,
  createSpeech,
  formOf,
  looksLikeMp3,
} from '../src/voicerss.js';
import { ENDPOINT } from '../src/constants.js';
import { KEY } from './helpers/app.js';

const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64, 7)]);

/** A VoiceRSS on 127.0.0.1: `handler(req, body, res)`; `requests` records each one. */
async function fakeVoiceRss(handler) {
  const srv = { requests: [], sockets: new Set() };
  srv.server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      srv.requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      handler(req, body, res);
    });
  });
  srv.server.on('connection', (s) => {
    srv.sockets.add(s);
    s.on('close', () => srv.sockets.delete(s));
  });
  await new Promise((resolve) => srv.server.listen(0, '127.0.0.1', resolve));
  srv.url = `http://127.0.0.1:${srv.server.address().port}/`;
  srv.close = () => {
    for (const s of srv.sockets) s.destroy();
    return new Promise((resolve) => srv.server.close(resolve));
  };
  return srv;
}

const clientFor = (srv) =>
  createSpeech({ key: KEY, endpoint: srv.url, userAgent: `gladys-voicerss/${pkg.version}` });

const request = (signal = AbortSignal.timeout(10_000), text = 'Bonjour à tous & merci') => ({
  hl: 'fr-fr',
  voice: 'Bette',
  rate: -2,
  text,
  signal,
});

const errorAnswer =
  (text, status = 200) =>
  (req, body, res) => {
    res.writeHead(status, { 'content-type': 'text/plain' });
    res.end(`ERROR: ${text}`);
  };

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('the official endpoint, over HTTPS', () => {
  assert.equal(ENDPOINT, 'https://api.voicerss.org/');
});

test('one POST, the parameters in a form body (never in the URL), the MP3 back', async (t) => {
  const srv = await fakeVoiceRss((req, body, res) => {
    res.writeHead(200, { 'content-type': 'audio/mpeg' });
    res.end(MP3);
  });
  t.after(() => srv.close());
  const { audio } = await clientFor(srv).synthesize(request());
  assert.deepEqual(audio, MP3);
  assert.equal(srv.requests.length, 1);
  const [r] = srv.requests;
  assert.equal(r.method, 'POST');
  assert.equal(r.url, '/', 'nothing in the query string');
  assert.equal(r.headers['content-type'], 'application/x-www-form-urlencoded; charset=UTF-8');
  assert.equal(r.headers['user-agent'], `gladys-voicerss/${pkg.version}`);
  const form = Object.fromEntries(new URLSearchParams(r.body));
  assert.deepEqual(form, {
    key: KEY,
    hl: 'fr-fr',
    v: 'Bette',
    r: '-2',
    c: 'MP3',
    f: '24khz_16bit_mono',
    src: 'Bonjour à tous & merci',
  });
  // A text cannot add a parameter (form encoding).
  assert.equal(
    new URLSearchParams(formOf({ ...request(), key: KEY, text: 'a&key=x' })).getAll('key').length,
    1,
  );
});

test('the error texts of the documentation, answered with a 200: classified by a fixed code', async (t) => {
  const cases = [
    ['The API key is not available!', 'refused', 'key_unknown'],
    ['The account is inactive!', 'refused', 'account_inactive'],
    ['The subscription is expired or requests count limitation is exceeded!', 'quota', 'quota'],
    ['The request content length is too large!', 'invalid', 'too_long'],
    ['The language does not support!', 'invalid', 'language'],
    ['The language is not specified!', 'invalid', 'missing_parameter'],
    ['The text is not specified!', 'invalid', 'missing_parameter'],
    ['The API key is not specified!', 'invalid', 'missing_parameter'],
    ['The subscription does not support SSML!', 'invalid', 'ssml'],
    [`Something new about ${KEY} and Bonjour`, 'invalid', 'unknown_error'],
  ];
  let text;
  const srv = await fakeVoiceRss((req, body, res) => errorAnswer(text)(req, body, res));
  t.after(() => srv.close());
  for (const [said, kind, code] of cases) {
    text = said;
    const err = await clientFor(srv)
      .synthesize(request())
      .catch((e) => e);
    assert.ok(err instanceof SpeechError, said);
    assert.deepEqual([err.kind, err.code, err.status], [kind, code, 200], said);
    // Never the text of the answer, never the key.
    assert.ok(!err.message.includes(KEY) && !String(err.detail).includes(KEY));
    assert.ok(!err.message.includes('Bonjour'));
  }
  // Only the key refused by VoiceRSS itself is a refusal (never "not specified").
  assert.equal(
    classifyErrorText(Buffer.from('ERROR: The API key is not specified!')).kind,
    'invalid',
  );
});

test('an error text under another HTTP status wins; without it, the status decides', async (t) => {
  let mode = 'text401';
  const srv = await fakeVoiceRss((req, body, res) => {
    if (mode === 'text401')
      return errorAnswer('The API key is not available!', 401)(req, body, res);
    const status = { s401: 401, s403: 403, s429: 429, s503: 503, s400: 400 }[mode];
    res.writeHead(status, { 'retry-after': '120', 'content-type': 'text/html' });
    res.end('<html>nope</html>');
  });
  t.after(() => srv.close());
  const speech = clientFor(srv);
  const run = () => speech.synthesize(request()).catch((e) => e);
  let err = await run();
  assert.deepEqual([err.kind, err.status], ['refused', 401]);
  // A 401/403 without the text of VoiceRSS is never a refusal of the key.
  mode = 's401';
  assert.equal((await run()).kind, 'denied');
  mode = 's403';
  assert.equal((await run()).kind, 'denied');
  mode = 's429';
  err = await run();
  assert.deepEqual([err.kind, err.retryAfterMs], ['throttled', 120_000]);
  mode = 's503';
  assert.equal((await run()).kind, 'unavailable');
  mode = 's400';
  err = await run();
  assert.deepEqual([err.kind, err.detail], ['invalid', 'HTTP 400']);
});

test('a redirect is never followed (the form body would go with it)', async (t) => {
  const other = await fakeVoiceRss((req, body, res) => res.end(MP3));
  t.after(() => other.close());
  const srv = await fakeVoiceRss((req, body, res) => {
    res.writeHead(307, { location: other.url });
    res.end();
  });
  t.after(() => srv.close());
  const err = await clientFor(srv)
    .synthesize(request())
    .catch((e) => e);
  assert.equal(err.kind, 'bad_answer');
  assert.equal(other.requests.length, 0);
});

test('an answer too large is cut at 5 MB; not MP3 or empty is refused, and counted as sent', async (t) => {
  let mode = 'huge';
  const srv = await fakeVoiceRss((req, body, res) => {
    if (mode === 'declared') {
      res.writeHead(200, {
        'content-type': 'audio/mpeg',
        'content-length': String(64 * 1024 * 1024),
      });
      res.write(Buffer.from('ID3'));
    } else if (mode === 'huge') {
      res.writeHead(200, { 'content-type': 'audio/mpeg' });
      const chunk = Buffer.alloc(256 * 1024, 0xff);
      let sent = 0;
      const pump = () => {
        while (sent < 64 * 1024 * 1024) {
          sent += chunk.length;
          if (!res.write(chunk)) return res.once('drain', pump);
        }
        res.end();
      };
      res.on('close', () => (srv.sentBeforeClose = sent));
      pump();
    } else if (mode === 'html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html>maintenance</html>');
    } else if (mode === 'wav') {
      res.writeHead(200, { 'content-type': 'audio/wav' });
      res.end(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(40)]));
    } else {
      res.writeHead(200, { 'content-type': 'audio/mpeg' });
      res.end();
    }
  });
  t.after(() => srv.close());
  const speech = clientFor(srv);
  let err = await speech.synthesize(request()).catch((e) => e);
  assert.equal(err.kind, 'too_large');
  // No status: the app keeps it counted (VoiceRSS may have counted it).
  assert.equal(err.status, undefined);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok((srv.sentBeforeClose ?? 0) < 32 * 1024 * 1024, `${srv.sentBeforeClose}`);
  mode = 'declared';
  err = await speech.synthesize(request(AbortSignal.timeout(2000))).catch((e) => e);
  assert.equal(err.kind, 'too_large');
  for (mode of ['html', 'wav', 'empty']) {
    err = await speech.synthesize(request()).catch((e) => e);
    assert.equal(err.kind, 'bad_answer', mode);
    assert.equal(err.status, undefined, mode);
  }
});

test('an MP3 whose tag holds the word ERROR is a clip, not an error', async (t) => {
  const clip = Buffer.concat([Buffer.from('ID3\u0004\u0000TIT2ERROR: title'), Buffer.alloc(32, 1)]);
  const srv = await fakeVoiceRss((req, body, res) => {
    res.writeHead(200, { 'content-type': 'audio/mpeg' });
    res.end(clip);
  });
  t.after(() => srv.close());
  assert.deepEqual((await clientFor(srv).synthesize(request())).audio, clip);
});

test('an MP3 is recognised by its bytes, whatever the content type', () => {
  assert.ok(looksLikeMp3(Buffer.from('ID3\u0004')));
  assert.ok(looksLikeMp3(Buffer.from([0xff, 0xfb, 0x90, 0x44])));
  assert.ok(!looksLikeMp3(Buffer.from('RIFF')));
  assert.ok(!looksLikeMp3(Buffer.from([0xff, 0x1b, 0, 0])));
  assert.ok(!looksLikeMp3(Buffer.from('ID')));
});

test('a text whose form body passes 100 KB is never sent', async (t) => {
  const srv = await fakeVoiceRss((req, body, res) => res.end(MP3));
  t.after(() => srv.close());
  // 2,000 characters of 4-byte UTF-8, each percent-encoded to 12 bytes: 24 KB.
  const ok = await clientFor(srv).synthesize(request(undefined, '😀'.repeat(1000)));
  assert.ok(ok.audio.length > 0);
  const err = await clientFor(srv)
    .synthesize(request(undefined, '😀'.repeat(9000)))
    .catch((e) => e);
  assert.deepEqual([err.kind, err.sent], ['invalid', false]);
  assert.equal(srv.requests.length, 1);
});

test('a silent VoiceRSS is aborted by the signal; a refused connection was never sent', async (t) => {
  const srv = await fakeVoiceRss(() => {});
  t.after(() => srv.close());
  const started = performance.now();
  const err = await clientFor(srv)
    .synthesize(request(AbortSignal.timeout(300)))
    .catch((e) => e);
  assert.equal(err.kind, 'timeout');
  assert.ok(performance.now() - started < 5000);

  const stall = await fakeVoiceRss((req, body, res) => {
    res.writeHead(200, { 'content-type': 'audio/mpeg' });
    res.write(Buffer.from('ID3'));
  });
  t.after(() => stall.close());
  const cut = await clientFor(stall)
    .synthesize(request(AbortSignal.timeout(300)))
    .catch((e) => e);
  assert.equal(cut.kind, 'timeout');

  const closed = await fakeVoiceRss(() => {});
  await closed.close();
  const net = await clientFor(closed)
    .synthesize(request())
    .catch((e) => e);
  assert.deepEqual([net.kind, net.code, net.sent], ['network', 'ECONNREFUSED', false]);
});

test('a connection cut after the request is sent: one request, network, sent', async (t) => {
  const srv = await fakeVoiceRss((req) => req.socket.destroy());
  t.after(() => srv.close());
  const err = await clientFor(srv)
    .synthesize(request())
    .catch((e) => e);
  assert.deepEqual([err.kind, err.sent], ['network', true]);
  assert.equal(srv.requests.length, 1);
});

test('a fetch error quoting the URL and the key never carries them on', async () => {
  const leaky = createSpeech({
    key: KEY,
    userAgent: 'x',
    fetch: async () => {
      throw Object.assign(new TypeError(`fetch failed for https://api.voicerss.org/?key=${KEY}`), {
        cause: { code: 'ECONNRESET', message: `key=${KEY}` },
      });
    },
  });
  const err = await leaky.synthesize(request()).catch((e) => e);
  assert.equal(err.kind, 'network');
  assert.ok(!JSON.stringify({ ...err, message: err.message }).includes(KEY));
  assert.ok(!err.message.includes('voicerss.org/?'));
});

test('classify: unknown codes kept out, not-sent codes recognised', () => {
  const odd = classifyNetwork(
    Object.assign(new TypeError('fetch failed'), { cause: { code: 'x\r\ny' } }),
  );
  assert.deepEqual([odd.code, odd.sent], ['network', true]);
  const dns = classifyNetwork(
    Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }),
  );
  assert.equal(dns.sent, false);
  assert.equal(classifyNetwork(new Error('x'), AbortSignal.abort()).kind, 'timeout');
  assert.equal(classifyStatus(302).kind, 'bad_answer');
  assert.equal(classifyStatus(401).detail, undefined);
});

test('an endless error answer is read no further than 1 KB, then dropped', async (t) => {
  let closed = false;
  const srv = await fakeVoiceRss((req, body, res) => {
    res.writeHead(400, { 'content-type': 'text/plain' });
    res.write('ERROR: The language does not support!');
    const chunk = Buffer.alloc(64 * 1024, 65);
    const timer = setInterval(() => res.write(chunk), 5);
    res.on('close', () => {
      closed = true;
      clearInterval(timer);
    });
  });
  t.after(() => srv.close());
  const started = performance.now();
  const err = await clientFor(srv)
    .synthesize(request(AbortSignal.timeout(3000)))
    .catch((e) => e);
  assert.deepEqual([err.kind, err.code], ['invalid', 'language']);
  assert.ok(performance.now() - started < 1500);
  const until = performance.now() + 2000;
  while (!closed && performance.now() < until) await new Promise((r) => setTimeout(r, 20));
  assert.ok(closed, 'the server saw the answer dropped');
});
