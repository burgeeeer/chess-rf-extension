(function () {
  'use strict';

  if (window.__CHESS_RF_REVIEW_LOADED__) return;
  window.__CHESS_RF_REVIEW_LOADED__ = true;

  const ChessCtor = globalThis.Chess;
  const Classifier = globalThis.ChessReviewClassifier;
  const Book = globalThis.ChessOpeningBook;
  const Dom = globalThis.ChessComDom;
  if (!ChessCtor || !Classifier || !Book || !Dom) return;

  const PANEL_CSS = `
    :host {
      all: initial;
      font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
      color: #f2f5f0;
      z-index: 2147483000;
    }
    * { box-sizing: border-box; }
    .launcher {
      position: fixed;
      right: 18px;
      bottom: 76px;
      z-index: 2147483001;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 40px;
      padding: 0 14px;
      border-radius: 0;
      background: #141515;
      border: 1.5px solid #a4f474;
      color: #f2f5f0;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.03em;
      cursor: pointer;
      touch-action: none;
      user-select: none;
      transition: background-color 120ms, color 120ms;
    }
    .launcher:hover { background: #222623; color: #a4f474; }
    .launcher:focus-visible { outline: 2px solid #a4f474; outline-offset: 2px; }
    .panel {
      position: fixed;
      right: 16px;
      bottom: 16px;
      top: 16px;
      width: 396px;
      max-width: calc(100vw - 32px);
      z-index: 2147483002;
      display: flex;
      flex-direction: column;
      background-color: #141515;
      background-image:
        linear-gradient(to right, #1e211f 1px, transparent 1px),
        linear-gradient(to bottom, #1e211f 1px, transparent 1px);
      background-size: 20px 20px;
      border: 1px solid #2c312d;
      border-top: 2px solid #a4f474;
      border-radius: 0;
      overflow: hidden;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 11px 14px;
      background: #1a1d1b;
      border-bottom: 1px solid #2c312d;
    }
    .head-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .head-dot {
      width: 7px;
      height: 7px;
      background: #a4f474;
      flex-shrink: 0;
    }
    .head-badge {
      padding: 2px 6px;
      border-radius: 0;
      background: #141515;
      border: 1px solid #a4f474;
      color: #a4f474;
      font-size: 10px;
      font-weight: 700;
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 0;
      border: 1px solid #2c312d;
      background: #222623;
      color: #939c94;
      cursor: pointer;
    }
    .icon-btn:hover { color: #f2f5f0; border-color: #a4f474; }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 14px;
      background: #1a1d1b;
      border-bottom: 1px solid #2c312d;
    }
    .select, .btn {
      height: 32px;
      border-radius: 0;
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid #434b44;
      background: #222623;
      color: #f2f5f0;
      cursor: pointer;
    }
    .select { padding: 0 8px; }
    .btn { padding: 0 11px; display: inline-flex; align-items: center; gap: 6px; }
    .btn:hover:not(:disabled) { background: #2b302c; border-color: #a4f474; }
    .saved-list { display:flex; flex-direction:column; gap:6px; padding:10px; background:#1a1d1b; }
    .saved-row { display:flex; gap:6px; align-items:center; }
    .saved-open { flex:1; min-width:0; text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .saved-delete { flex:none; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-primary {
      flex: 1;
      justify-content: center;
      background: #a4f474;
      border-color: #a4f474;
      color: #0c1209;
    }
    .btn-primary:hover:not(:disabled) { background: #baf990; border-color: #baf990; }
    .btn-danger {
      flex: 1;
      justify-content: center;
      background: #2a1516;
      border-color: #66292c;
      color: #fca5a5;
    }
    .body {
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    #rf-results {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .notice {
      padding: 9px 10px;
      border-radius: 0;
      font-size: 12px;
      line-height: 1.45;
      background: #1a1d1b;
      border: 1px solid #2c312d;
      border-left: 2px solid #939c94;
      color: #cbd2ca;
    }
    .notice.is-warn { background: #241f12; border-color: #634d1d; border-left-color: #fcd34d; color: #fcd34d; }
    .notice.is-err { background: #2a1516; border-color: #66292c; border-left-color: #fca5a5; color: #fca5a5; }
    .progress-wrap {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
    }
    .progress-top {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #f2f5f0;
    }
    .progress-track {
      height: 6px;
      border-radius: 0;
      background: #141515;
      border: 1px solid #2c312d;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      width: 0%;
      background: #a4f474;
      transition: width 120ms;
    }
    .pgn-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
    }
    .pgn-input {
      width: 100%;
      min-height: 82px;
      padding: 8px;
      border-radius: 0;
      border: 1px solid #434b44;
      background: #141515;
      color: #f2f5f0;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 11px;
      resize: vertical;
    }
    .acc-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .acc-card {
      padding: 10px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .acc-side { font-size: 11px; color: #939c94; display: flex; align-items: center; gap: 6px; }
    .swatch { width: 10px; height: 10px; border-radius: 0; display: inline-block; }
    .swatch-w { background: #f2f5f0; border: 1px solid #6b7280; }
    .swatch-b { background: #262926; border: 1px solid #6b7280; }
    .acc-val {
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 18px;
      font-weight: 800;
      color: #a4f474;
      font-variant-numeric: tabular-nums;
    }
    .opening-chip {
      padding: 6px 9px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
      font-size: 11.5px;
      color: #dce2da;
    }
    .eval-chart {
      width: 100%;
      height: 76px;
      background: #101211;
      border: 1px solid #2c312d;
      border-radius: 0;
      cursor: pointer;
      display: block;
    }
    .coach-card {
      padding: 11px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
      border-left: 2px solid #a4f474;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .coach-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .coach-move {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 14px;
      font-weight: 700;
    }
    .coach-move svg { width: 18px; height: 18px; flex-shrink: 0; }
    .eval-pill {
      padding: 2px 7px;
      border-radius: 0;
      background: #141515;
      border: 1px solid #2c312d;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 12px;
      font-weight: 700;
    }
    .coach-text { font-size: 12.5px; color: #e2e7e0; line-height: 1.45; }
    .coach-best { font-size: 11.5px; color: #a4f474; font-family: "JetBrains Mono", Consolas, monospace; }
    .nav-bar {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }
    .nav-btn {
      height: 30px;
      border-radius: 0;
      border: 1px solid #2c312d;
      background: #1a1d1b;
      color: #f2f5f0;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .nav-btn:hover { background: #222623; border-color: #a4f474; }
    .select:focus-visible, .btn:focus-visible, .icon-btn:focus-visible, .nav-btn:focus-visible, .move-chip:focus-visible, .pgn-input:focus-visible {
      outline: 2px solid #a4f474;
      outline-offset: 2px;
    }
    .eval-strip {
      height: 7px;
      width: 100%;
      border-radius: 0;
      background: #232724;
      border: 1px solid #2c312d;
      overflow: hidden;
    }
    .eval-strip-fill {
      height: 100%;
      background: #f2f5f0;
      transition: width 160ms;
    }
    .cat-pill {
      padding: 1px 6px;
      border-radius: 0;
      background: #141515;
      border: 1px solid #2c312d;
      font-size: 11px;
      font-weight: 600;
    }
    .cats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 10px;
      padding: 9px 10px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
    }
    .cat-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11.5px;
      color: #dce2da;
    }
    .cat-label { display: inline-flex; align-items: center; gap: 5px; }
    .cat-label svg { width: 14px; height: 14px; }
    .cat-counts { font-family: "JetBrains Mono", Consolas, monospace; font-size: 11px; color: #939c94; }
    .moves-grid {
      display: grid;
      grid-template-columns: 32px 1fr 1fr;
      gap: 3px;
      padding: 8px;
      border-radius: 0;
      background: #1a1d1b;
      border: 1px solid #2c312d;
    }
    .move-num {
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 11px;
      color: #778079;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .move-chip {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      padding: 4px 7px;
      border-radius: 0;
      border: 1px solid transparent;
      background: transparent;
      color: #e2e7e0;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 12px;
      cursor: pointer;
      text-align: left;
    }
    .move-chip:hover { background: #222623; }
    .move-chip.is-active { background: #172414; border-color: #a4f474; color: #a4f474; }
    .move-chip svg { width: 13px; height: 13px; flex-shrink: 0; }
    .panel-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 14px;
      background: #1a1d1b;
      border-top: 1px solid #2c312d;
      font-family: "JetBrains Mono", Consolas, monospace;
      font-size: 10.5px;
      color: #939c94;
    }
    .mono { font-family: "JetBrains Mono", Consolas, monospace; font-variant-numeric: tabular-nums; }
    [hidden] { display: none !important; }
  `;

  const state = {
    open: false,
    depth: 14,
    analyzing: false,
    jobId: null,
    pgnDrawerOpen: false,
    sourceIsDom: true,
    sans: [],
    fens: [],
    evals: [],
    review: null,
    opening: null,
    currentPly: 0,
    flipped: false,
    lastUrl: location.href,
    notice: null,
  };
  const SAVED_KEY = 'chessRfSavedGames';
  const LAUNCHER_KEY = 'chessRfLauncherPosition';
  let savedGames = [];
  let launcherDrag = null;
  let suppressLauncherClick = false;

  let host = null;
  let shadow = null;
  let arrowOverlay = null;
  let boardResizeObserver = null;
  let lastBoardEl = null;
  const ui = {};

  function createHost() {
    if (document.getElementById('chess-rf-review-host')) return;
    host = document.createElement('div');
    host.id = 'chess-rf-review-host';
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = PANEL_CSS;

    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'launcher';
    launcher.setAttribute('aria-label', 'Открыть панель разбора партии Stockfish 19');
    launcher.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" fill="#141515" stroke="#a4f474" stroke-width="1.6"/><path d="M7 6h2v2h2V6h2v2h2V6h2v4l-1.5 1.5V16H17v2H7v-2h1.5v-4.5L7 10V6z" fill="#f2f5f0"/></svg>' +
      '<span>Анализ Stockfish 19</span>';

    const panel = document.createElement('aside');
    panel.className = 'panel';
    panel.setAttribute('aria-label', 'Панель анализа партий Stockfish 19');
    panel.hidden = true;
    panel.innerHTML = `
      <div class="head">
        <div class="head-title">
          <span class="head-dot" aria-hidden="true"></span>
          <span>РАЗБОР ПАРТИИ</span>
          <span class="head-badge">SF19 NNUE</span>
        </div>
        <button type="button" class="icon-btn" id="rf-close" aria-label="Свернуть панель разбора" title="Свернуть">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="toolbar">
        <select id="rf-depth" class="select" aria-label="Глубина анализа Stockfish 19" title="Глубина Stockfish 19">
          <option value="12">Глубина 12</option>
          <option value="14" selected>Глубина 14</option>
          <option value="16">Глубина 16</option>
          <option value="18">Глубина 18</option>
        </select>
        <button type="button" id="rf-analyze" class="btn btn-primary">Анализировать</button>
        <button type="button" id="rf-stop" class="btn btn-danger" hidden>Стоп</button>
        <button type="button" id="rf-pgn-toggle" class="btn">PGN</button>
        <button type="button" id="rf-saved-toggle" class="btn">Сохранённые</button>
      </div>
      <div class="body">
        <div id="rf-notice" class="notice" role="status" aria-live="polite" hidden></div>
        <div id="rf-pgn-box" class="pgn-box" hidden>
          <textarea id="rf-pgn-input" class="pgn-input" aria-label="Текст PGN партии" placeholder="Вставьте PGN партии..."></textarea>
          <button type="button" id="rf-pgn-run" class="btn btn-primary">Разобрать PGN</button>
        </div>
        <div id="rf-saved-list" class="saved-list" hidden></div>
        <div id="rf-progress" class="progress-wrap" hidden>
          <div class="progress-top">
            <span>Анализ Stockfish 19 Full NNUE...</span>
            <span id="rf-progress-text" class="mono">0 / 0</span>
          </div>
          <div class="progress-track"><div id="rf-progress-fill" class="progress-fill"></div></div>
        </div>
        <div id="rf-results" hidden></div>
      </div>
      <div class="panel-foot">
        <span>ENGINE // MULTIPV 3</span>
      </div>
    `;

    shadow.append(style, launcher, panel);
    (document.body || document.documentElement).appendChild(host);

    ui.launcher = launcher;
    ui.panel = panel;
    ui.close = shadow.getElementById('rf-close');
    ui.depth = shadow.getElementById('rf-depth');
    ui.analyze = shadow.getElementById('rf-analyze');
    ui.stop = shadow.getElementById('rf-stop');
    ui.pgnToggle = shadow.getElementById('rf-pgn-toggle');
    ui.pgnBox = shadow.getElementById('rf-pgn-box');
    ui.pgnInput = shadow.getElementById('rf-pgn-input');
    ui.pgnRun = shadow.getElementById('rf-pgn-run');
    ui.savedToggle = shadow.getElementById('rf-saved-toggle');
    ui.savedList = shadow.getElementById('rf-saved-list');
    ui.notice = shadow.getElementById('rf-notice');
    ui.progress = shadow.getElementById('rf-progress');
    ui.progressText = shadow.getElementById('rf-progress-text');
    ui.progressFill = shadow.getElementById('rf-progress-fill');
    ui.results = shadow.getElementById('rf-results');

    bindEvents();
    loadSavedGames();
    chrome.storage.local.get(LAUNCHER_KEY).then(data => {
      if (data[LAUNCHER_KEY]) placeLauncher(data[LAUNCHER_KEY]);
    }).catch(() => {});
    updatePageAvailability();
  }

  function placeLauncher(position) {
    const width = ui.launcher.offsetWidth || 190;
    const height = ui.launcher.offsetHeight || 40;
    const x = Math.max(0, Math.min(innerWidth - width, Number(position.x) || 0));
    const y = Math.max(0, Math.min(innerHeight - height, Number(position.y) || 0));
    Object.assign(ui.launcher.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
  }

  async function loadSavedGames() {
    try {
      const data = await chrome.storage.local.get(SAVED_KEY);
      savedGames = Array.isArray(data[SAVED_KEY]) ? data[SAVED_KEY] : [];
      renderSavedGames();
    } catch { setNotice('Не удалось прочитать сохранённые партии.', 'warn'); }
  }

  function renderSavedGames() {
    ui.savedList.replaceChildren();
    if (!savedGames.length) {
      ui.savedList.textContent = 'Пока нет сохранённых партий. Завершите разбор — партия сохранится автоматически.';
      return;
    }
    savedGames.forEach((game, index) => {
      const row = document.createElement('div');
      row.className = 'saved-row';
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'btn saved-open';
      open.textContent = `${game.title} · ${new Date(game.savedAt).toLocaleDateString('ru-RU')}`;
      open.addEventListener('click', () => openSavedGame(index));
      const remove = document.createElement('button');
      remove.type = 'button'; remove.className = 'btn saved-delete';
      remove.textContent = 'Удалить';
      remove.setAttribute('aria-label', `Удалить ${game.title}`);
      remove.addEventListener('click', async () => {
        savedGames.splice(index, 1);
        await chrome.storage.local.set({ [SAVED_KEY]: savedGames });
        renderSavedGames();
      });
      row.append(open, remove);
      ui.savedList.append(row);
    });
  }

  function openSavedGame(index) {
    if (Dom.isGameFinishedOnPage(location.href, document).reason === 'live') {
      setNotice('Сохранённые разборы недоступны во время живой игры.', 'warn');
      return;
    }
    const game = savedGames[index];
    if (!game?.review || !Array.isArray(game.sans)) return;
    state.sourceIsDom = false;
    state.sans = game.sans;
    state.evals = game.evals;
    state.opening = game.opening;
    state.review = game.review;
    state.currentPly = game.sans.length;
    ui.savedList.hidden = true;
    setNotice(`Открыт сохранённый разбор: ${game.title}`);
    renderResults();
    renderBoardArrows();
  }

  async function saveCompletedGame() {
    const sans = [...state.sans];
    const title = state.opening?.name || `Партия на ${Math.ceil(sans.length / 2)} ходов`;
    const game = {
      id: sans.join(' '), title, savedAt: Date.now(), sans,
      evals: state.evals.map(({ cp, mate, bestMove }) => ({ cp, mate, bestMove })),
      opening: state.opening, review: state.review,
    };
    savedGames = [game, ...savedGames.filter(item => item.id !== game.id)].slice(0, 10);
    try {
      await chrome.storage.local.set({ [SAVED_KEY]: savedGames });
      renderSavedGames();
    } catch { setNotice('Не удалось сохранить разбор: хранилище браузера заполнено.', 'warn'); }
  }

  function setNotice(text, level = 'info') {
    if (!text) {
      ui.notice.hidden = true;
      ui.notice.textContent = '';
      return;
    }
    ui.notice.hidden = false;
    ui.notice.className = 'notice';
    if (level === 'warn') ui.notice.classList.add('is-warn');
    if (level === 'err') ui.notice.classList.add('is-err');
    ui.notice.textContent = text;
  }

  function updatePageAvailability() {
    const gate = Dom.isGameFinishedOnPage(location.href, document);
    ui.pgnToggle.disabled = !gate.allowed && gate.reason === 'live';
    ui.pgnRun.disabled = ui.pgnToggle.disabled;
    ui.savedToggle.disabled = ui.pgnToggle.disabled;
    if (!gate.allowed && gate.reason === 'live') {
      state.pgnDrawerOpen = false;
      ui.pgnBox.hidden = true;
      ui.savedList.hidden = true;
      ui.analyze.disabled = true;
      ui.analyze.title = 'Доступно после завершения партии';
      if (!state.review) {
        setNotice('Партия ещё идёт — анализ откроется сразу после завершения (честная игра).', 'warn');
      }
      return false;
    }

    ui.analyze.disabled = state.analyzing;
    ui.analyze.title = '';
    if (!state.review && !state.analyzing) {
      setNotice(
        gate.reason === 'no_game'
          ? 'Откройте завершённую партию на chess.com или вставьте PGN для разбора.'
          : 'Нажмите «Анализировать», чтобы запустить Stockfish 19 Full NNUE.'
      );
    }
    return true;
  }

  function ensureArrowOverlay() {
    if (!arrowOverlay) {
      arrowOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrowOverlay.id = 'chess-rf-arrow-overlay';
      arrowOverlay.setAttribute('viewBox', '0 0 800 800');
      arrowOverlay.style.cssText = 'position:fixed;pointer-events:none;z-index:2147482900;display:none;';
      document.documentElement.appendChild(arrowOverlay);
    }
    const board = document.querySelector('wc-chess-board, chess-board');
    if (!board) {
      arrowOverlay.style.display = 'none';
      return null;
    }
    if (board !== lastBoardEl) {
      lastBoardEl = board;
      if (boardResizeObserver) boardResizeObserver.disconnect();
      boardResizeObserver = new ResizeObserver(syncArrowOverlayPosition);
      boardResizeObserver.observe(board);
    }
    syncArrowOverlayPosition();
    return board;
  }

  function syncArrowOverlayPosition() {
    if (!arrowOverlay || !lastBoardEl) return;
    if (!state.open || !state.review) {
      arrowOverlay.style.display = 'none';
      return;
    }
    const rect = lastBoardEl.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) {
      arrowOverlay.style.display = 'none';
      return;
    }
    arrowOverlay.style.display = 'block';
    arrowOverlay.style.left = `${rect.left}px`;
    arrowOverlay.style.top = `${rect.top}px`;
    arrowOverlay.style.width = `${rect.width}px`;
    arrowOverlay.style.height = `${rect.height}px`;
  }

  function squareCenter(sq, flipped) {
    const file = sq.charCodeAt(0) - 97;
    const rank = Number(sq[1]) - 1;
    const x = (flipped ? 7 - file : file) * 100 + 50;
    const y = (flipped ? rank : 7 - rank) * 100 + 50;
    return { x, y };
  }

  function renderBoardArrows() {
    const board = ensureArrowOverlay();
    if (!board || !arrowOverlay) return;
    if (!state.open || !state.review || !state.review.moves.length ||
        Dom.isGameFinishedOnPage(location.href, document).reason === 'live') {
      arrowOverlay.style.display = 'none';
      arrowOverlay.innerHTML = '';
      return;
    }

    const flipped = Boolean(board.classList?.contains('flipped'));
    const ply = state.currentPly;
    const move = ply > 0 ? state.review.moves[ply - 1] : null;
    const prevEval = state.evals[ply] || null;
    const bestFromPos = prevEval?.bestMove || null;
    const bestForCurrent = move ? move.bestUci : bestFromPos;

    const defs = `
      <defs>
        <marker id="rf-arr-best" markerWidth="4.5" markerHeight="4.5" refX="2.8" refY="2.25" orient="auto">
          <polygon points="0 0, 4.5 2.25, 0 4.5" fill="#a4f474" />
        </marker>
        <marker id="rf-arr-played" markerWidth="4.5" markerHeight="4.5" refX="2.8" refY="2.25" orient="auto">
          <polygon points="0 0, 4.5 2.25, 0 4.5" fill="#f7c631" />
        </marker>
      </defs>
    `;

    let shapes = '';
    if (bestForCurrent && bestForCurrent.length >= 4 && (!move || bestForCurrent !== move.uci)) {
      const p1 = squareCenter(bestForCurrent.slice(0, 2), flipped);
      const p2 = squareCenter(bestForCurrent.slice(2, 4), flipped);
      shapes += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#a4f474" stroke-width="15" stroke-linecap="round" stroke-opacity="0.9" marker-end="url(#rf-arr-best)" />`;
    }

    if (move) {
      const cat = Classifier.CATEGORIES[move.category];
      const dest = squareCenter(move.to, flipped);
      if (cat) {
        const bx = dest.x + 28;
        const by = dest.y - 28;
        shapes += `<circle cx="${bx}" cy="${by}" r="18" fill="${cat.color}" stroke="#0e1011" stroke-width="3" />`;
      }
    }

    arrowOverlay.innerHTML = defs + shapes;
    syncArrowOverlayPosition();
  }

  function syncBoardToPly(ply) {
    state.currentPly = Math.max(0, Math.min(state.sans.length, ply));
    if (state.sourceIsDom) {
      if (state.currentPly === 0) {
        const firstBtn = document.querySelector('[data-cy="move-list-first-move"], [aria-label*="First"], .move-list-buttons button');
        firstBtn?.click();
      } else {
        const node = document.querySelector(`vertical-move-list [data-ply="${state.currentPly}"], wc-simple-move-list [data-ply="${state.currentPly}"], .move-list [data-ply="${state.currentPly}"]`);
        node?.click();
      }
    }
    renderResults();
    renderBoardArrows();
  }

  function renderEvalChartSvg() {
    if (!state.review || !state.review.moves.length) return '';
    const W = 356;
    const H = 76;
    const midY = H / 2;
    const points = [50, ...state.review.moves.map((m) => m.winWhiteAfter)];
    const step = W / Math.max(1, points.length - 1);

    const coords = points.map((win, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (H - (win / 100) * H).toFixed(1);
      return `${x},${y}`;
    });
    const areaPoints = `0,${H} ${coords.join(' ')} ${W},${H}`;
    const cursorX = (state.currentPly * step).toFixed(1);

    return `
      <svg class="eval-chart" id="rf-eval-chart" role="img" aria-label="График оценки позиции по ходам" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <rect x="0" y="0" width="${W}" height="${midY}" fill="#171b18" />
        <rect x="0" y="${midY}" width="${W}" height="${midY}" fill="#101211" />
        <polygon points="${areaPoints}" fill="#f2f5f0" fill-opacity="0.24" />
        <polyline points="${coords.join(' ')}" fill="none" stroke="#a4f474" stroke-width="1.6" />
        <line x1="0" y1="${midY}" x2="${W}" y2="${midY}" stroke="#2c312d" stroke-width="1" />
        <line x1="${cursorX}" y1="0" x2="${cursorX}" y2="${H}" stroke="#f7c631" stroke-width="2" />
      </svg>
    `;
  }

  function renderResults() {
    if (!state.review) {
      ui.results.hidden = true;
      ui.results.innerHTML = '';
      return;
    }

    const r = state.review;
    const move = state.currentPly > 0 ? r.moves[state.currentPly - 1] : null;
    const curEval = move ? move.evalAfter : (state.evals[0] || { cp: 0, mate: null });
    const evalText = Classifier.formatEvalText(curEval);
    const winWhite = move ? move.winWhiteAfter : 50;
    const cat = move ? r.categories[move.category] : null;

    const openingHtml = state.opening?.name
      ? `<div class="opening-chip">${state.opening.eco ? `<span class="mono">${state.opening.eco}</span> ` : ''}${state.opening.name}</div>`
      : '';

    const coachHtml = move
      ? `
        <div class="coach-card">
          <div class="coach-top">
            <div class="coach-move">${cat.svg}<span>${move.moveNumber}${move.color === 'w' ? '.' : '...'} ${move.san}</span><span class="cat-pill" style="color:${cat.color}">${cat.labelRu}</span></div>
            <span class="eval-pill">${evalText}</span>
          </div>
          <div class="eval-strip" aria-hidden="true"><div class="eval-strip-fill" style="width:${winWhite.toFixed(1)}%"></div></div>
          <div class="coach-text">${move.comment}</div>
          ${move.bestSan && move.bestSan !== move.san ? `<div class="coach-best">Лучший ход: ${move.bestSan}${move.bestLineSan ? ` (${move.bestLineSan})` : ''}</div>` : ''}
        </div>
      `
      : `
        <div class="coach-card">
          <div class="coach-top">
            <div class="coach-move"><span>Начальная позиция</span></div>
            <span class="eval-pill">${evalText}</span>
          </div>
          <div class="eval-strip" aria-hidden="true"><div class="eval-strip-fill" style="width:50%"></div></div>
          <div class="coach-text">Выберите любой ход ниже или листайте стрелками клавиатуры.</div>
        </div>
      `;

    const catRows = r.categoryOrder
      .map((id) => {
        const c = r.categories[id];
        const w = r.counts.w[id] || 0;
        const b = r.counts.b[id] || 0;
        return `<div class="cat-row"><span class="cat-label">${c.svg}<span>${c.labelRu}</span></span><span class="cat-counts">${w} / ${b}</span></div>`;
      })
      .join('');

    let moveRows = '';
    for (let i = 0; i < r.moves.length; i += 2) {
      const wm = r.moves[i];
      const bm = r.moves[i + 1];
      const wc = r.categories[wm.category];
      const bc = bm ? r.categories[bm.category] : null;
      moveRows += `
        <div class="move-num">${wm.moveNumber}.</div>
        <button type="button" class="move-chip ${state.currentPly === wm.ply ? 'is-active' : ''}" data-ply="${wm.ply}">
          <span>${wm.san}</span>${wc.svg}
        </button>
        ${
          bm
            ? `<button type="button" class="move-chip ${state.currentPly === bm.ply ? 'is-active' : ''}" data-ply="${bm.ply}"><span>${bm.san}</span>${bc.svg}</button>`
            : '<div></div>'
        }
      `;
    }

    ui.results.hidden = false;
    ui.results.innerHTML = `
      <div class="acc-grid">
        <div class="acc-card">
          <span class="acc-side"><span class="swatch swatch-w"></span>Белые</span>
          <span class="acc-val">${r.accuracy.w.toFixed(1)}%</span>
        </div>
        <div class="acc-card">
          <span class="acc-side"><span class="swatch swatch-b"></span>Чёрные</span>
          <span class="acc-val">${r.accuracy.b.toFixed(1)}%</span>
        </div>
      </div>
      ${openingHtml}
      ${renderEvalChartSvg()}
      ${coachHtml}
      <div class="nav-bar">
        <button type="button" class="nav-btn" id="rf-first" title="В начало">|&lt;</button>
        <button type="button" class="nav-btn" id="rf-prev" title="Назад">&lt;</button>
        <button type="button" class="nav-btn" id="rf-next" title="Вперёд">&gt;</button>
        <button type="button" class="nav-btn" id="rf-last" title="В конец">&gt;|</button>
      </div>
      <div class="cats-grid">${catRows}</div>
      <div class="moves-grid">${moveRows}</div>
    `;

    shadow.getElementById('rf-first')?.addEventListener('click', () => syncBoardToPly(0));
    shadow.getElementById('rf-prev')?.addEventListener('click', () => syncBoardToPly(state.currentPly - 1));
    shadow.getElementById('rf-next')?.addEventListener('click', () => syncBoardToPly(state.currentPly + 1));
    shadow.getElementById('rf-last')?.addEventListener('click', () => syncBoardToPly(state.sans.length));

    shadow.getElementById('rf-eval-chart')?.addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      syncBoardToPly(Math.round(ratio * state.sans.length));
    });

    ui.results.querySelectorAll('.move-chip[data-ply]').forEach((btn) => {
      btn.addEventListener('click', () => syncBoardToPly(Number(btn.dataset.ply)));
    });
    ui.results.querySelector('.move-chip.is-active')?.scrollIntoView({ block: 'nearest' });
  }

  async function startAnalysis(fromPgnText = null) {
    const gate = Dom.isGameFinishedOnPage(location.href, document);
    if (!gate.allowed && gate.reason === 'live') {
      setNotice('Партия ещё идёт — анализ отключён до завершения игры.', 'warn');
      return;
    }

    let parsed = null;
    if (fromPgnText) {
      try {
        parsed = Dom.parsePgnOrMoves(fromPgnText, ChessCtor);
        state.sourceIsDom = false;
      } catch (err) {
        setNotice(err.message, 'err');
        return;
      }
    } else {
      parsed = Dom.extractGameFromDom(document, ChessCtor);
      state.sourceIsDom = true;
      if (!parsed) {
        setNotice('Не удалось прочитать ходы со страницы. Нажмите «PGN» и вставьте нотацию партии.', 'warn');
        return;
      }
    }

    state.sans = parsed.sans;
    state.fens = parsed.fens;
    state.currentPly = fromPgnText ? parsed.sans.length : (parsed.activePly ?? parsed.sans.length);
    state.opening = Book.detectOpeningBook(state.sans);
    state.review = null;
    state.analyzing = true;
    state.jobId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    ui.analyze.hidden = true;
    ui.stop.hidden = false;
    ui.progress.hidden = false;
    ui.progressText.textContent = `0 / ${state.fens.length}`;
    ui.progressFill.style.width = '0%';
    setNotice('');
    renderResults();

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'START_ANALYSIS',
        jobId: state.jobId,
        fens: state.fens,
        depth: state.depth,
      });
      if (!res?.ok) {
        throw new Error(res?.error || 'Не удалось запустить Stockfish 19.');
      }
    } catch (err) {
      state.analyzing = false;
      ui.analyze.hidden = false;
      ui.stop.hidden = true;
      ui.progress.hidden = true;
      setNotice(err.message, 'err');
    }
  }

  async function stopAnalysis() {
    if (!state.analyzing) return;
    await chrome.runtime.sendMessage({ type: 'CANCEL_ANALYSIS', jobId: state.jobId }).catch(() => {});
    state.analyzing = false;
    state.jobId = null;
    ui.analyze.hidden = false;
    ui.stop.hidden = true;
    ui.progress.hidden = true;
    updatePageAvailability();
  }

  function bindEvents() {
    ui.launcher.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const rect = ui.launcher.getBoundingClientRect();
      launcherDrag = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
        left: rect.left, top: rect.top, moved: false };
      ui.launcher.setPointerCapture(event.pointerId);
    });
    ui.launcher.addEventListener('pointermove', event => {
      if (!launcherDrag || event.pointerId !== launcherDrag.id) return;
      const dx = event.clientX - launcherDrag.startX;
      const dy = event.clientY - launcherDrag.startY;
      if (Math.hypot(dx, dy) > 5) launcherDrag.moved = true;
      if (launcherDrag.moved) placeLauncher({ x: launcherDrag.left + dx, y: launcherDrag.top + dy });
    });
    ui.launcher.addEventListener('pointerup', event => {
      if (!launcherDrag || event.pointerId !== launcherDrag.id) return;
      if (launcherDrag.moved) {
        suppressLauncherClick = true;
        const rect = ui.launcher.getBoundingClientRect();
        chrome.storage.local.set({ [LAUNCHER_KEY]: { x: rect.left, y: rect.top } }).catch(() => {});
      }
      launcherDrag = null;
    });
    ui.launcher.addEventListener('pointercancel', () => { launcherDrag = null; });
    ui.launcher.addEventListener('click', () => {
      if (suppressLauncherClick) { suppressLauncherClick = false; return; }
      state.open = true;
      ui.panel.hidden = false;
      ui.launcher.hidden = true;
      updatePageAvailability();
      renderBoardArrows();
    });

    ui.close.addEventListener('click', () => {
      state.open = false;
      ui.panel.hidden = true;
      ui.launcher.hidden = false;
      renderBoardArrows();
    });

    ui.depth.addEventListener('change', () => {
      state.depth = Number(ui.depth.value) || 14;
    });

    ui.analyze.addEventListener('click', () => startAnalysis(null));
    ui.stop.addEventListener('click', stopAnalysis);

    ui.pgnToggle.addEventListener('click', () => {
      state.pgnDrawerOpen = !state.pgnDrawerOpen;
      ui.pgnBox.hidden = !state.pgnDrawerOpen;
    });
    ui.savedToggle.addEventListener('click', () => {
      ui.savedList.hidden = !ui.savedList.hidden;
    });

    ui.pgnRun.addEventListener('click', () => {
      state.pgnDrawerOpen = false;
      ui.pgnBox.hidden = true;
      startAnalysis(ui.pgnInput.value);
    });

    document.addEventListener('click', (e) => {
      if (!state.open || !state.review || !state.sourceIsDom) return;
      const plyNode = e.target?.closest?.('vertical-move-list [data-ply], wc-simple-move-list [data-ply], .move-list [data-ply]');
      if (!plyNode) return;
      const ply = Number(plyNode.getAttribute('data-ply'));
      if (Number.isInteger(ply) && ply >= 0 && ply <= state.sans.length) {
        state.currentPly = ply;
        renderResults();
        renderBoardArrows();
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (!state.open || !state.review) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      if (e.key === 'ArrowLeft') syncBoardToPly(state.currentPly - 1);
      else if (e.key === 'ArrowRight') syncBoardToPly(state.currentPly + 1);
      else if (e.key === 'Home') syncBoardToPly(0);
      else if (e.key === 'End') syncBoardToPly(state.sans.length);
    });

    window.addEventListener('scroll', syncArrowOverlayPosition, true);
    window.addEventListener('resize', () => {
      syncArrowOverlayPosition();
      if (ui.launcher.style.left) {
        const rect = ui.launcher.getBoundingClientRect();
        placeLauncher({ x: rect.left, y: rect.top });
      }
    });

    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.type === 'OPEN_REVIEW_PANEL') {
        state.open = true;
        ui.panel.hidden = false;
        ui.launcher.hidden = true;
        updatePageAvailability();
        renderBoardArrows();
        return;
      }
      if (msg.jobId !== state.jobId) return;
      if (msg.type === 'ANALYSIS_PROGRESS') {
        const pct = msg.total ? Math.round((msg.done / msg.total) * 100) : 0;
        ui.progressText.textContent = `${msg.done} / ${msg.total}`;
        ui.progressFill.style.width = `${pct}%`;
      } else if (msg.type === 'ANALYSIS_COMPLETE') {
        state.analyzing = false;
        state.evals = msg.evals || [];
        state.review = Classifier.analyzeGame({
          Chess: ChessCtor,
          sans: state.sans,
          evals: state.evals,
          bookPlies: state.opening?.bookPlies || 0,
        });
        ui.analyze.hidden = false;
        ui.stop.hidden = true;
        ui.progress.hidden = true;
        setNotice('');
        renderResults();
        renderBoardArrows();
        saveCompletedGame();
      } else if (msg.type === 'ANALYSIS_ERROR') {
        state.analyzing = false;
        ui.analyze.hidden = false;
        ui.stop.hidden = true;
        ui.progress.hidden = true;
        setNotice(msg.error || 'Ошибка анализа Stockfish 19.', 'err');
      }
    });

    setInterval(() => {
      if (location.href !== state.lastUrl) {
        state.lastUrl = location.href;
        stopAnalysis();
        state.review = null;
        renderResults();
        renderBoardArrows();
      }
      if (state.open) {
        if (!updatePageAvailability() && (state.review || state.analyzing)) {
          stopAnalysis();
          state.review = null;
          renderResults();
          renderBoardArrows();
        }
      }
    }, 800);
  }

  createHost();
})();
