import './style.css';
import { pieces, coordinate, canCapture, capture, moves, hint, puzzle, MOVE_LIMIT, targetsKing } from './puzzles.js';

const $ = (id) => document.getElementById(id);
const palette = [['파랑', '#3c67df'], ['분홍', '#d7638a'], ['초록', '#2da76b'], ['노랑', '#f2cf4f'], ['보라', '#8056c9']];
const sizes = [4, 5, 6, 7, 8];
const query = new URLSearchParams(location.search);
let count = sizes.includes(Number(query.get('pieces'))) ? Number(query.get('pieces')) : 4;
let number = Number(query.get('puzzle'));
if (!Number.isInteger(number) || number < 1 || number > 9999) number = 1;

let timeline, index, marks, mode, color = 0, selected, suggested, started, frozen;
const position = () => timeline[index];
const remaining = () => count - index;
let focusSquare = 0;

function button(className, parent, click) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.addEventListener('click', click);
  parent.append(element);
  return element;
}

const levelButtons = sizes.map((size) => {
  const element = button('level', $('levels'), () => {
    if (size === count || !canLeave()) return;
    count = size;
    number = 1;
    start();
  });
  element.innerHTML = `<span class="level-num">${size}</span><span>기물</span>${size === 4 ? '<span class="level-tag">입문</span>' : ''}`;
  return element;
});
const swatches = palette.map(([name, hex], i) => {
  const element = button('swatch', $('colors'), () => { color = i; setMode('mark'); });
  element.title = name;
  element.setAttribute('aria-label', `${name} 표시`);
  element.style.setProperty('--swatch', hex);
  element.innerHTML = '<span aria-hidden="true"></span>';
  return element;
});
const cells = Array.from({ length: 64 }, (_, square) => {
  const element = button('square', $('board'), () => choose(square));
  if (((square >> 3) + (square % 8)) % 2) element.classList.add('dark');
  const name = coordinate(square);
  element.innerHTML = `<span class="piece" aria-hidden="true"></span><svg class="lock-badge" viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="7" width="8" height="6" rx="1"/><path d="M6 7V5a2 2 0 1 1 4 0v2"/></svg>${square % 8 === 0 ? `<span class="coordinate rank" aria-hidden="true">${name[1]}</span>` : ''}${square >= 56 ? `<span class="coordinate file" aria-hidden="true">${name[0]}</span>` : ''}`;
  element.addEventListener('focus', () => setFocus(square));
  element.addEventListener('keydown', (event) => {
    const offsets = { ArrowLeft: square % 8 > 0 ? -1 : 0, ArrowRight: square % 8 < 7 ? 1 : 0, ArrowUp: -8, ArrowDown: 8 };
    if (!(event.key in offsets)) return;
    event.preventDefault();
    cells[Math.min(63, Math.max(0, square + offsets[event.key]))].focus();
  });
  return element;
});

function setFocus(square) {
  cells[focusSquare].tabIndex = -1;
  cells[square].tabIndex = 0;
  focusSquare = square;
}

function showStatus(message, tone = '') {
  $('status').textContent = message;
  $('status').dataset.tone = tone;
}

function updateTimer() {
  const seconds = Math.floor(((frozen ?? Date.now()) - started) / 1000);
  const format = (value) => String(value).padStart(2, '0');
  $('timer').textContent = `${format(Math.floor(seconds / 60))}:${format(seconds % 60)}`;
  $('timer').dateTime = `PT${seconds}S`;
}

function render(message, tone) {
  const board = position();
  const won = remaining() === 1;
  cells.forEach((cell, square) => {
    const occupant = board[square];
    const piece = pieces[occupant?.kind];
    const locked = occupant?.used === MOVE_LIMIT;
    const isSelected = square === selected;
    const isTarget = selected !== null && canCapture(board, selected, square);
    const marked = marks.has(square);
    cell.firstElementChild.textContent = piece?.[0] ?? '';
    cell.classList.toggle('selected', isSelected);
    cell.classList.toggle('locked', locked);
    cell.classList.toggle('capture', isTarget);
    cell.classList.toggle('hinted', square === suggested);
    cell.style.setProperty('--mark', marked ? palette[marks.get(square)][1] : 'transparent');
    cell.setAttribute('aria-label', [coordinate(square), piece?.[1] ?? '빈칸', locked ? '이동 불가' : occupant && `이동 ${occupant.used}회`, occupant?.kind === 'k' && '잡을 수 없음', isSelected && '선택됨', isTarget && '잡을 수 있어요', marked && `${palette[marks.get(square)][0]} 표시`].filter(Boolean).join(', '));
  });
  $('remaining').textContent = `남은 기물 ${remaining()}개`;
  $('undo').disabled = index === 0;
  $('redo').disabled = index === timeline.length - 1;
  $('hint').disabled = won;
  $('play-mode').setAttribute('aria-pressed', mode === 'play');
  $('mark-mode').setAttribute('aria-pressed', mode === 'mark');
  swatches.forEach((swatch, i) => swatch.setAttribute('aria-pressed', mode === 'mark' && color === i));
  if (message) showStatus(message, tone);
  else if (won) showStatus('퍼즐을 풀었어요! 킹만 남았어요.', 'success');
  else if (!moves(board).length) showStatus('더 잡을 기물이 없어요. 한 수 되돌려 보세요.', 'issue');
  else if (mode === 'mark') showStatus('칸을 눌러 표시하고, 같은 색으로 다시 눌러 지워요.');
  else showStatus('기물을 선택하고, 잡을 기물을 눌러요.');
  updateTimer();
}

function start() {
  timeline = [puzzle(count, number)];
  index = 0;
  marks = new Map();
  selected = suggested = frozen = null;
  mode = 'play';
  started = Date.now();
  cells.forEach((cell) => { cell.tabIndex = -1; });
  setFocus(position().findIndex(Boolean));
  $('puzzle-title').textContent = `${count}기물 퍼즐`;
  $('puzzle-id').textContent = `퍼즐 ${String(number).padStart(2, '0')}`;
  levelButtons.forEach((element, i) => element.setAttribute('aria-pressed', sizes[i] === count));
  const url = new URL(location.href);
  if (count === 4 && number === 1) { url.searchParams.delete('pieces'); url.searchParams.delete('puzzle'); }
  else { url.searchParams.set('pieces', count); url.searchParams.set('puzzle', number); }
  history.replaceState(null, '', url);
  render();
}

function canLeave() {
  return (!timeline || (timeline.length === 1 && !marks.size) || remaining() === 1)
    || window.confirm('현재 풀이와 칸 표시가 사라져요. 계속할까요?');
}

function setMode(nextMode) {
  mode = nextMode;
  selected = suggested = null;
  render();
}

function choose(square) {
  if (mode === 'mark') {
    if (marks.get(square) === color) marks.delete(square);
    else marks.set(square, color);
    render();
    return;
  }
  if (remaining() === 1) return;
  const board = position();
  suggested = null;
  if (selected === square) { selected = null; render(); return; }
  if (selected !== null && canCapture(board, selected, square)) {
    timeline.splice(index + 1, Infinity, capture(board, selected, square));
    index++;
    selected = null;
    if (remaining() === 1) frozen = Date.now();
    const locked = position()[square].used === MOVE_LIMIT;
    if (locked && remaining() > 1 && moves(position()).length) render('두 번 움직여 검게 바뀌었어요. 이제 잡힐 수만 있어요.');
    else render();
    return;
  }
  if (!board[square]) { render('빈칸으로는 이동할 수 없어요. 잡을 기물을 골라요.', 'issue'); return; }
  if (selected !== null && targetsKing(board, selected, square)) {
    render('킹은 잡을 수 없어요. 다른 기물을 골라요.', 'issue');
    return;
  }
  if (board[square].used >= MOVE_LIMIT) {
    selected = null;
    render('이미 두 번 움직였어요. 이 기물은 잡힐 수만 있어요.', 'issue');
    return;
  }
  selected = square;
  if (!board.some((_, to) => canCapture(board, square, to))) {
    render('이 기물로는 잡을 수 없어요. 다른 기물을 골라요.', 'issue');
  } else render(`이동 ${board[square].used}/${MOVE_LIMIT}회 · 파란 테두리의 기물을 잡을 수 있어요.`);
}

function navigateHistory(direction) {
  if (frozen !== null) started += Date.now() - frozen;
  index += direction;
  frozen = remaining() === 1 ? Date.now() : null;
  selected = suggested = null;
  const current = document.activeElement;
  render();
  if (current.disabled) $(direction < 0 ? 'redo' : 'undo').focus();
}

$('play-mode').addEventListener('click', () => setMode('play'));
$('mark-mode').addEventListener('click', () => setMode('mark'));
$('undo').addEventListener('click', () => navigateHistory(-1));
$('redo').addEventListener('click', () => navigateHistory(1));
$('reset').addEventListener('click', () => { if (canLeave()) start(); });
$('next').addEventListener('click', () => { if (canLeave()) { number = number % 9999 + 1; start(); } });
$('hint').addEventListener('click', () => {
  const found = hint(position());
  if (!found) { render('여기서 끝까지 풀 수 없어요. 한 수 되돌려 보세요.', 'issue'); return; }
  mode = 'play';
  [selected, suggested] = found;
  setFocus(selected);
  render(`${coordinate(selected)}의 ${pieces[position()[selected].kind][1]}으로 ${coordinate(suggested)} 칸의 기물을 잡아 보세요.`);
});

start();
setInterval(() => { if (frozen === null) updateTimer(); }, 250);
