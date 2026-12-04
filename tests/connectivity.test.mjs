import assert from 'node:assert/strict';
import test from 'node:test';
import { probeTarget, connectionResult } from '../connectivity.js';

const ok = { ok: true, status: 200, latencyMs: 12 };
const failed = { ok: false, status: 403, latencyMs: 12 };

test('HTTP errors and HTML challenge pages are not successful image loads', async () => {
  for (const response of [new Response('blocked', { status: 403 }),
    new Response('<html>challenge</html>', { headers: { 'content-type': 'text/html' } }),
    new Response('', { headers: { 'content-type': 'image/png' } })]) {
    assert.equal((await probeTarget('https://example.com', { image: true, fetchImpl: async () => response })).ok, false);
  }
  assert.equal((await probeTarget('https://example.com', { image: true,
    fetchImpl: async () => new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } }) })).ok, true);
});

test('truncated image body rejects the probe', async () => {
  await assert.rejects(probeTarget('https://example.com', { image: true,
    fetchImpl: async () => ({ ok: true, headers: new Headers({ 'content-type': 'image/png' }),
      arrayBuffer: async () => { throw new Error('terminated'); } }) }), /terminated/);
});

test('blocked CDN selects relay, but never while disabled', () => {
  const result = connectionResult({ enabled: true, site: ok, directCdn: failed, relay: ok });
  assert.equal(result.ok, true);
  assert.equal(result.imageFallback, true);
  assert.equal(result.cdn.via, 'wsrv.nl');
  assert.equal(result.level, 'warn');
  const disabled = connectionResult({ enabled: false, site: ok, directCdn: failed, relay: ok });
  assert.equal(disabled.imageFallback, false);
  assert.equal(disabled.ok, false);
});

test('CDN and relay HTTP errors stay failures; site 403 asks for a challenge', () => {
  const broken = connectionResult({ enabled: true, site: ok, directCdn: failed, relay: failed });
  assert.equal(broken.ok, false);
  assert.equal(broken.cdn.ok, false);
  const challenge = connectionResult({ enabled: true, site: failed, directCdn: ok });
  assert.equal(challenge.ok, false);
  assert.match(challenge.hint, /Cloudflare/);
  assert.equal(challenge.level, 'warn');
});
