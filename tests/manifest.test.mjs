import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const manifest = JSON.parse(
  await readFile(new URL('../manifest.json', import.meta.url), 'utf8')
);

test('manifest exposes the site bridge on the review site', () => {
  const scripts = manifest.content_scripts || [];
  const bridge = scripts.find((entry) => (entry.js || []).includes('content/site-bridge.js'));
  assert.ok(bridge, 'site-bridge.js must be registered as a content script');

  assert.deepEqual(bridge.matches, ['https://burgeeeer.github.io/chess-review/*']);
  assert.equal(bridge.run_at, 'document_start');
});

test('extension can fetch chess.com API for the site', () => {
  const hosts = manifest.host_permissions || [];
  assert.ok(
    hosts.some((pattern) => pattern.includes('*.chess.com')),
    'background fetch to api.chess.com needs host permission'
  );
  assert.ok(
    (manifest.permissions || []).includes('proxy'),
    'the extension must still be able to switch the bypass proxy'
  );
});
