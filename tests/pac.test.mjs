import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

import {
  PAC_MIRRORS,
  buildChessOnlyPac,
  formatMirrorHost,
  isValidPacSource,
} from '../pac.js';

function evalPac(pacSource, { dnsResolve = () => null, now = () => Date.now() } = {}) {
  const context = {
    dnsResolve,
    Date: { now },
    dnsDomainIs(host, domain) {
      return host.length >= domain.length && host.endsWith(domain);
    },
  };
  vm.createContext(context);
  vm.runInContext(pacSource, context);
  return context.FindProxyForURL;
}

const SAMPLE_ANTIZAPRET_PAC = `
var blocked = ["chess.com", "rutracker.org"];
function FindProxyForURL(url, host) {
  for (var i = 0; i < blocked.length; i++) {
    if (host === blocked[i] || dnsDomainIs(host, "." + blocked[i])) {
      return "HTTPS proxy-ssl.antizapret.prostovpn.org:3143; PROXY proxy-nossl.antizapret.prostovpn.org:3128; DIRECT";
    }
  }
  return "DIRECT";
}
`;

const SAMPLE_ANTIZAPRET_WITH_CDN = `
var blocked = ["chess.com", "chesscomfiles.com", "rutracker.org"];
function FindProxyForURL(url, host) {
  for (var i = 0; i < blocked.length; i++) {
    if (host === blocked[i] || dnsDomainIs(host, "." + blocked[i])) {
      return "HTTPS proxy-ssl.antizapret.prostovpn.org:3143; DIRECT";
    }
  }
  return "DIRECT";
}
`;

test('routes Chess.com via AntiZapret, leaves unlisted CDN DIRECT to avoid Squid 403, and keeps non-chess DIRECT', () => {
  const wrapped = buildChessOnlyPac(SAMPLE_ANTIZAPRET_PAC);
  const findProxy = evalPac(wrapped);

  const expected = 'HTTPS proxy-ssl.antizapret.prostovpn.org:3143; PROXY proxy-nossl.antizapret.prostovpn.org:3128; DIRECT';
  assert.equal(findProxy('https://www.chess.com/play/online', 'www.chess.com'), expected);
  assert.equal(findProxy('wss://live.chess.com/cometd', 'live.chess.com'), expected);
  assert.equal(findProxy('https://images.chesscomfiles.com/a.png', 'images.chesscomfiles.com'), 'DIRECT');

  // Even sites listed in AntiZapret (e.g. rutracker.org) and normal sites stay DIRECT
  assert.equal(findProxy('https://rutracker.org/', 'rutracker.org'), 'DIRECT');
  assert.equal(findProxy('https://www.gosuslugi.ru/', 'www.gosuslugi.ru'), 'DIRECT');
  assert.equal(findProxy('https://mychess.com/', 'mychess.com'), 'DIRECT');
  assert.equal(findProxy('https://chess.com.evil.ru/', 'chess.com.evil.ru'), 'DIRECT');
});

test('reuses upstream DNS for Chess.com assets without caching URL routing decisions', () => {
  let time = 0;
  const calls = [];
  const findProxy = evalPac(buildChessOnlyPac(`
    function FindProxyForURL(url, host) {
      var ip = dnsResolve(host);
      return ip && url.indexOf('/direct') === -1 ? 'PROXY proxy.example:3128' : 'DIRECT';
    }
  `), { now: () => time, dnsResolve: (host) => { calls.push(host); return '192.0.2.1'; } });
  for (let i = 0; i < 30; i++) {
    assert.equal(findProxy('https://www.chess.com/bundles/' + i, 'www.chess.com'), 'PROXY proxy.example:3128');
  }
  assert.equal(findProxy('https://www.chess.com/direct', 'www.chess.com'), 'DIRECT');
  assert.equal(findProxy('https://images.chesscomfiles.com/a.png', 'images.chesscomfiles.com'), 'DIRECT');
  assert.deepEqual(calls, ['www.chess.com']);
  time = 60001;
  findProxy('https://www.chess.com/bundles/next', 'www.chess.com');
  assert.deepEqual(calls, ['www.chess.com', 'www.chess.com']);
});

test('routes chesscomfiles.com DIRECT even when upstream PAC includes it (AntiZapret returns 403)', () => {
  const findProxy = evalPac(buildChessOnlyPac(SAMPLE_ANTIZAPRET_WITH_CDN));
  // chesscomfiles.com goes DIRECT because AntiZapret proxy returns 403 for it
  assert.equal(
    findProxy('https://images.chesscomfiles.com/a.png', 'images.chesscomfiles.com'),
    'DIRECT'
  );
  // challenges.cloudflare.com also goes DIRECT
  assert.equal(
    findProxy('https://challenges.cloudflare.com/cdn-cgi/challenge', 'challenges.cloudflare.com'),
    'DIRECT'
  );
});

test('rejects HTML error pages and invalid PAC responses', () => {
  assert.equal(isValidPacSource('<html><body>502 Bad Gateway</body></html>'), false);
  assert.equal(isValidPacSource(''), false);
  assert.equal(isValidPacSource('console.log("no pac")'), false);
  assert.equal(isValidPacSource(SAMPLE_ANTIZAPRET_PAC), true);
  assert.throws(() => buildChessOnlyPac('<html>403</html>'));
});

test('handles trailing line comments in upstream PAC without breaking wrapper IIFE', () => {
  const withComment = `${SAMPLE_ANTIZAPRET_PAC}\n// trailing comment without newline`;
  const findProxy = evalPac(buildChessOnlyPac(withComment));
  assert.match(findProxy('https://www.chess.com/', 'www.chess.com'), /^HTTPS proxy-ssl/);
});

test('exposes official AntiZapret PAC mirrors and safe host formatter', () => {
  assert.equal(PAC_MIRRORS.length >= 2, true);
  assert.equal(formatMirrorHost('https://p.thenewone.lol:8443/proxy.pac'), 'p.thenewone.lol:8443');
});
