import {
  PAC_CACHE_TTL_MS,
  PAC_MIRRORS,
  buildChessOnlyPac,
  formatMirrorHost,
  isValidPacSource,
} from './pac.js';
import { CDN_PROBE_URL, IMAGE_RELAY_PROBE_URL, probeTarget, connectionResult } from './connectivity.js';

const STORAGE_KEY = 'chessOneClickState';
const ALARM_REFRESH = 'refresh-pac';
const FETCH_TIMEOUT_MS = 8000;

const DEFAULT_STATE = {
  enabled: false,
  cachedPac: '',
  cachedSource: '',
  cachedAt: 0,
  mirrors: PAC_MIRRORS,
};

let creatingOffscreen = null;
let imageCheck = null;
let imageCheckAt = 0;

async function getImageState() {
  const state = await getState();
  if (!state.enabled) return { enabled: false, imageFallback: false };
  if (!imageCheck || Date.now() - imageCheckAt > 60000) {
    imageCheckAt = Date.now();
    imageCheck = probeTarget(CDN_PROBE_URL, { image: true })
      .catch(() => ({ ok: false }))
      .then(cdn => ({ imageFallback: !cdn.ok }));
  }
  const images = await imageCheck;
  // The user may have disabled bypass while the probe was in flight.
  return { enabled: (await getState()).enabled, ...images };
}

async function notifyImageState(state) {
  const tabs = await chrome.tabs.query({ url: 'https://*.chess.com/*' });
  await Promise.all(tabs.map(tab => chrome.tabs.sendMessage(tab.id, {
    type: 'IMAGE_FALLBACK_STATE', state,
  }).catch(() => {})));
}

function proxyGet() {
  return new Promise((resolve, reject) => {
    chrome.proxy.settings.get({ incognito: false }, (details) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(details);
    });
  });
}

function proxySet(value) {
  return new Promise((resolve, reject) => {
    chrome.proxy.settings.set({ value, scope: 'regular' }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve();
    });
  });
}

function proxyClear() {
  return new Promise((resolve, reject) => {
    chrome.proxy.settings.clear({ scope: 'regular' }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve();
    });
  });
}

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl],
  });
  if (contexts.length > 0) return;

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['WORKERS'],
    justification: 'Run Stockfish 19 WASM WebWorker for Chess.com game analysis',
  });
  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function getState() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const raw = stored[STORAGE_KEY] || {};
  return {
    enabled: Boolean(raw.enabled),
    cachedPac: typeof raw.cachedPac === 'string' ? raw.cachedPac : '',
    cachedSource: typeof raw.cachedSource === 'string' ? raw.cachedSource : '',
    cachedAt: Number(raw.cachedAt) || 0,
    mirrors: Array.isArray(raw.mirrors) && raw.mirrors.length > 0 ? raw.mirrors : PAC_MIRRORS,
  };
}

async function saveState(next) {
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
  return next;
}

function hasProxyConflict(proxyInfo) {
  return (
    proxyInfo?.levelOfControl === 'controlled_by_other_extensions' ||
    proxyInfo?.levelOfControl === 'not_controllable'
  );
}

async function updateBadge(enabled, proxyInfo, hasError = false) {
  if (enabled && (hasProxyConflict(proxyInfo) || hasError)) {
    await chrome.action.setBadgeText({ text: '!' });
    await chrome.action.setBadgeBackgroundColor({ color: '#C43E3E' });
    return;
  }

  if (enabled) {
    await chrome.action.setBadgeText({ text: 'ON' });
    await chrome.action.setBadgeBackgroundColor({ color: '#2F8F4E' });
    return;
  }

  await chrome.action.setBadgeText({ text: '' });
}

async function fetchFromMirrors(mirrors) {
  const errors = [];
  for (const url of mirrors) {
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!response.ok) {
        errors.push(`${formatMirrorHost(url)}: HTTP ${response.status}`);
        continue;
      }
      const text = await response.text();
      if (!isValidPacSource(text)) {
        errors.push(`${formatMirrorHost(url)}: некорректный PAC`);
        continue;
      }
      return { pacText: text, sourceUrl: url };
    } catch (err) {
      errors.push(`${formatMirrorHost(url)}: ${err.name === 'TimeoutError' ? 'таймаут' : 'недоступно'}`);
    }
  }
  throw new Error(
    `Не удалось загрузить маршрут АнтиЗапрета (${errors.join('; ')}). Возможно, зеркала заблокированы провайдером.`
  );
}

async function enableBypass(forceRefresh = false) {
  const state = await getState();
  const proxyBefore = await proxyGet();

  if (hasProxyConflict(proxyBefore)) {
    await updateBadge(true, proxyBefore);
    return { ok: false, error: 'Настройки прокси заняты другим расширением.', state, proxyInfo: proxyBefore };
  }

  const cacheFresh = state.cachedPac && Date.now() - state.cachedAt < PAC_CACHE_TTL_MS;
  let pacText = state.cachedPac;
  let sourceUrl = state.cachedSource;
  let usedStaleCache = false;
  let refreshWarning = '';

  if (forceRefresh || !cacheFresh) {
    try {
      const fetched = await fetchFromMirrors(state.mirrors);
      pacText = fetched.pacText;
      sourceUrl = fetched.sourceUrl;
    } catch (err) {
      if (state.cachedPac) {
        usedStaleCache = true;
        refreshWarning = 'Зеркала сейчас недоступны, используется сохранённый маршрут.';
      } else {
        await saveState({ ...state, enabled: false });
        await proxyClear();
        await updateBadge(false, proxyBefore);
        return { ok: false, error: err.message, state: { ...state, enabled: false }, proxyInfo: proxyBefore };
      }
    }
  }

  const wrappedPac = buildChessOnlyPac(pacText);
  await proxySet({
    mode: 'pac_script',
    pacScript: { data: wrappedPac, mandatory: false },
  });

  const nextState = await saveState({
    ...state,
    enabled: true,
    cachedPac: pacText,
    cachedSource: sourceUrl,
    cachedAt: usedStaleCache ? state.cachedAt : Date.now(),
  });

  await chrome.alarms.create(ALARM_REFRESH, { periodInMinutes: 720 });
  const proxyAfter = await proxyGet();
  await updateBadge(true, proxyAfter);
  imageCheck = null;
  getImageState().then(notifyImageState).catch(() => {});

  return {
    ok: true,
    state: nextState,
    proxyInfo: proxyAfter,
    warning: refreshWarning,
  };
}

async function disableBypass() {
  const state = await getState();
  await proxyClear();
  await chrome.alarms.clear(ALARM_REFRESH);
  const nextState = await saveState({ ...state, enabled: false });
  const proxyAfter = await proxyGet();
  await updateBadge(false, proxyAfter);
  imageCheck = null;
  await notifyImageState({ enabled: false, imageFallback: false });
  return { ok: true, state: nextState, proxyInfo: proxyAfter };
}

async function checkConnectivity() {
  const [siteRes, cdnRes] = await Promise.allSettled([
    probeTarget('https://www.chess.com/'),
    probeTarget(CDN_PROBE_URL, { image: true }),
  ]);
  const site = siteRes.status === 'fulfilled' ? siteRes.value : { ok: false, error: siteRes.reason?.message };
  const directCdn = cdnRes.status === 'fulfilled' ? cdnRes.value : { ok: false, error: cdnRes.reason?.message };
  const enabled = (await getState()).enabled;
  const relay = enabled && !directCdn.ok
    ? await probeTarget(IMAGE_RELAY_PROBE_URL, { image: true }).catch(error => ({ ok: false, error: error.message }))
    : null;
  const result = connectionResult({ enabled, site, directCdn, relay });
  imageCheckAt = Date.now();
  imageCheck = Promise.resolve({ imageFallback: result.imageFallback });
  await notifyImageState({ enabled, imageFallback: result.imageFallback });
  return result;
}

function publicState(state) {
  return {
    enabled: state.enabled,
    sourceHost: state.cachedSource ? formatMirrorHost(state.cachedSource) : '',
    cachedAt: state.cachedAt,
    hasCache: Boolean(state.cachedPac),
  };
}

const REVIEW_SCRIPTS = [
  'content/image-fallback.js',
  'vendor/chess.js',
  'analysis/book.js',
  'analysis/classifier.js',
  'analysis/dom.js',
  'content/review-panel.js',
];

async function injectReviewIntoTab(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: REVIEW_SCRIPTS,
  });
}

async function openReviewOnChessCom() {
  const chessTabs = await chrome.tabs.query({ url: 'https://*.chess.com/*' });
  const activeChess = chessTabs.find((t) => t.active) || chessTabs[0];

  if (activeChess) {
    await chrome.tabs.update(activeChess.id, { active: true });
    await injectReviewIntoTab(activeChess.id);
    await chrome.tabs.sendMessage(activeChess.id, { type: 'OPEN_REVIEW_PANEL' }).catch(() => {});
    return;
  }

  const created = await chrome.tabs.create({ url: 'https://www.chess.com/analysis' });
  const listener = async (tabId, changeInfo) => {
    if (tabId !== created.id || changeInfo.status !== 'complete') return;
    chrome.tabs.onUpdated.removeListener(listener);
    await injectReviewIntoTab(tabId).catch(() => {});
    await chrome.tabs.sendMessage(tabId, { type: 'OPEN_REVIEW_PANEL' }).catch(() => {});
  };
  chrome.tabs.onUpdated.addListener(listener);
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await saveState(DEFAULT_STATE);
  }
  const state = await getState();
  if (state.enabled) {
    await enableBypass(false);
  } else {
    const proxyInfo = await proxyGet();
    await updateBadge(false, proxyInfo);
  }

  // Inject into already-open chess.com tabs so user does not have to reload manually after update
  const tabs = await chrome.tabs.query({ url: 'https://*.chess.com/*' }).catch(() => []);
  for (const tab of tabs) {
    injectReviewIntoTab(tab.id).catch(() => {});
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const state = await getState();
  if (state.enabled) {
    await enableBypass(false);
  } else {
    const proxyInfo = await proxyGet();
    await updateBadge(false, proxyInfo);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_REFRESH) return;
  const state = await getState();
  if (state.enabled) {
    await enableBypass(true);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target === 'offscreen') return false;

  if (
    message.type === 'ANALYSIS_PROGRESS' ||
    message.type === 'ANALYSIS_COMPLETE' ||
    message.type === 'ANALYSIS_ERROR'
  ) {
    if (message.tabId) {
      chrome.tabs.sendMessage(message.tabId, message).catch(() => {});
    }
    return false;
  }

  (async () => {
    try {
      if (message.type === 'GET_STATE') {
        const state = await getState();
        const proxyInfo = await proxyGet();
        await updateBadge(state.enabled, proxyInfo);
        sendResponse({ ok: true, state: publicState(state), proxyInfo });
        return;
      }

      if (message.type === 'GET_IMAGE_FALLBACK') {
        sendResponse({ ok: true, state: await getImageState() });
        return;
      }

      if (message.type === 'SET_ENABLED') {
        const res = message.enabled
          ? await enableBypass(Boolean(message.forceRefresh))
          : await disableBypass();
        sendResponse({
          ok: res.ok,
          error: res.error,
          warning: res.warning,
          state: publicState(res.state),
          proxyInfo: res.proxyInfo,
        });
        return;
      }

      if (message.type === 'CHECK_CONNECTION') {
        const result = await checkConnectivity();
        sendResponse({ ok: true, result });
        return;
      }

      if (message.type === 'OPEN_REVIEW_ON_CHESSCOM') {
        await openReviewOnChessCom();
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'START_ANALYSIS') {
        await ensureOffscreenDocument();
        await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'START_ANALYSIS',
          jobId: message.jobId,
          fens: message.fens,
          depth: message.depth || 14,
          tabId: sender.tab?.id || null,
        });
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'CANCEL_ANALYSIS') {
        await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'CANCEL_ANALYSIS',
          jobId: message.jobId,
        }).catch(() => {});
        sendResponse({ ok: true });
        return;
      }

      if (message.type === 'EVAL_FEN') {
        await ensureOffscreenDocument();
        const res = await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'EVAL_FEN',
          fen: message.fen,
          depth: message.depth || 14,
        });
        sendResponse(res || { ok: false, error: 'Engine returned no response' });
        return;
      }

      sendResponse({ ok: false, error: 'Неизвестная команда' });
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
  })();

  return true;
});
