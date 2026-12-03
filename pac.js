// Main chess.com domain — route through AntiZapret proxy
export const PROXY_DOMAINS = [
  'chess.com',
  'chesscdn.com',
];

// CDN and challenge domains — go DIRECT (AntiZapret returns 403 for these)
export const DIRECT_DOMAINS = [
  'chesscomfiles.com',
  'challenges.cloudflare.com',
];

export const PAC_MIRRORS = [
  'https://p.thenewone.lol:8443/proxy.pac',
  'https://antizapret.prostovpn.org:8443/proxy.pac',
  'https://antizapret.prostovpn.org/proxy.pac',
];

export const PAC_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_PAC_BYTES = 8 * 1024 * 1024;

export function isValidPacSource(text) {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > MAX_PAC_BYTES) return false;
  if (trimmed.startsWith('<')) return false;
  return /\bfunction\s+FindProxyForURL\s*\(/.test(trimmed) || /\bFindProxyForURL\s*=/.test(trimmed);
}

export function buildChessOnlyPac(upstreamPacSource) {
  if (!isValidPacSource(upstreamPacSource)) {
    throw new Error('Некорректный формат PAC-скрипта.');
  }

  // Isolate AntiZapret arrays inside one top-level IIFE so they initialize once per PAC load.
  return `var _azFindProxy = (function(nativeDnsResolve) {
  var dnsCache = Object.create(null);
  var dnsCacheSize = 0;
  function dnsResolve(host) {
    var key = String(host).toLowerCase().replace(/\\.$/, "");
    var now = Date.now();
    var cached = dnsCache[key];
    if (cached && now < cached.expires) return cached.value;
    var value = nativeDnsResolve(host);
    if (dnsCacheSize >= 128) {
      dnsCache = Object.create(null);
      dnsCacheSize = 0;
    }
    if (!dnsCache[key]) dnsCacheSize++;
    dnsCache[key] = { value: value, expires: Date.now() + (value ? 60000 : 5000) };
    return value;
  }
${upstreamPacSource}
  return typeof FindProxyForURL === "function" ? FindProxyForURL : null;
})(dnsResolve);

function FindProxyForURL(url, host) {
  var h = String(host || "").toLowerCase().replace(/\\.$/, "");
  
  // CDN and challenge domains go DIRECT immediately (AntiZapret returns 403 for these)
  // This avoids slow dnsResolve() calls in upstream PAC for each asset request
  var directDomains = ${JSON.stringify(DIRECT_DOMAINS)};
  for (var i = 0; i < directDomains.length; i++) {
    var d = directDomains[i];
    if (h === d || dnsDomainIs(h, "." + d)) {
      return "DIRECT";
    }
  }
  
  // Check if this is a chess.com domain that needs proxy
  var proxyDomains = ${JSON.stringify(PROXY_DOMAINS)};
  var needsProxy = false;
  for (var i = 0; i < proxyDomains.length; i++) {
    var d = proxyDomains[i];
    if (h === d || dnsDomainIs(h, "." + d)) {
      needsProxy = true;
      break;
    }
  }
  
  if (!needsProxy || !_azFindProxy) {
    return "DIRECT";
  }

  // Route chess.com through AntiZapret proxy
  return _azFindProxy(url, host) || "DIRECT";
}`;
}

export function formatMirrorHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
