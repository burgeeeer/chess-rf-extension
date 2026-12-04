const el = {
  statusPill: document.getElementById('status-pill'),
  conflictBanner: document.getElementById('conflict-banner'),
  conflictText: document.getElementById('conflict-text'),
  stateTitle: document.getElementById('state-title'),
  stateSub: document.getElementById('state-sub'),
  btnPower: document.getElementById('btn-power'),
  btnPowerLabel: document.getElementById('btn-power-label'),
  probeStrip: document.getElementById('probe-strip'),
  probeSiteVal: document.getElementById('probe-site-val'),
  probeCdnVal: document.getElementById('probe-cdn-val'),
  feedbackBox: document.getElementById('feedback-box'),
  btnOpen: document.getElementById('btn-open'),
  btnOpenLabel: document.getElementById('btn-open-label'),
  btnCheck: document.getElementById('btn-check'),
  btnRefresh: document.getElementById('btn-refresh'),
};

let currentState = { enabled: false, sourceHost: '', cachedAt: 0, hasCache: false };
let activeChessTabId = null;

async function sendBg(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response) {
    throw new Error('Фоновый процесс расширения не отвечает.');
  }
  return response;
}

function showNotice(text, kind = 'neutral') {
  if (!text) {
    el.feedbackBox.hidden = true;
    el.feedbackBox.textContent = '';
    return;
  }
  el.feedbackBox.hidden = false;
  el.feedbackBox.className = 'notice-box';
  if (kind === 'ok') el.feedbackBox.classList.add('is-ok');
  if (kind === 'err') el.feedbackBox.classList.add('is-err');
  if (kind === 'warn') el.feedbackBox.classList.add('is-warn');
  el.feedbackBox.textContent = text;
}

function renderProbeCell(target, probe, isSite) {
  target.className = 'probe-val mono';
  if (!probe || (!probe.ok && !(isSite && probe.status === 403))) {
    target.classList.add('is-err');
    target.textContent = probe?.status ? `HTTP ${probe.status}` : 'Нет ответа';
    return;
  }
  if (isSite && probe.status === 403) {
    target.classList.add('is-warn');
    target.textContent = `403 · ${probe.latencyMs} мс`;
    return;
  }
  target.classList.add('is-ok');
  target.textContent = `${probe.via ? probe.via + ' · ' : ''}${probe.status} · ${probe.latencyMs} мс`;
}

function renderState(state, proxyInfo) {
  currentState = state;

  const conflict =
    proxyInfo?.levelOfControl === 'controlled_by_other_extensions' ||
    proxyInfo?.levelOfControl === 'not_controllable';

  el.conflictBanner.hidden = !conflict;
  if (conflict) {
    el.conflictText.textContent =
      proxyInfo.levelOfControl === 'controlled_by_other_extensions'
        ? 'Прокси занят другим расширением (VPN/прокси). Отключите его, чтобы этот обход заработал.'
        : 'Настройки прокси заблокированы политикой браузера или системы.';
  }

  el.statusPill.className = 'pill';
  el.btnPower.classList.remove('is-on', 'is-off');

  if (state.enabled && conflict) {
    el.statusPill.classList.add('pill-err');
    el.statusPill.textContent = 'Конфликт';
    el.stateTitle.textContent = 'Доступ перехвачен другим расширением';
    el.stateSub.textContent = 'Отключите мешающее прокси-расширение.';
    el.btnPower.classList.add('is-on');
    el.btnPowerLabel.textContent = 'Выключить';
  } else if (state.enabled) {
    el.statusPill.classList.add('pill-ok');
    el.statusPill.textContent = 'Включён';
    el.stateTitle.textContent = 'Chess.com включён';
    el.stateSub.textContent = state.sourceHost
      ? `Маршрут АнтиЗапрет (${state.sourceHost})`
      : 'Выборочный маршрут активен';
    el.btnPower.classList.add('is-on');
    el.btnPowerLabel.textContent = 'Выключить';
  } else {
    el.statusPill.classList.add('pill-muted');
    el.statusPill.textContent = 'Выключен';
    el.stateTitle.textContent = 'Доступ к Chess.com выключен';
    el.stateSub.textContent = 'Трафик идёт напрямую через вашего провайдера.';
    el.btnPower.classList.add('is-off');
    el.btnPowerLabel.textContent = 'Включить Chess.com';
  }

  el.btnRefresh.hidden = !state.enabled;
}

async function refreshActiveTabState() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) {
    try {
      const host = new URL(tab.url).hostname.toLowerCase();
      if (host === 'chess.com' || host.endsWith('.chess.com')) {
        activeChessTabId = tab.id;
        el.btnOpenLabel.textContent = 'Обновить вкладку';
        return;
      }
    } catch {
      // Ignore special browser pages such as chrome://
    }
  }
  activeChessTabId = null;
  el.btnOpenLabel.textContent = 'Открыть Chess.com';
}

function setBusy(busy) {
  el.btnPower.disabled = busy;
  el.btnCheck.disabled = busy;
  el.btnRefresh.disabled = busy;
}

async function runConnectivityCheck() {
  setBusy(true);
  el.probeStrip.hidden = false;
  el.probeSiteVal.className = 'probe-val mono';
  el.probeCdnVal.className = 'probe-val mono';
  el.probeSiteVal.textContent = '...';
  el.probeCdnVal.textContent = '...';
  showNotice('');

  try {
    const response = await sendBg({ type: 'CHECK_CONNECTION' });
    const res = response.result;
    if (!response.ok || !res) {
      showNotice(response.error || 'Не удалось проверить доступ.', 'err');
      return;
    }

    renderProbeCell(el.probeSiteVal, res.site, true);
    renderProbeCell(el.probeCdnVal, res.cdn, false);

    if (res.hint) {
      showNotice(res.hint, res.level);
    }
  } catch (err) {
    showNotice(err.message, 'err');
  } finally {
    setBusy(false);
  }
}

async function togglePower(forceRefresh = false) {
  const targetEnabled = forceRefresh ? true : !currentState.enabled;
  setBusy(true);
  el.probeStrip.hidden = true;
  showNotice(targetEnabled ? 'Загружаю актуальный маршрут АнтиЗапрета...' : '');

  try {
    const response = await sendBg({
      type: 'SET_ENABLED',
      enabled: targetEnabled,
      forceRefresh,
    });
    if (response.state) {
      renderState(response.state, response.proxyInfo);
    }

    if (!response.ok) {
      showNotice(response.error || 'Не удалось включить обход.', 'err');
      return;
    }

    if (response.warning) {
      showNotice(response.warning, 'warn');
    } else if (targetEnabled) {
      await runConnectivityCheck();
      if (activeChessTabId !== null) {
        await chrome.tabs.reload(activeChessTabId);
      }
    } else {
      showNotice('');
    }
  } catch (err) {
    showNotice(err.message, 'err');
  } finally {
    setBusy(false);
  }
}

el.btnPower.addEventListener('click', () => togglePower(false));
el.btnRefresh.addEventListener('click', () => togglePower(true));
el.btnCheck.addEventListener('click', runConnectivityCheck);

el.btnOpen.addEventListener('click', async () => {
  if (activeChessTabId !== null) {
    await chrome.tabs.reload(activeChessTabId);
    window.close();
    return;
  }
  await chrome.tabs.create({ url: 'https://www.chess.com/play/online' });
  window.close();
});

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [res] = await Promise.all([
      sendBg({ type: 'GET_STATE' }),
      refreshActiveTabState(),
    ]);
    if (res.ok) {
      renderState(res.state, res.proxyInfo);
    } else {
      showNotice(res.error || 'Не удалось загрузить состояние.', 'err');
    }
  } catch (err) {
    showNotice(err.message, 'err');
  }
});
