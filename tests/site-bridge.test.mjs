import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const script = await readFile(new URL('../content/site-bridge.js', import.meta.url), 'utf8');
const origin = 'https://burgeeeer.github.io';
const url = 'https://api.chess.com/pub/player/hikaru/games/archives';

test('bridge relays only archive requests from its own window and origin', async () => {
  const window = new EventTarget();
  const requests = [];
  const responses = [];
  window.postMessage = (...args) => responses.push(args);
  vm.runInNewContext(script, {
    window, location: { origin }, chrome: { runtime: {
      sendMessage(message, callback) {
        requests.push(message);
        callback({ status: 200, data: { archives: [] } });
      },
    } },
  });
  function send(type, eventOrigin = origin, source = window) {
    window.dispatchEvent(Object.assign(new Event('message'), {
      origin: eventOrigin, source, data: { source: 'chess-review-page', reqId: 1, type, url },
    }));
  }
  send('ENABLE');
  send('STATUS');
  send('CHESSCOM_FETCH', 'https://example.com');
  send('CHESSCOM_FETCH', origin, {});
  send('CHESSCOM_FETCH');
  await Promise.resolve();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].type, 'CHESSCOM_FETCH');
  assert.equal(requests[0].url, url);
  assert.equal(responses.length, 1);
  assert.equal(responses[0][0].status, 200);
  assert.equal(responses[0][1], origin);
});
