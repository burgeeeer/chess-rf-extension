// Bridge between the Chess Review website and the extension background.
// It is injected only into the review site (see manifest content_scripts).
//
// Relay public archive requests; the page cannot change proxy settings.
(() => {
  'use strict';

  const PAGE_SOURCE = 'chess-review-page';
  const EXT_SOURCE = 'chess-rf-extension';
  function post(payload) {
    try {
      window.postMessage({ source: EXT_SOURCE, ...payload }, location.origin);
    } catch {
      /* ignore */
    }
  }

  function sendBackground(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          const err = chrome.runtime.lastError;
          if (err) {
            resolve({ ok: false, error: err.message });
            return;
          }
          resolve(response || { ok: false, error: 'Пустой ответ расширения' });
        });
      } catch (err) {
        resolve({ ok: false, error: String((err && err.message) || err) });
      }
    });
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.source !== PAGE_SOURCE || !Number.isSafeInteger(data.reqId)) return;
    const reqId = data.reqId;

    switch (data.type) {
      case 'PING':
        post({ type: 'PONG', reqId });
        break;

      case 'CHESSCOM_FETCH': {
        sendBackground({ type: 'CHESSCOM_FETCH', url: data.url }).then((res) =>
          post({ type: 'CHESSCOM_FETCH_RESULT', reqId, ...res })
        );
        break;
      }

      default:
        break;
    }
  });

})();
