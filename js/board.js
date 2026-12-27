/* Eigene Figuren als SVG und die Brett-Komponente (Klicken, Ziehen, Tastatur). */
const PIECE_SVG = (() => {
  const shapes = {
    P: '<path d="M22.5 9a5.5 5.5 0 0 0-4 9.3c-2.6 1.4-4 3.7-4 6.2h5c-.3 4.5-2.4 7-6.5 9.5v4h19v-4c-4.1-2.5-6.2-5-6.5-9.5h5c0-2.5-1.4-4.8-4-6.2a5.5 5.5 0 0 0-4-9.3z"/>',
    R: '<path d="M11 38v-4h3l1.5-14-3.500-3V9h5v3h3.500V9h4v3H28V9h5v8l-3.500 3L31 34h3v4z"/><path class="d" d="M15.500 20h14M14 34h17"/>',
    B: '<circle cx="22.500" cy="8.500" r="2.500"/><path d="M22.500 11c-5 3.500-8 7-8 11.500 0 3 1.500 5.500 4 7L17 34h11l-1.500-4.500c2.500-1.500 4-4 4-7 0-4.500-3-8-8-11.500z"/><path d="M11 38c0-2.500 2-4 5-4h13c3 0 5 1.500 5 4z"/><path class="d" d="M22.500 17v8M19 20.500h7"/>',
    Q: '<path d="M11.500 33 7.500 15l6.500 8 2.500-12 6 11 6-11L31 23l6.500-8-4 18z"/><circle cx="7.500" cy="13" r="2.300"/><circle cx="16.500" cy="9" r="2.300"/><circle cx="28.500" cy="9" r="2.300"/><circle cx="37.500" cy="13" r="2.300"/><path d="M11 38v-5h23v5z"/>',
    K: '<path d="M21 3.500h3v3h3v3h-3v4h-3v-4h-3v-3h3z"/><path d="M22.500 12c-3 0-4.500 2.500-4 5-5-3-11.500-.5-11.500 5.500 0 4.500 3 7.500 5 10.500h21c2-3 5-6 5-10.500 0-6-6.500-8.500-11.500-5.500.5-2.500-1-5-4-5z"/><path d="M11 38v-5h23v5z"/><path class="d" d="M22.500 18v10"/>',
    N: '<path d="M13.500 38c0-7 3-10 7.500-14.500-3 .8-5.500 1.500-7.500 4.500L9 25.500C9.500 20 12.500 15 16 12l-.5-5.500 5 3.500c8.500 0 13.500 6 13.500 15 0 5-.3 9-.8 13z"/><circle class="e" cx="18.300" cy="16.500" r="1.400"/><path class="d" d="M25 14c3.500 2.500 5 7 4.800 13"/>'
  };
  const out = {};
  for (const [k, s] of Object.entries(shapes)) for (const c of 'wb') out[c + k] = `<svg class="piece-svg ${c}" viewBox="0 0 45 45" aria-hidden="true">${s}</svg>`;
  return out;
})();
const PIECE_CODES = '.PNBRQK';
const PIECE_WORDS = { P: 'Bauer', N: 'Springer', B: 'Läufer', R: 'Turm', Q: 'Dame', K: 'König' };
const pieceWord = c => (c[0] === 'w' ? 'Weiß: ' : 'Schwarz: ') + PIECE_WORDS[c[1]];
const positionOf = chess => {
  const map = {};
  for (const p of chess.pieces()) map[chess.name(p.sq)] = 'wb'[p.color] + PIECE_CODES[p.type];
  return map;
};

class Board {
  /** opts: targets(sq) → erlaubte Zielfelder, onMove(from,to), onSquare(sq) */
  constructor(root, opts = {}) {
    this.root = root; this.opts = opts; this.flipped = false;
    this.pos = {}; this.els = new Map(); this.sel = null; this.state = {}; this.cursor = 'e2';
    root.classList.add('board');
    root.tabIndex = 0;
    root.setAttribute('role', 'application');
    root.setAttribute('aria-label', 'Schachbrett. Pfeiltasten bewegen den Cursor, Eingabe wählt ein Feld.');
    root.innerHTML = '<div class="squares"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 8 8" aria-hidden="true"></svg><div class="badges"></div><div class="sr" aria-live="polite"></div>';
    [this.sqLayer, this.pcLayer, this.svg, this.badges, this.live] = root.children;
    this.sq = {};
    for (let i = 0; i < 64; i++) this.sqLayer.appendChild(document.createElement('div'));
    this.layout();
    root.addEventListener('pointerdown', e => this.down(e));
    root.addEventListener('pointermove', e => this.move(e));
    root.addEventListener('pointerup', e => this.up(e));
    root.addEventListener('pointercancel', () => this.endDrag());
    root.addEventListener('keydown', e => this.key(e));
    root.addEventListener('blur', () => { root.classList.remove('kbd'); });
  }

  layout() {
    [...this.sqLayer.children].forEach((d, i) => {
      const x = i % 8, y = i >> 3, f = this.flipped ? 7 - x : x, r = this.flipped ? y : 7 - y, n = 'abcdefgh'[f] + (r + 1);
      this.sq[n] = d; d.dataset.sq = n; d.dataset.base = (f + r) % 2 ? 'light' : 'dark';
      d.innerHTML = (x === 0 ? `<i class="rank">${r + 1}</i>` : '') + (y === 7 ? `<i class="file">${'abcdefgh'[f]}</i>` : '');
    });
    for (const [s, el] of this.els) this.place(el, s);
    this.paint();
  }
  flip(v) { if (v === this.flipped) return; this.flipped = v; this.layout(); }
  xy(s) {
    const f = s.charCodeAt(0) - 97, r = +s[1] - 1;
    return this.flipped ? [7 - f, r] : [f, 7 - r];
  }
  place(el, s) { const [x, y] = this.xy(s); el.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }

  /** Neue Stellung setzen; Figuren gleiten von ihrem alten Feld. */
  set(pos, state = {}) {
    const next = new Map(), free = [];
    for (const [s, el] of this.els) { if (pos[s] === el.dataset.p) next.set(s, el); else free.push([s, el]); }
    for (const s in pos) {
      if (next.has(s)) continue;
      const i = free.findIndex(([, el]) => el.dataset.p === pos[s]);
      let el;
      if (i >= 0) el = free.splice(i, 1)[0][1];
      else { el = document.createElement('div'); el.className = 'pc'; el.dataset.p = pos[s]; el.innerHTML = PIECE_SVG[pos[s]]; this.pcLayer.appendChild(el); }
      this.place(el, s); next.set(s, el);
    }
    free.forEach(([, el]) => el.remove());
    this.els = next; this.pos = pos; this.sel = null; this.state = state; this.paint();
  }
  mark(state) { Object.assign(this.state, state); this.paint(); }

  paint() {
    const { last = [], check, marks = [], stars = [], arrows = [], badge } = this.state;
    const targets = this.sel ? this.targets(this.sel) : [];
    for (const n in this.sq) {
      const d = this.sq[n], c = [d.dataset.base];
      if (last.includes(n)) c.push('last');
      if (n === check) c.push('check');
      if (marks.includes(n)) c.push('mark');
      if (stars.includes(n)) c.push('star');
      if (n === this.sel) c.push('sel');
      if (targets.includes(n)) c.push(this.pos[n] ? 'hit' : 'dot');
      if (n === this.cursor) c.push('cursor');
      d.className = c.join(' ');
    }
    const b = badge && this.xy(badge.sq);
    this.badges.innerHTML = b ? `<span class="chip ${badge.tone}" style="left:${Math.min(98, (b[0] + 1) * 12.5)}%;top:${Math.max(1.5, b[1] * 12.5)}%">${badge.icon}</span>` : '';
    this.svg.innerHTML = arrows.map(([a, b, tone = 'info']) => {
      const [x1, y1] = this.xy(a), [x2, y2] = this.xy(b), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1;
      const ux = dx / l, uy = dy / l, ex = x2 + .5 - ux * .12, ey = y2 + .5 - uy * .12, bx = ex - ux * .38, by = ey - uy * .38;
      return `<g class="arrow ${tone}"><line x1="${x1 + .5 + ux * .3}" y1="${y1 + .5 + uy * .3}" x2="${bx}" y2="${by}"/><polygon points="${ex},${ey} ${bx - uy * .24},${by + ux * .24} ${bx + uy * .24},${by - ux * .24}"/></g>`;
    }).join('');
  }

  targets(s) { return this.opts.targets ? this.opts.targets(s) : []; }
  at(e) {
    const r = this.root.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
    if (x < 0 || y < 0 || x > 7 || y > 7) return null;
    return this.flipped ? 'abcdefgh'[7 - x] + (y + 1) : 'abcdefgh'[x] + (8 - y);
  }
  down(e) {
    if (e.button) return;
    const s = this.at(e); if (!s) return;
    this.root.classList.remove('kbd'); this.cursor = s;
    const was = this.sel;
    if (this.pick(s)) return;
    if (this.sel === s) {
      this.drag = { el: this.els.get(s), from: s, again: was === s, moved: false, x: e.clientX, y: e.clientY };
      this.root.setPointerCapture(e.pointerId);
      e.preventDefault(); this.root.focus({ preventScroll: true });
    }
  }
  /** Feld wählen; true, wenn dadurch ein Zug ausgelöst wurde */
  pick(s) {
    if (this.opts.onSquare) this.opts.onSquare(s);
    if (this.sel && this.sel !== s && this.targets(this.sel).includes(s)) { const f = this.sel; this.sel = null; this.paint(); this.opts.onMove(f, s); return true; }
    this.sel = this.pos[s] && this.targets(s).length ? s : null;
    this.paint();
    return false;
  }
  move(e) {
    const d = this.drag; if (!d || !d.el) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const r = this.root.getBoundingClientRect(), w = r.width / 8;
    d.el.classList.add('drag');
    d.el.style.transform = `translate(${e.clientX - r.left - w / 2}px, ${e.clientY - r.top - w / 2}px)`;
  }
  up(e) {
    const d = this.drag; if (!d) return;
    const s = this.at(e); this.endDrag();
    if (d.moved && s && s !== d.from && this.targets(d.from).includes(s)) { this.sel = null; this.paint(); this.opts.onMove(d.from, s); }
    else if (!d.moved && d.again) { this.sel = null; this.paint(); }
  }
  endDrag() {
    const d = this.drag; if (!d) return;
    this.drag = null;
    if (d.el) { d.el.classList.remove('drag'); this.place(d.el, d.from); }
  }
  key(e) {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (step) {
      const k = this.flipped ? -1 : 1;
      const f = Math.max(0, Math.min(7, this.cursor.charCodeAt(0) - 97 + step[0] * k)), r = Math.max(1, Math.min(8, +this.cursor[1] + step[1] * k));
      this.cursor = 'abcdefgh'[f] + r; this.root.classList.add('kbd'); this.paint();
      this.live.textContent = this.cursor + (this.pos[this.cursor] ? ', ' + pieceWord(this.pos[this.cursor]) : ', leer');
    } else if (e.key === 'Enter' || e.key === ' ') { this.root.classList.add('kbd'); this.pick(this.cursor); }
    else if (e.key === 'Escape') { this.sel = null; this.paint(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  }
}
