export const pieces = {
  k: ['♚', '킹'], q: ['♛', '퀸'], r: ['♜', '룩'],
  b: ['♝', '비숍'], n: ['♞', '나이트'], p: ['♟', '폰'],
};

const squares = Array.from({ length: 64 }, (_, index) => index);
const kinds = ['q', 'r', 'b', 'n', 'p'];
export const MOVE_LIMIT = 2;
const pieceAtStart = (kind) => ({ kind, used: 0 });
export const coordinate = (index) => 'abcdefgh'[index % 8] + (8 - (index >> 3));

export function canCapture(board, from, to) {
  const mover = board[from];
  const target = board[to];
  if (from === to || !mover || mover.used >= MOVE_LIMIT || !target || target.kind === 'k') return false;
  return followsMovement(board, from, to, mover.kind);
}

export function targetsKing(board, from, to) {
  return from !== to && board[to]?.kind === 'k' && !!board[from]
    && followsMovement(board, from, to, board[from].kind);
}

function followsMovement(board, from, to, piece) {
  const x = to % 8 - from % 8;
  const y = (to >> 3) - (from >> 3);
  const ax = Math.abs(x), ay = Math.abs(y);
  if (piece === 'k') return Math.max(ax, ay) === 1;
  if (piece === 'n') return ax * ay === 2;
  if (piece === 'p') return ax === 1 && y === -1;
  const diagonal = ax === ay;
  const straight = x === 0 || y === 0;
  if (!(piece === 'b' && diagonal || piece === 'r' && straight || piece === 'q' && (straight || diagonal))) return false;
  const step = Math.sign(x) + 8 * Math.sign(y);
  for (let position = from + step; position !== to; position += step) {
    if (board[position]) return false;
  }
  return true;
}

export function capture(board, from, to) {
  const next = board.slice();
  const { kind, used } = board[from];
  next[to] = { kind: kind === 'p' && to < 8 ? 'q' : kind, used: used + 1 };
  next[from] = null;
  return next;
}

export function moves(board) {
  const occupied = squares.filter((index) => board[index]);
  return occupied.flatMap((from) => occupied.filter((to) => canCapture(board, from, to)).map((to) => [from, to]));
}

export function hint(board) {
  const seen = new Set();
  function solvable(state, remaining) {
    if (remaining === 1) return state.some((piece) => piece?.kind === 'k');
    const key = state.map((piece) => piece ? `${piece.kind}${piece.used}` : '.').join('');
    if (seen.has(key)) return false;
    seen.add(key);
    return moves(state).some(([from, to]) => solvable(capture(state, from, to), remaining - 1));
  }
  const remaining = board.filter(Boolean).length;
  return moves(board).find(([from, to]) => solvable(capture(board, from, to), remaining - 1));
}

export function puzzle(count, number) {
  if (count === 4 && number === 1) {
    const board = Array(64).fill(null);
    board[11] = pieceAtStart('r'); board[27] = pieceAtStart('b');
    board[35] = pieceAtStart('n'); board[28] = pieceAtStart('k');
    return board;
  }
  let state = Math.imul(number + 97, 0x9e3779b1) ^ count;
  const pick = (options) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return options[Math.floor(state / 4294967296 * options.length)];
  };
  // Unwind captures from a lone king, tracking each piece's planned moves.
  while (true) {
    const board = Array(64).fill(null);
    board[pick([18, 19, 20, 21, 26, 27, 28, 29, 34, 35, 36, 37, 42, 43, 44, 45])] = { kind: 'k', planned: 0 };
    let pieceCount = 1;
    while (pieceCount < count) {
      const options = [];
      for (const to of squares) {
        const mover = board[to];
        if (!mover || mover.planned >= MOVE_LIMIT || (mover.kind === 'p' && to < 8)) continue;
        for (const from of squares) {
          if (board[from]) continue;
          if (followsMovement(board, from, to, mover.kind)) options.push([from, to]);
        }
      }
      if (!options.length) break;
      const [from, to] = pick(options);
      const mover = board[to];
      board[from] = { kind: mover.kind, planned: mover.planned + 1 };
      board[to] = { kind: pick(to < 8 || to >= 56 ? kinds.slice(0, -1) : kinds), planned: 0 };
      pieceCount++;
    }
    if (pieceCount === count) return board.map((piece) => piece && pieceAtStart(piece.kind));
  }
}
