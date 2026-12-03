(function (root) {
  'use strict';

  // Verified common ECO opening lines for offline book detection without remote API calls.
  const BOOK_LINES = [
    { eco: 'C20', name: 'Открытый дебют', moves: ['e4', 'e5'] },
    { eco: 'C20', name: 'Атака Парэма', moves: ['e4', 'e5', 'Qh5'] },
    { eco: 'C60', name: 'Испанская партия', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
    { eco: 'C65', name: 'Испанская партия: Берлинская защита', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'] },
    { eco: 'C78', name: 'Испанская партия: Вариант Морфи', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'] },
    { eco: 'C50', name: 'Итальянская партия', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
    { eco: 'C55', name: 'Защита двух коней', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
    { eco: 'C45', name: 'Шотландская партия', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4'] },
    { eco: 'C42', name: 'Русская партия', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4'] },
    { eco: 'C25', name: 'Венская партия', moves: ['e4', 'e5', 'Nc3', 'Nf6'] },
    { eco: 'C30', name: 'Королевский гамбит', moves: ['e4', 'e5', 'f4'] },
    { eco: 'C41', name: 'Защита Филидора', moves: ['e4', 'e5', 'Nf3', 'd6', 'd4'] },
    { eco: 'B20', name: 'Сицилианская защита', moves: ['e4', 'c5'] },
    { eco: 'B50', name: 'Сицилианская: открытая', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'] },
    { eco: 'B90', name: 'Сицилианская: Найдорф', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
    { eco: 'B70', name: 'Сицилианская: Дракон', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6'] },
    { eco: 'B33', name: 'Сицилианская: Свешников', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'] },
    { eco: 'B40', name: 'Сицилианская: Паульсен', moves: ['e4', 'c5', 'Nf3', 'e6', 'd4', 'cxd4', 'Nxd4', 'a6'] },
    { eco: 'B23', name: 'Сицилианская: закрытая', moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3'] },
    { eco: 'B22', name: 'Сицилианская: Алапин', moves: ['e4', 'c5', 'c3', 'd5'] },
    { eco: 'C00', name: 'Французская защита', moves: ['e4', 'e6', 'd4', 'd5'] },
    { eco: 'C02', name: 'Французская: закрытый вариант', moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3'] },
    { eco: 'C11', name: 'Французская: классика', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6'] },
    { eco: 'C03', name: 'Французская: Тарраш', moves: ['e4', 'e6', 'd4', 'd5', 'Nd2'] },
    { eco: 'B12', name: 'Защита Каро-Канн', moves: ['e4', 'c6', 'd4', 'd5'] },
    { eco: 'B12', name: 'Каро-Канн: закрытый вариант', moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5'] },
    { eco: 'B18', name: 'Каро-Канн: классический', moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'] },
    { eco: 'B01', name: 'Скандинавская защита', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3'] },
    { eco: 'B07', name: 'Защита Пирца-Уфимцева', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6'] },
    { eco: 'B02', name: 'Защита Алехина', moves: ['e4', 'Nf6', 'e5', 'Nd5', 'd4', 'd6'] },
    { eco: 'D06', name: 'Ферзевый гамбит', moves: ['d4', 'd5', 'c4'] },
    { eco: 'D30', name: 'Отказанный ферзевый гамбит', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6'] },
    { eco: 'D10', name: 'Славянская защита', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3'] },
    { eco: 'D20', name: 'Принятый ферзевый гамбит', moves: ['d4', 'd5', 'c4', 'dxc4', 'Nf3', 'Nf6'] },
    { eco: 'D02', name: 'Лондонская система', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3'] },
    { eco: 'E20', name: 'Защита Нимцовича', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
    { eco: 'E60', name: 'Староиндийская защита', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'] },
    { eco: 'D85', name: 'Защита Грюнфельда', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4'] },
    { eco: 'E00', name: 'Каталонское начало', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2'] },
    { eco: 'A57', name: 'Волжский гамбит', moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'] },
    { eco: 'A80', name: 'Голландская защита', moves: ['d4', 'f5', 'g3', 'Nf6', 'Bg2'] },
    { eco: 'A10', name: 'Английское начало', moves: ['c4', 'e5', 'Nc3', 'Nf6'] },
    { eco: 'A20', name: 'Английское: симметрия', moves: ['c4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7'] },
    { eco: 'A04', name: 'Дебют Рети', moves: ['Nf3', 'd5', 'c4', 'c6'] },
  ];

  function detectOpeningBook(sans) {
    if (!Array.isArray(sans) || sans.length === 0) {
      return { bookPlies: 0, eco: '', name: '' };
    }

    let bestMatch = null;
    let bestPlies = 0;

    for (const entry of BOOK_LINES) {
      if (sans.length < entry.moves.length) continue;
      let matched = 0;
      while (matched < entry.moves.length && sans[matched] === entry.moves[matched]) {
        matched++;
      }
      if (matched === entry.moves.length && matched >= bestPlies) {
        bestPlies = matched;
        bestMatch = entry;
      }
    }

    return bestMatch
      ? { bookPlies: bestPlies, eco: bestMatch.eco, name: bestMatch.name }
      : { bookPlies: 0, eco: '', name: '' };
  }

  const api = { BOOK_LINES, detectOpeningBook };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.ChessOpeningBook = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
