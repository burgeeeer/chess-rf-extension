import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../vendor/chess.js');
const Chess = globalThis.Chess;
const Book = require('../analysis/book.js');
const Classifier = require('../analysis/classifier.js');
const Dom = require('../analysis/dom.js');

test('detectOpeningBook matches Spanish and Sicilian theory plies locally', () => {
  const ruy = Book.detectOpeningBook(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7']);
  assert.equal(ruy.eco, 'C78');
  assert.ok(ruy.bookPlies >= 9);

  const sic = Book.detectOpeningBook(['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Bg5']);
  assert.equal(sic.eco, 'B90');
  assert.equal(sic.bookPlies, 10);

  const wayward = Book.detectOpeningBook(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6']);
  assert.equal(wayward.name, 'Атака Парэма');
  assert.equal(wayward.bookPlies, 3);
});

test('Classifier detects book, best, blunder, mate, and player accuracy cleanly', () => {
  const sans = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'a6', 'Bxf7+'];
  const evals = [
    { cp: 20, mate: null, bestMove: 'e2e4', pv: ['e2e4'] },
    { cp: 20, mate: null, bestMove: 'e7e5', pv: ['e7e5'] },
    { cp: 25, mate: null, bestMove: 'g1f3', pv: ['g1f3'] },
    { cp: 25, mate: null, bestMove: 'b8c6', pv: ['b8c6'] },
    { cp: 20, mate: null, bestMove: 'f1c4', pv: ['f1c4'] },
    { cp: 15, mate: null, bestMove: 'g8f6', pv: ['g8f6'] },
    { cp: 90, mate: null, bestMove: 'd2d4', pv: ['d2d4'], secondMove: 'b1c3', secondCp: 60 },
    { cp: -320, mate: null, bestMove: 'e8f7', pv: ['e8f7'] },
  ];

  const review = Classifier.analyzeGame({ Chess, sans, evals, bookPlies: 5 });
  assert.equal(review.moves.length, 7);
  assert.equal(review.moves[0].category, 'book');
  assert.equal(review.moves[6].category, 'blunder');
  assert.ok(review.accuracy.w < review.accuracy.b);
  assert.ok(review.moves[6].comment.length > 10);
});

test('Dom extracts figurine moves cleanly and enforces fair-play gate on live play pages', () => {
  const makeNode = (ply, fig, text) => ({
    getAttribute: (k) => (k === 'data-ply' ? String(ply) : null),
    querySelector: (sel) => (sel === '[data-figurine]' && fig ? { getAttribute: () => fig } : null),
    textContent: text,
  });

  const nodes = [
    makeNode(1, null, 'e4'),
    makeNode(2, null, 'e5'),
    makeNode(3, 'N', 'f3'),
    makeNode(4, 'N', 'c6'),
  ];

  const fakeDoc = {
    querySelectorAll: () => nodes,
    querySelector: (sel) => {
      if (sel === 'wc-chess-board, chess-board') return { classList: { contains: () => false } };
      return null;
    },
  };

  const game = Dom.extractGameFromDom(fakeDoc, Chess);
  assert.deepEqual(game.sans, ['e4', 'e5', 'Nf3', 'Nc6']);
  assert.equal(game.fens.length, 5);

  const liveGate = Dom.isGameFinishedOnPage('https://www.chess.com/play/online', {
    querySelector: () => null,
  });
  assert.equal(liveGate.allowed, false);
  assert.equal(liveGate.reason, 'live');

  const analysisGate = Dom.isGameFinishedOnPage('https://www.chess.com/analysis/game/live/12345', {
    querySelector: () => null,
  });
  assert.equal(analysisGate.allowed, true);
});

test('parsePgnOrMoves parses Chess.com PGN with clock comments', () => {
  const pgn = `
[Event "Live Chess"]
[White "Player1"]
[Black "Player2"]
[Result "1-0"]

1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:59]} 2. Qh5 {[%clk 0:02:58]} 2... Nc6 {[%clk 0:02:57]} 3. Bc4 {[%clk 0:02:56]} 3... Nf6 {[%clk 0:02:55]} 4. Qxf7# 1-0
`;
  const parsed = Dom.parsePgnOrMoves(pgn, Chess);
  assert.deepEqual(parsed.sans, ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']);
  assert.equal(parsed.fens.length, 8);
  assert.equal(parsed.white, 'Player1');
});

test('Dom extracts vertical-move-list with data-ply and fallback .node order', () => {
  const mkNode = (text, ply) => ({
    getAttribute: (k) => (k === 'data-ply' && ply != null ? String(ply) : null),
    querySelector: () => null,
    textContent: text,
  });

  const plyDoc = {
    querySelectorAll: (sel) =>
      sel.includes('vertical-move-list [data-ply]')
        ? [mkNode('e5', 2), mkNode('e4', 1), mkNode('Nf3', 3)]
        : [],
    querySelector: () => null,
  };
  const withPly = Dom.extractGameFromDom(plyDoc, Chess);
  assert.deepEqual(withPly.sans, ['e4', 'e5', 'Nf3']);

  const fallbackDoc = {
    querySelectorAll: (sel) => {
      if (sel.includes('[data-ply]')) return [];
      if (sel.includes('vertical-move-list .node')) {
        return [mkNode('1. d4'), mkNode('d5'), mkNode('2. c4'), mkNode('e6')];
      }
      return [];
    },
    querySelector: () => null,
  };
  const withoutPly = Dom.extractGameFromDom(fallbackDoc, Chess);
  assert.deepEqual(withoutPly.sans, ['d4', 'd5', 'c4', 'e6']);
  assert.equal(withoutPly.fens.length, 5);
});
