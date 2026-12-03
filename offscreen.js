'use strict';

let worker = null;
let readyPromise = null;
let activeJob = null;

function ensureEngine() {
  if (readyPromise) return readyPromise;
  readyPromise = new Promise((resolve, reject) => {
    try {
      worker = new Worker(chrome.runtime.getURL('vendor/stockfish-19-single.js'));
      let uciOk = false;

      const onInit = (e) => {
        const line = String(e.data || '');
        if (line === 'uciok' && !uciOk) {
          uciOk = true;
          worker.postMessage('setoption name MultiPV value 3');
          worker.postMessage('setoption name Hash value 64');
          worker.postMessage('isready');
        } else if (line === 'readyok') {
          worker.removeEventListener('message', onInit);
          resolve(worker);
        }
      };

      worker.addEventListener('message', onInit);
      worker.addEventListener('error', (err) => {
        readyPromise = null;
        reject(err instanceof Error ? err : new Error(err?.message || 'Stockfish worker failed'));
      });
      worker.postMessage('uci');
    } catch (err) {
      readyPromise = null;
      reject(err);
    }
  });
  return readyPromise;
}

function parseInfoLine(line) {
  const depthMatch = line.match(/\bdepth (\d+)/);
  const pvIdxMatch = line.match(/\bmultipv (\d+)/);
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);
  const pvMatch = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/);
  if (!depthMatch || (!cpMatch && !mateMatch)) return null;
  const pvMoves = pvMatch ? pvMatch[1].trim().split(/\s+/).slice(0, 6) : [];
  return {
    depth: Number(depthMatch[1]),
    multipv: pvIdxMatch ? Number(pvIdxMatch[1]) : 1,
    cp: cpMatch ? Number(cpMatch[1]) : null,
    mate: mateMatch ? Number(mateMatch[1]) : null,
    move: pvMoves[0] || null,
    pv: pvMoves,
  };
}

function evaluateFen(engine, fen, depth) {
  return new Promise((resolve) => {
    const turn = fen.split(' ')[1] || 'w';
    const sign = turn === 'w' ? 1 : -1;
    const lines = {
      1: { depth: -1, cp: 0, mate: null, move: null, pv: [] },
      2: { depth: -1, cp: undefined, mate: undefined, move: null, pv: [] },
      3: { depth: -1, cp: undefined, mate: undefined, move: null, pv: [] },
    };
    let settled = false;

    const finish = (bestMoveFromLine) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      engine.removeEventListener('message', onMsg);
      const pv1 = lines[1];
      const pv2 = lines[2];
      const pv3 = lines[3];
      const bestMove = bestMoveFromLine && bestMoveFromLine !== '(none)' ? bestMoveFromLine : pv1.move;
      resolve({
        depth: pv1.depth,
        cp: pv1.cp,
        mate: pv1.mate,
        bestMove,
        pv: pv1.pv,
        secondMove: pv2.move,
        secondCp: pv2.cp,
        secondMate: pv2.mate,
        thirdMove: pv3.move,
        thirdCp: pv3.cp,
        thirdMate: pv3.mate,
      });
    };

    const onMsg = (e) => {
      const line = String(e.data || '');
      if (line.startsWith('info ') && !line.includes('lowerbound') && !line.includes('upperbound')) {
        const parsed = parseInfoLine(line);
        if (!parsed || !lines[parsed.multipv]) return;
        const target = lines[parsed.multipv];
        if (parsed.depth >= target.depth) {
          target.depth = parsed.depth;
          target.cp = parsed.cp !== null ? parsed.cp * sign : null;
          target.mate = parsed.mate !== null ? parsed.mate * sign : null;
          target.move = parsed.move;
          target.pv = parsed.pv;
        }
      } else if (line.startsWith('bestmove ')) {
        finish(line.split(/\s+/)[1]);
      }
    };

    const timer = setTimeout(() => {
      try { engine.postMessage('stop'); } catch {}
      setTimeout(() => finish(lines[1].move), 250);
    }, 20000);

    engine.addEventListener('message', onMsg);
    engine.postMessage(`position fen ${fen}`);
    engine.postMessage(`go depth ${depth}`);
  });
}

async function runBatchAnalysis({ jobId, fens, depth, tabId }) {
  if (activeJob) {
    activeJob.cancelled = true;
    if (worker) worker.postMessage('stop');
  }
  const job = { jobId, cancelled: false };
  activeJob = job;

  const engine = await ensureEngine();
  engine.postMessage('ucinewgame');

  const results = new Array(fens.length);
  for (let i = 0; i < fens.length; i++) {
    if (job.cancelled) return;
    results[i] = await evaluateFen(engine, fens[i], depth);
    chrome.runtime.sendMessage({
      type: 'ANALYSIS_PROGRESS',
      jobId,
      tabId,
      done: i + 1,
      total: fens.length,
    }).catch(() => {});
  }

  if (!job.cancelled) {
    chrome.runtime.sendMessage({
      type: 'ANALYSIS_COMPLETE',
      jobId,
      tabId,
      evals: results,
    }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return false;

  if (msg.type === 'START_ANALYSIS') {
    runBatchAnalysis(msg).catch((err) => {
      chrome.runtime.sendMessage({
        type: 'ANALYSIS_ERROR',
        jobId: msg.jobId,
        tabId: msg.tabId,
        error: String(err?.message || err),
      }).catch(() => {});
    });
    return false;
  }

  if (msg.type === 'CANCEL_ANALYSIS') {
    if (activeJob && (!msg.jobId || activeJob.jobId === msg.jobId)) {
      activeJob.cancelled = true;
      if (worker) worker.postMessage('stop');
    }
    return false;
  }

  if (msg.type === 'EVAL_FEN') {
    (async () => {
      try {
        const engine = await ensureEngine();
        const evalData = await evaluateFen(engine, msg.fen, msg.depth || 14);
        sendResponse({ ok: true, evalData });
      } catch (err) {
        sendResponse({ ok: false, error: String(err?.message || err) });
      }
    })();
    return true;
  }

  return false;
});
