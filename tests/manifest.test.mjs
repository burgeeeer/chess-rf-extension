import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const manifest = JSON.parse(
  await readFile(new URL('../manifest.json', import.meta.url), 'utf8')
);

test('page scripts and extension resources are restricted to Chess.com', () => {
  assert.deepEqual(manifest.content_scripts.flatMap(entry => entry.matches), ['https://*.chess.com/*']);
  assert.deepEqual(manifest.web_accessible_resources.flatMap(entry => entry.matches), ['https://*.chess.com/*']);
  assert.equal(manifest.externally_connectable, undefined);
});

test('host permissions allow only Chess.com, its CDN, image relay and PAC mirrors', () => {
  assert.deepEqual(manifest.host_permissions, [
    '*://*.chess.com/*', '*://chess.com/*',
    '*://*.chesscdn.com/*', '*://chesscdn.com/*',
    '*://*.chesscomfiles.com/*', '*://chesscomfiles.com/*',
    'https://*.thenewone.lol/*', 'https://*.prostovpn.org/*',
    'https://wsrv.nl/*',
  ]);
  assert.ok(manifest.permissions.includes('proxy'));
  assert.ok(!manifest.permissions.includes('tabs'));
});
