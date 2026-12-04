export const CDN_PROBE_URL = 'https://images.chesscomfiles.com/chess-themes/pieces/neo/150/wn.png';
export const IMAGE_RELAY_PROBE_URL = 'https://wsrv.nl/?url=' + encodeURIComponent(CDN_PROBE_URL);

export async function probeTarget(url, { image = false, fetchImpl = fetch } = {}) {
  const startedAt = performance.now();
  const response = await fetchImpl(url, {
    cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000),
  });
  const contentType = response.headers.get('content-type') || '';
  // Consume the image: receiving headers alone does not prove the body loaded.
  let hasBody = true;
  if (image && response.ok && contentType.startsWith('image/')) {
    hasBody = (await response.arrayBuffer()).byteLength > 0;
  } else await response.body?.cancel();
  return {
    ok: response.ok && (!image || (contentType.startsWith('image/') && hasBody)),
    status: response.status,
    latencyMs: Math.round(performance.now() - startedAt),
  };
}

export function connectionResult({ enabled, site, directCdn, relay }) {
  const imageFallback = enabled && !directCdn.ok;
  const cdn = imageFallback && relay?.ok ? { ...relay, via: 'wsrv.nl' } : directCdn;
  if (!site.ok && site.status !== 403) return {
    ok: false, level: 'err', site, cdn, directCdn, imageFallback,
    hint: enabled ? 'Chess.com недоступен. Нажмите «Обновить маршрут» или попробуйте позже.'
      : 'Обход выключен. Нажмите «Включить Chess.com».',
  };
  const hints = [];
  if (site.status === 403) hints.push('Cloudflare просит проверку безопасности (HTTP 403). Откройте Chess.com и обновите страницу.');
  if (!cdn.ok) hints.push('Картинки недоступны: CDN и резервный сервис не отвечают. Попробуйте позже.');
  else if (imageFallback) hints.push('Картинки загружаются через резервный сервис wsrv.nl. Обновите вкладку Chess.com.');
  else if (!enabled) hints.push('Открывается напрямую без прокси расширения.');
  return { ok: site.ok && cdn.ok, level: !cdn.ok || site.status === 403 || imageFallback ? 'warn' : 'ok',
    site, cdn, directCdn, imageFallback, hint: hints.join(' ') };
}
