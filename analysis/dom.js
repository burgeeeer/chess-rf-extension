(function (root) {
  'use strict';

  const FIGURINE_MAP = {
    K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N',
    '♔': 'K', '♕': 'Q', '♖': 'R', '♗': 'B', '♘': 'N',
    '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N',
  };

  function isGameFinishedOnPage(url, doc) {
    let pathname = '';
    try {
      pathname = new URL(url).pathname.toLowerCase();
    } catch {
      pathname = '';
    }

    if (pathname.startsWith('/analysis')) {
      return { allowed: true, reason: 'analysis' };
    }

    const resultSelectors = [
      '.game-over-header-component',
      '.game-result',
      '.result-row',
      '.game-over-modal-content',
      '[data-cy="game-over-modal"]',
      '.score-text-component',
    ];
    for (const sel of resultSelectors) {
      if (doc?.querySelector?.(sel)) {
        return { allowed: true, reason: 'finished' };
      }
    }

    const moveListText = doc?.querySelector?.('vertical-move-list, wc-simple-move-list, .move-list, .vertical-move-list')?.textContent || '';
    if (/(?:^|\s)(1-0|0-1|1\/2-1\/2|½-½)(?:\s|$)/.test(moveListText)) {
      return { allowed: true, reason: 'finished' };
    }

    if (pathname.startsWith('/play')) {
      return { allowed: false, reason: 'live' };
    }

    // On /game/live/<id> or /game/daily/<id>, require game-over signal or allow if no active clock ticks exist
    if (pathname.startsWith('/game/')) {
      const activeClock = doc?.querySelector?.('.clock-player-turn');
      if (activeClock) {
        return { allowed: false, reason: 'live' };
      }
      return { allowed: true, reason: 'archive' };
    }

    return { allowed: false, reason: 'no_game' };
  }

  function extractMoveFromNode(node) {
    if (!node) return '';
    let prefix = '';
    const figEl = node.querySelector?.('[data-figurine]');
    if (figEl) {
      const fig = figEl.getAttribute('data-figurine') || '';
      prefix = FIGURINE_MAP[fig] || fig.toUpperCase();
    }

    // Clone or read text carefully excluding timestamps/eval chips
    let text = '';
    if (node.childNodes && node.childNodes.length) {
      for (const child of node.childNodes) {
        if (child.nodeType === 3) {
          text += child.textContent;
        } else if (child.nodeType === 1) {
          const cls = String(child.className || '');
          if (cls.includes('timestamp') || cls.includes('clock') || cls.includes('eval')) {
            continue;
          }
          if (child === figEl && prefix) continue;
          text += child.textContent || '';
        }
      }
    } else {
      text = node.textContent || '';
    }

    const cleaned = text
      .replace(/^\s*\d+\.\s*(?:\.\.\.)?/, '')
      .replace(/[♔♕♖♗♘♚♛♜♝♞]/g, (ch) => FIGURINE_MAP[ch] || '')
      .replace(/\s+/g, '')
      .trim();

    if (!cleaned || /^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(cleaned)) {
      return '';
    }

    if (prefix && !/^[KQRBN]/.test(cleaned) && !cleaned.startsWith('O-')) {
      return prefix + cleaned;
    }
    return cleaned;
  }

  function extractGameFromDom(doc, ChessCtor) {
    if (!doc || !ChessCtor) return null;
    const rawPlyNodes = Array.from(
      doc.querySelectorAll(
        'vertical-move-list [data-ply], wc-simple-move-list [data-ply], .move-list [data-ply], .vertical-move-list [data-ply]'
      )
    );

    let orderedNodes = [];
    if (rawPlyNodes.length) {
      const byPly = new Map();
      for (const node of rawPlyNodes) {
        const ply = Number(node.getAttribute('data-ply'));
        if (!Number.isInteger(ply) || ply < 1) continue;
        if (!byPly.has(ply)) byPly.set(ply, node);
      }
      orderedNodes = Array.from(byPly.keys())
        .sort((a, b) => a - b)
        .map((ply) => byPly.get(ply));
    } else {
      orderedNodes = Array.from(
        doc.querySelectorAll('vertical-move-list .node, wc-simple-move-list .node')
      );
    }

    if (!orderedNodes.length) return null;

    const chess = new ChessCtor();
    const sans = [];
    const fens = [chess.fen()];

    for (const node of orderedNodes) {
      const san = extractMoveFromNode(node);
      if (!san) continue;
      try {
        const move = chess.move(san);
        if (!move) break;
        sans.push(move.san);
        fens.push(chess.fen());
      } catch {
        break;
      }
    }

    if (!sans.length) return null;

    const board = doc.querySelector('wc-chess-board, chess-board');
    const flipped = Boolean(board?.classList?.contains('flipped'));
    const activeNode = doc.querySelector(
      'vertical-move-list .selected[data-ply], wc-simple-move-list .selected[data-ply], wc-simple-move-list [data-ply].selected, .node.selected[data-ply]'
    );
    const activePly = activeNode ? Number(activeNode.getAttribute('data-ply')) : sans.length;

    return { sans, fens, flipped, activePly: Number.isFinite(activePly) ? activePly : sans.length };
  }

  function parsePgnOrMoves(rawText, ChessCtor) {
    const text = String(rawText || '').trim();
    if (!text || !ChessCtor) throw new Error('Вставьте PGN или список ходов.');

    const chess = new ChessCtor();
    let loaded = false;
    try {
      chess.loadPgn(text);
      if (chess.history().length > 0) loaded = true;
    } catch {
      loaded = false;
    }

    if (!loaded) {
      chess.reset();
      const stripped = text
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\$\d+/g, ' ')
        .replace(/\d+\.+/g, ' ')
        .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' ');

      const tokens = stripped.split(/\s+/).filter(Boolean);
      for (const token of tokens) {
        const move = chess.move(token);
        if (!move) break;
      }
    }

    const sans = chess.history();
    if (!sans.length) {
      throw new Error('Не удалось распознать ни одного хода из PGN.');
    }

    const replay = new ChessCtor();
    const fens = [replay.fen()];
    for (const san of sans) {
      replay.move(san);
      fens.push(replay.fen());
    }

    const white = text.match(/\[White\s+"([^"]+)"\]/)?.[1] || 'Белые';
    const black = text.match(/\[Black\s+"([^"]+)"\]/)?.[1] || 'Чёрные';

    return { sans, fens, white, black };
  }

  const api = {
    isGameFinishedOnPage,
    extractMoveFromNode,
    extractGameFromDom,
    parsePgnOrMoves,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ChessComDom = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
