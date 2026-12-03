(function (root) {
  'use strict';

  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

  const PIECE_NAMES_ACC_RU = {
    p: 'пешку',
    n: 'коня',
    b: 'слона',
    r: 'ладью',
    q: 'ферзя',
    k: 'короля',
  };

  const PIECE_NAMES_NOM_RU = {
    p: 'пешка',
    n: 'конь',
    b: 'слон',
    r: 'ладья',
    q: 'ферзь',
    k: 'король',
  };

  const CENTER_SQUARES = new Set(['d4', 'd5', 'e4', 'e5']);

  const BADGE_SVGS = {
    brilliant: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#26c2a3"/><path fill="#fff" d="M12.57 14.1a.4.4 0 0 1-.4.4h-2a.4.4 0 0 1-.4-.4v-1.9a.35.35 0 0 1 .36-.34h2a.35.35 0 0 1 .36.34zm-.12-3.93a.35.35 0 0 1-.35.34h-1.8a.31.31 0 0 1-.34-.31L9.86 3.4a.35.35 0 0 1 .36-.34h2a.35.35 0 0 1 .34.34zM8.07 14.1a.4.4 0 0 1-.4.4h-2a.4.4 0 0 1-.4-.4v-1.9a.35.35 0 0 1 .36-.34h2a.35.35 0 0 1 .36.34zM8 10.17a.35.35 0 0 1-.35.34H5.85a.31.31 0 0 1-.34-.31L5.36 3.4a.35.35 0 0 1 .36-.34h2a.35.35 0 0 1 .34.34z"/></svg>',
    great: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#5c8bb0"/><rect x="7.6" y="3.1" width="2.8" height="7.4" rx="0.5" fill="#fff"/><rect x="7.6" y="11.8" width="2.8" height="2.6" rx="0.5" fill="#fff"/></svg>',
    best: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#81b64c"/><path fill="#fff" d="M9 3.5l1.55 3.15L14 7.15l-2.5 2.44.59 3.45L9 11.41l-3.09 1.63.59-3.45L4 7.15l3.45-.5Z"/></svg>',
    excellent: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#81b64c"/><path fill="#fff" d="M7.6 12.6L4.2 9.2l1.4-1.4 2 2 4.8-4.8 1.4 1.4Z"/></svg>',
    good: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#95b776"/><path fill="#fff" d="M7.6 12.6L4.2 9.2l1.4-1.4 2 2 4.8-4.8 1.4 1.4Z"/></svg>',
    book: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#a88865"/><path fill="#fff" d="M4.5 4.8C6.1 4.3 7.7 4.5 8.7 5.2v7.7c-1-.7-2.6-.9-4.2-.4zm9 0c-1.6-.5-3.2-.3-4.2.4v7.7c1-.7 2.6-.9 4.2-.4z"/></svg>',
    inaccuracy: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#f7c631"/><path fill="#fff" d="M8.7 5.7c0-1.4 1-2.4 2.6-2.4s2.5.9 2.5 2.2c0 .9-.4 1.5-1.3 2.1-.6.4-.8.7-.8 1.3v.4H9.6v-.6c0-.9.4-1.5 1.2-2 .6-.4.8-.7.8-1.1s-.3-.7-.8-.7-.9.4-.9.9zm.9 6.2h2.2v2.3H9.6z"/><rect x="4.5" y="3.4" width="2.2" height="6.3" rx="0.4" fill="#fff"/><rect x="4.5" y="11.9" width="2.2" height="2.3" rx="0.4" fill="#fff"/></svg>',
    mistake: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#ffa459"/><path fill="#fff" d="M5.7 6.1C5.7 4.2 7 3 9.1 3c2 0 3.3 1.1 3.3 2.8 0 1.1-.5 1.9-1.6 2.6-.7.5-1 .8-1 1.6v.4H7.5v-.6c0-1.1.4-1.8 1.4-2.4.7-.5 1-.8 1-1.3s-.4-.9-1-.9-1.1.4-1.1 1.1zm1.8 5.7h2.4v2.5H7.5z"/></svg>',
    miss: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#ff7769"/><path fill="#fff" d="M13.2 5.7l-1.4-1.4L9 7.1 6.2 4.3 4.8 5.7 7.6 8.5 4.8 11.3l1.4 1.4L9 9.9l2.8 2.8 1.4-1.4-2.8-2.8z"/></svg>',
    blunder: '<svg viewBox="0 0 18 18.5" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="#fa412d"/><path fill="#fff" d="M3.5 6.1C3.5 4.5 4.6 3.4 6.2 3.4c1.5 0 2.5.9 2.5 2.2 0 .9-.4 1.5-1.2 2.1-.5.4-.7.6-.7 1.2v.3H5.1v-.4c0-.9.3-1.4 1-1.9.5-.4.7-.6.7-1s-.3-.7-.8-.7-.8.4-.8.9zm1.6 5.8h1.8v2.2H5.1zm4.3-5.8c0-1.6 1.1-2.7 2.7-2.7 1.5 0 2.5.9 2.5 2.2 0 .9-.4 1.5-1.2 2.1-.5.4-.7.6-.7 1.2v.3H11v-.4c0-.9.3-1.4 1-1.9.5-.4.7-.6.7-1s-.3-.7-.8-.7-.8.4-.8.9zm1.6 5.8h1.8v2.2H11z"/></svg>',
  };

  const CATEGORIES = {
    brilliant:  { id: 'brilliant',  symbol: '!!', color: '#26c2a3', labelRu: 'Блестящий',     svg: BADGE_SVGS.brilliant },
    great:      { id: 'great',      symbol: '!',  color: '#5c8bb0', labelRu: 'Замечательный', svg: BADGE_SVGS.great },
    best:       { id: 'best',       symbol: '*',  color: '#81b64c', labelRu: 'Лучший',        svg: BADGE_SVGS.best },
    excellent:  { id: 'excellent',  symbol: 'v',  color: '#81b64c', labelRu: 'Отличный',      svg: BADGE_SVGS.excellent },
    good:       { id: 'good',       symbol: 'o',  color: '#95b776', labelRu: 'Хороший',       svg: BADGE_SVGS.good },
    book:       { id: 'book',       symbol: 'B',  color: '#a88865', labelRu: 'Теория',        svg: BADGE_SVGS.book },
    inaccuracy: { id: 'inaccuracy', symbol: '?!', color: '#f7c631', labelRu: 'Неточность',    svg: BADGE_SVGS.inaccuracy },
    mistake:    { id: 'mistake',    symbol: '?',  color: '#ffa459', labelRu: 'Ошибка',        svg: BADGE_SVGS.mistake },
    miss:       { id: 'miss',       symbol: 'x',  color: '#ff7769', labelRu: 'Упущение',      svg: BADGE_SVGS.miss },
    blunder:    { id: 'blunder',    symbol: '??', color: '#fa412d', labelRu: 'Зевок',         svg: BADGE_SVGS.blunder },
  };

  const CATEGORY_ORDER = [
    'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder',
  ];

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function evalToWinPercent(ev, color) {
    if (!ev) return 50;
    const sign = color === 'w' ? 1 : -1;

    if (ev.mate !== null && ev.mate !== undefined) {
      if (ev.mate === 0) return 0;
      return ev.mate * sign > 0 ? 100 : 0;
    }

    const cp = clamp((ev.cp ?? 0) * sign, -2000, 2000);
    const win = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
    return clamp(win, 0, 100);
  }

  function moveAccuracyFromLoss(winLoss) {
    if (winLoss <= 0) return 100;
    return clamp(103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669, 0, 100);
  }

  function formatEvalText(ev) {
    if (!ev) return '0.0';
    if (ev.mate !== null && ev.mate !== undefined) {
      return (ev.mate > 0 ? '+' : '-') + 'M' + Math.abs(ev.mate);
    }
    const pawns = (ev.cp ?? 0) / 100;
    return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
  }

  function uciToSan(ChessCtor, fen, uci) {
    if (!uci || !ChessCtor) return uci || '';
    try {
      const c = new ChessCtor(fen);
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      return m ? m.san : uci;
    } catch {
      return uci;
    }
  }

  function uciLineToSan(ChessCtor, fen, pvUcis, maxPlies = 4) {
    if (!ChessCtor || !Array.isArray(pvUcis) || !pvUcis.length) return '';
    try {
      const c = new ChessCtor(fen);
      const parts = [];
      for (let i = 0; i < Math.min(pvUcis.length, maxPlies); i++) {
        const uci = pvUcis[i];
        const moveNo = c.moveNumber();
        const turn = c.turn();
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
        if (!m) break;
        if (turn === 'w') {
          parts.push(`${moveNo}. ${m.san}`);
        } else if (i === 0) {
          parts.push(`${moveNo}... ${m.san}`);
        } else {
          parts.push(m.san);
        }
      }
      return parts.join(' ');
    } catch {
      return '';
    }
  }

  function isPieceSacrifice(ChessCtor, fenBefore, moveObj, fenAfter) {
    if (!ChessCtor || !moveObj) return false;
    try {
      const color = moveObj.color;
      const movedVal = PIECE_VALUES[moveObj.piece] || 0;
      const capturedVal = moveObj.captured ? (PIECE_VALUES[moveObj.captured] || 0) : 0;
      if (movedVal < 3) return false;

      const after = new ChessCtor(fenAfter);
      if (after.isCheckmate()) return false;

      const oppMoves = after.moves({ verbose: true });
      for (const om of oppMoves) {
        if (!om.captured) continue;
        const targetVal = PIECE_VALUES[om.captured] || 0;
        if (targetVal < 3) continue;
        if (targetVal > capturedVal + 1) {
          const attackerVal = PIECE_VALUES[om.piece] || 0;
          if (attackerVal < targetVal) return true;
          const testAfter = new ChessCtor(fenAfter);
          testAfter.move(om);
          if (!testAfter.isAttacked(om.to, color)) return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }

  function detectOppRefutation(ChessCtor, fenAfter, evAfter) {
    if (!ChessCtor || !evAfter?.bestMove) return null;
    try {
      const c = new ChessCtor(fenAfter);
      const uci = evAfter.bestMove;
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!m) return null;
      return {
        san: m.san,
        captured: m.captured || null,
        isCheck: m.san.includes('+') || m.san.includes('#'),
      };
    } catch {
      return null;
    }
  }

  function describeBestMovePurpose(ChessCtor, fenBefore, bestUci) {
    if (!ChessCtor || !bestUci) return '';
    try {
      const c = new ChessCtor(fenBefore);
      const m = c.move({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] || undefined });
      if (!m) return '';
      if (c.isCheckmate()) return 'чтобы сразу поставить мат';
      if (m.san.includes('+')) return 'чтобы перехватить инициативу шахом';
      if (m.captured) {
        return `чтобы забрать ${PIECE_NAMES_ACC_RU[m.captured] || 'материал'}`;
      }
      if (m.flags.includes('k') || m.flags.includes('q')) {
        return 'чтобы увести короля в безопасность';
      }
      if (CENTER_SQUARES.has(m.to)) {
        return 'чтобы укрепить центр';
      }
      return '';
    } catch {
      return '';
    }
  }

  function buildCoachComment({
    ChessCtor,
    ply,
    category,
    moveObj,
    fenBefore,
    fenAfter,
    evBefore,
    evAfter,
    bestUci,
    bestSan,
    secondSan,
    bestLineSan,
    isCheckmate,
    walkedIntoMate,
    gaveUpMate,
  }) {
    const san = moveObj.san;
    const evalStr = formatEvalText(evAfter);
    const refutation = detectOppRefutation(ChessCtor, fenAfter, evAfter);
    const bestPurpose = describeBestMovePurpose(ChessCtor, fenBefore, bestUci);
    const alt = bestSan && bestSan !== san
      ? ` Сильнее было ${bestSan}${bestPurpose ? `, ${bestPurpose}` : ''}.`
      : '';
    const line = bestLineSan ? ` Линия: ${bestLineSan}.` : '';

    if (isCheckmate) {
      return `Мат ходом ${san}: партия завершена.`;
    }
    if (category === 'brilliant') {
      const pieceAcc = PIECE_NAMES_ACC_RU[moveObj.piece] || 'фигуры';
      return `Жертва ${pieceAcc} (${san}) полностью оправдана и усиливает атаку.${line}`;
    }
    if (category === 'great') {
      const other = secondSan ? ` Ход ${secondSan} уже выпускал перевес.` : '';
      return `Единственный точный ход ${san} в сложной позиции.${other}`;
    }
    if (category === 'book') {
      return 'Теоретический дебютный ход.';
    }
    if (category === 'best') {
      return `Сильнейшее продолжение по оценке Stockfish (${evalStr}).`;
    }
    if (category === 'excellent') {
      return `Очень точный ход (${evalStr}).${alt}`;
    }
    if (category === 'good') {
      if (moveObj.flags.includes('k') || moveObj.flags.includes('q')) {
        return `Рокировка в безопасность (${evalStr}).`;
      }
      return `Надёжный ход (${evalStr}).${ply <= 12 && CENTER_SQUARES.has(moveObj.to) ? ' Борьба за центр.' : ''}`;
    }
    if (walkedIntoMate && evAfter.mate !== null && evAfter.mate !== undefined) {
      const via = refutation?.san ? ` после ${refutation.san}` : '';
      return `Король попадает под форсированный мат в ${Math.abs(evAfter.mate)}${via}.${alt}`;
    }
    if (gaveUpMate && evBefore.mate !== null && evBefore.mate !== undefined) {
      return `Упущен форсированный мат в ${Math.abs(evBefore.mate)}.${alt}`;
    }
    if (category === 'miss') {
      return `Упущенный выигрывающий шанс.${alt}${line}`;
    }
    if (refutation?.captured) {
      const lostAcc = PIECE_NAMES_ACC_RU[refutation.captured] || 'материал';
      const lostNom = PIECE_NAMES_NOM_RU[refutation.captured] || 'фигура';
      if (category === 'blunder') {
        return `Зевок: ${lostNom} теряется после ${refutation.san} (${lostAcc}).${alt}`;
      }
      return `После ${san} соперник выигрывает ${lostAcc} ходом ${refutation.san}.${alt}`;
    }
    if (category === 'inaccuracy') {
      return `Неточность: позиция немного проседает (${evalStr}).${alt}`;
    }
    if (category === 'mistake') {
      return `Серьёзная ошибка (${formatEvalText(evBefore)} -> ${evalStr}).${alt}${line}`;
    }
    return `Грубый зевок (${formatEvalText(evBefore)} -> ${evalStr}).${alt}${line}`;
  }

  function computePlayerAccuracy(moveAccuracies) {
    if (!moveAccuracies.length) return 100;
    const mean = moveAccuracies.reduce((a, b) => a + b, 0) / moveAccuracies.length;
    const harmDenom = moveAccuracies.reduce((a, b) => a + 1 / Math.max(10, b), 0);
    const harmonic = moveAccuracies.length / harmDenom;
    return Math.round(clamp(mean * 0.55 + harmonic * 0.45, 0, 100) * 10) / 10;
  }

  function analyzeGame({ Chess, sans, evals, bookPlies = 0 }) {
    const chess = new Chess();
    const moves = [];
    const counts = {
      w: Object.fromEntries(CATEGORY_ORDER.map((c) => [c, 0])),
      b: Object.fromEntries(CATEGORY_ORDER.map((c) => [c, 0])),
    };
    const accs = { w: [], b: [] };

    for (let i = 0; i < sans.length; i++) {
      const fenBefore = chess.fen();
      const moveObj = chess.move(sans[i]);
      if (!moveObj) break;
      const fenAfter = chess.fen();
      const color = moveObj.color;
      const uci = moveObj.from + moveObj.to + (moveObj.promotion || '');
      const isMateMove = chess.isCheckmate();

      const evBefore = evals[i] || { cp: 0, mate: null };
      const evAfterRaw = evals[i + 1] || { cp: 0, mate: null };
      const evAfter = isMateMove
        ? { cp: null, mate: color === 'w' ? 1 : -1, isCheckmate: true }
        : evAfterRaw;

      const winBefore = evalToWinPercent(evBefore, color);
      const winAfter = isMateMove ? 100 : evalToWinPercent(evAfter, color);
      const winLoss = Math.max(0, winBefore - winAfter);
      const acc = moveAccuracyFromLoss(winLoss);
      accs[color].push(acc);

      const bestUci = evBefore.bestMove || null;
      const bestSan = bestUci ? uciToSan(Chess, fenBefore, bestUci) : null;
      const secondSan = evBefore.secondMove ? uciToSan(Chess, fenBefore, evBefore.secondMove) : null;
      const bestLineSan = uciLineToSan(Chess, fenBefore, evBefore.pv, 4);
      const isBestMove = Boolean(bestUci && bestUci === uci);

      let secondGap = 0;
      if (evBefore.secondCp !== undefined || evBefore.secondMate !== undefined) {
        const winSecond = evalToWinPercent(
          { cp: evBefore.secondCp ?? 0, mate: evBefore.secondMate ?? null },
          color
        );
        secondGap = Math.max(0, winBefore - winSecond);
      }

      const gaveUpMate =
        evBefore.mate !== null &&
        evBefore.mate !== undefined &&
        (color === 'w' ? evBefore.mate > 0 : evBefore.mate < 0) &&
        !isMateMove &&
        (evAfter.mate === null || evAfter.mate === undefined || (color === 'w' ? evAfter.mate <= 0 : evAfter.mate >= 0));

      const walkedIntoMate =
        evAfter.mate !== null &&
        evAfter.mate !== undefined &&
        (color === 'w' ? evAfter.mate < 0 : evAfter.mate > 0) &&
        (evBefore.mate === null || evBefore.mate === undefined || (color === 'w' ? evBefore.mate >= 0 : evBefore.mate <= 0));

      let category = 'good';
      if (i < bookPlies && winLoss <= 3.5) {
        category = 'book';
      } else if (walkedIntoMate && winLoss > 12) {
        category = 'blunder';
      } else if (
        (isBestMove || winLoss <= 1.5) &&
        winBefore < 90 &&
        winAfter >= 42 &&
        isPieceSacrifice(Chess, fenBefore, moveObj, fenAfter)
      ) {
        category = 'brilliant';
      } else if ((isBestMove || winLoss <= 1.2) && secondGap >= 11 && winBefore < 93) {
        category = 'great';
      } else if (isBestMove || winLoss <= 0.5) {
        category = 'best';
      } else if (winLoss <= 2.5) {
        category = 'excellent';
      } else if (winLoss <= 5.5) {
        category = 'good';
      } else if ((winBefore >= 72 || gaveUpMate) && winAfter <= 58 && winAfter >= 28) {
        category = 'miss';
      } else if (winLoss <= 10.5) {
        category = 'inaccuracy';
      } else if (winLoss <= 20.5) {
        category = 'mistake';
      } else {
        category = 'blunder';
      }

      counts[color][category] = (counts[color][category] || 0) + 1;

      const comment = buildCoachComment({
        ChessCtor: Chess,
        ply: i + 1,
        category,
        moveObj,
        fenBefore,
        fenAfter,
        evBefore,
        evAfter,
        bestUci,
        bestSan,
        secondSan,
        bestLineSan,
        isCheckmate: isMateMove,
        walkedIntoMate,
        gaveUpMate,
      });

      moves.push({
        ply: i + 1,
        moveNumber: Math.floor(i / 2) + 1,
        color,
        san: moveObj.san,
        uci,
        from: moveObj.from,
        to: moveObj.to,
        fenBefore,
        fenAfter,
        evalBefore: evBefore,
        evalAfter: evAfter,
        winWhiteBefore: evalToWinPercent(evBefore, 'w'),
        winWhiteAfter: isMateMove ? (color === 'w' ? 100 : 0) : evalToWinPercent(evAfter, 'w'),
        winLoss,
        accuracy: acc,
        category,
        bestUci,
        bestSan,
        bestLineSan,
        comment,
      });
    }

    return {
      moves,
      counts,
      accuracy: {
        w: computePlayerAccuracy(accs.w),
        b: computePlayerAccuracy(accs.b),
      },
      categories: CATEGORIES,
      categoryOrder: CATEGORY_ORDER,
    };
  }

  const api = {
    CATEGORIES,
    CATEGORY_ORDER,
    evalToWinPercent,
    moveAccuracyFromLoss,
    formatEvalText,
    analyzeGame,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ChessReviewClassifier = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
