/*
 * Schachregeln + Suche. Alles steckt in einer Funktion, damit derselbe Code
 * im Hauptfenster, im Web Worker (per toString) und in Node läuft.
 *
 * Brett: 0x88, Feld = Reihe * 16 + Linie (a1 = 0). Figur = Typ | Farbe << 3.
 * Zug (int): von | nach << 7 | geschlagen << 14 | Umwandlung << 18 | Art << 21
 */
function createChess() {
  'use strict';
  const EP = 1, CASTLE = 2, DOUBLE = 3;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const LETTERS = '.pnbrqk';
  const MATE = 100000, INF = 1000000;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const KNIGHT = [33, 31, 18, 14, -33, -31, -18, -14];
  const KING = [1, -1, 16, -16, 17, 15, -17, -15];
  const DIAG = [17, 15, -17, -15];
  const ORTH = [1, -1, 16, -16];

  // Feldwerte aus Sicht von Weiß, erste Zeile = 8. Reihe
  const PST = [null,
    [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  ];
  const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
  const PASSED = [0, 5, 10, 20, 40, 70, 120, 0];

  const board = new Int8Array(128);
  const ks = [-1, -1];
  let side = 0, castling = 0, ep = -1, half = 0, full = 1, hlo = 0, hhi = 0;
  const U = new Int32Array(8 * 6000);
  let sp = 0;

  // Zobrist-Zahlen (fester Startwert, damit reproduzierbar)
  let seed = 123456789;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZL = new Int32Array(16 * 128), ZH = new Int32Array(16 * 128);
  for (let i = 0; i < ZL.length; i++) { ZL[i] = rnd(); ZH[i] = rnd(); }
  const ZC = [], ZE = [];
  for (let i = 0; i < 16; i++) ZC.push([rnd(), rnd()]);
  for (let i = 0; i < 128; i++) ZE.push([rnd(), rnd()]);
  const ZS = [rnd(), rnd()];

  const CMASK = new Int8Array(128).fill(15);
  CMASK[0] = 13; CMASK[7] = 14; CMASK[4] = 12;
  CMASK[112] = 7; CMASK[119] = 11; CMASK[116] = 3;

  const name = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sq = n => (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97;
  const from = m => m & 127, to = m => (m >> 7) & 127, captured = m => (m >> 14) & 15;
  const promo = m => (m >> 18) & 7, flag = m => (m >> 21) & 3;

  function flipPiece(p, s) { hlo ^= ZL[p * 128 + s]; hhi ^= ZH[p * 128 + s]; }

  function load(fen) {
    const f = fen.trim().split(/\s+/);
    board.fill(0); ks[0] = ks[1] = -1; sp = 0;
    f[0].split('/').forEach((row, i) => {
      let x = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { x += +ch; continue; }
        const t = LETTERS.indexOf(ch.toLowerCase()), c = ch === ch.toLowerCase() ? 1 : 0;
        const s = (7 - i) * 16 + x++;
        board[s] = t | c << 3;
        if (t === 6) ks[c] = s;
      }
    });
    side = f[1] === 'b' ? 1 : 0;
    castling = 0;
    for (const ch of f[2] || '-') castling |= { K: 1, Q: 2, k: 4, q: 8 }[ch] || 0;
    ep = f[3] && f[3] !== '-' ? sq(f[3]) : -1;
    half = +f[4] || 0; full = +f[5] || 1;
    rehash();
  }

  function rehash() {
    hlo = hhi = 0;
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && board[s]) flipPiece(board[s], s);
    hlo ^= ZC[castling][0]; hhi ^= ZC[castling][1];
    if (ep >= 0) { hlo ^= ZE[ep][0]; hhi ^= ZE[ep][1]; }
    if (side) { hlo ^= ZS[0]; hhi ^= ZS[1]; }
  }

  function fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let x = 0; x < 8; x++) {
        const p = board[r * 16 + x];
        if (!p) { e++; continue; }
        if (e) { out += e; e = 0; }
        const ch = LETTERS[p & 7];
        out += p >> 3 ? ch : ch.toUpperCase();
      }
      if (e) out += e;
      if (r) out += '/';
    }
    const c = (castling & 1 ? 'K' : '') + (castling & 2 ? 'Q' : '') + (castling & 4 ? 'k' : '') + (castling & 8 ? 'q' : '');
    return `${out} ${side ? 'b' : 'w'} ${c || '-'} ${ep >= 0 ? name(ep) : '-'} ${half} ${full}`;
  }

  function attacked(s, by) {
    const c = by << 3;
    const pd = by ? 16 : -16;
    let t = s + pd - 1;
    if (!(t & 0x88) && board[t] === (1 | c)) return true;
    t = s + pd + 1;
    if (!(t & 0x88) && board[t] === (1 | c)) return true;
    for (let i = 0; i < 8; i++) {
      t = s + KNIGHT[i];
      if (!(t & 0x88) && board[t] === (2 | c)) return true;
      t = s + KING[i];
      if (!(t & 0x88) && board[t] === (6 | c)) return true;
    }
    for (let i = 0; i < 4; i++) {
      for (t = s + DIAG[i]; !(t & 0x88); t += DIAG[i]) {
        const p = board[t];
        if (p) { if (p === (3 | c) || p === (5 | c)) return true; break; }
      }
      for (t = s + ORTH[i]; !(t & 0x88); t += ORTH[i]) {
        const p = board[t];
        if (p) { if (p === (4 | c) || p === (5 | c)) return true; break; }
      }
    }
    return false;
  }
  const inCheck = (c = side) => ks[c] >= 0 && attacked(ks[c], c ^ 1);

  function pawnMoves(out, f, t, cap, fl) {
    const r = t >> 4;
    if (r === 0 || r === 7) for (let p = 5; p >= 2; p--) out.push(f | t << 7 | cap << 14 | p << 18);
    else out.push(f | t << 7 | cap << 14 | fl << 21);
  }

  /** Pseudolegale Züge; onlyCaps liefert Schlagzüge und Umwandlungen. */
  function gen(onlyCaps) {
    const out = [], us = side, fwd = us ? -16 : 16, home = us ? 6 : 1, last = us ? 1 : 6;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (!p || p >> 3 !== us) continue;
      const t = p & 7;
      if (t === 1) {
        let d = s + fwd;
        if (d & 0x88) continue;
        if (!board[d] && (!onlyCaps || s >> 4 === last)) {
          pawnMoves(out, s, d, 0, 0);
          if (s >> 4 === home && !board[d + fwd]) out.push(s | (d + fwd) << 7 | DOUBLE << 21);
        }
        for (let k = -1; k < 2; k += 2) {
          d = s + fwd + k;
          if (d & 0x88) continue;
          if (board[d]) { if (board[d] >> 3 !== us) pawnMoves(out, s, d, board[d], 0); }
          else if (d === ep) out.push(s | d << 7 | (1 | (us ^ 1) << 3) << 14 | EP << 21);
        }
        continue;
      }
      const dirs = t === 2 ? KNIGHT : t === 3 ? DIAG : t === 4 ? ORTH : KING;
      const slide = t >= 3 && t <= 5;
      for (let i = 0; i < dirs.length; i++) {
        for (let d = s + dirs[i]; !(d & 0x88); d += dirs[i]) {
          const q = board[d];
          if (q) { if (q >> 3 !== us) out.push(s | d << 7 | q << 14); break; }
          if (!onlyCaps) out.push(s | d << 7);
          if (!slide) break;
        }
      }
      if (t === 6 && !onlyCaps && s === (us ? 116 : 4)) {
        const rk = us ? 12 : 4, kb = us ? 4 : 1, qb = us ? 8 : 2, opp = us ^ 1;
        if (castling & kb && !board[s + 1] && !board[s + 2] && board[s + 3] === rk &&
          !attacked(s, opp) && !attacked(s + 1, opp)) out.push(s | (s + 2) << 7 | CASTLE << 21);
        if (castling & qb && !board[s - 1] && !board[s - 2] && !board[s - 3] && board[s - 4] === rk &&
          !attacked(s, opp) && !attacked(s - 1, opp)) out.push(s | (s - 2) << 7 | CASTLE << 21);
      }
    }
    return out;
  }

  function save(m) {
    const u = sp++ * 8;
    U[u] = m; U[u + 1] = castling; U[u + 2] = ep; U[u + 3] = half; U[u + 4] = hlo; U[u + 5] = hhi; U[u + 6] = full;
  }

  function make(m) {
    save(m);
    const f = from(m), t = to(m), cap = captured(m), pr = promo(m), fl = flag(m), p = board[f], us = side;
    if (cap) {
      const cs = fl === EP ? t + (us ? 16 : -16) : t;
      flipPiece(cap, cs); board[cs] = 0;
      if ((cap & 7) === 6) ks[us ^ 1] = -1;
    }
    flipPiece(p, f); board[f] = 0;
    const np = pr ? pr | us << 3 : p;
    board[t] = np; flipPiece(np, t);
    if ((p & 7) === 6) ks[us] = t;
    if (fl === CASTLE) {
      const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1, r = board[rf];
      board[rf] = 0; board[rt] = r; flipPiece(r, rf); flipPiece(r, rt);
    }
    if (ep >= 0) { hlo ^= ZE[ep][0]; hhi ^= ZE[ep][1]; }
    ep = fl === DOUBLE ? (f + t) >> 1 : -1;
    // En-passant-Feld nur merken, wenn ein Bauer es nutzen kann (wichtig für Stellungswiederholung)
    if (ep >= 0) {
      const foe = 1 | (us ^ 1) << 3;
      if (!((!((t - 1) & 0x88) && board[t - 1] === foe) || (!((t + 1) & 0x88) && board[t + 1] === foe))) ep = -1;
    }
    if (ep >= 0) { hlo ^= ZE[ep][0]; hhi ^= ZE[ep][1]; }
    const nc = castling & CMASK[f] & CMASK[t];
    if (nc !== castling) {
      hlo ^= ZC[castling][0] ^ ZC[nc][0]; hhi ^= ZC[castling][1] ^ ZC[nc][1];
      castling = nc;
    }
    half = cap || (p & 7) === 1 ? 0 : half + 1;
    if (us) full++;
    side = us ^ 1; hlo ^= ZS[0]; hhi ^= ZS[1];
  }

  function undo() {
    const u = --sp * 8, m = U[u];
    side ^= 1;
    castling = U[u + 1]; ep = U[u + 2]; half = U[u + 3]; hlo = U[u + 4]; hhi = U[u + 5]; full = U[u + 6];
    if (!m) return; // Nullzug
    const f = from(m), t = to(m), cap = captured(m), fl = flag(m), us = side;
    const p = promo(m) ? 1 | us << 3 : board[t];
    board[t] = 0; board[f] = p;
    if ((p & 7) === 6) ks[us] = f;
    if (cap) {
      board[fl === EP ? t + (us ? 16 : -16) : t] = cap;
      if ((cap & 7) === 6) ks[us ^ 1] = t;
    }
    if (fl === CASTLE) {
      const rf = t > f ? t + 1 : t - 2, rt = t > f ? t - 1 : t + 1;
      board[rf] = board[rt]; board[rt] = 0;
    }
  }

  function makeNull() {
    save(0);
    if (ep >= 0) { hlo ^= ZE[ep][0]; hhi ^= ZE[ep][1]; ep = -1; }
    half++; side ^= 1; hlo ^= ZS[0]; hhi ^= ZS[1];
  }

  function legal(onlyCaps) {
    const us = side;
    return gen(onlyCaps).filter(m => {
      if ((captured(m) & 7) === 6) return false;
      make(m); const ok = !inCheck(us); undo(); return ok;
    });
  }

  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? LETTERS[promo(m)] : '');
  const parse = s => legal().find(m => uci(m) === s) || 0;

  function san(m) {
    const f = from(m), t = to(m), pt = board[f] & 7;
    let s;
    if (flag(m) === CASTLE) s = t > f ? 'O-O' : 'O-O-O';
    else if (pt === 1) s = (captured(m) ? name(f)[0] + 'x' : '') + name(t) + (promo(m) ? '=' + LETTERS[promo(m)].toUpperCase() : '');
    else {
      s = LETTERS[pt].toUpperCase();
      const twins = legal().filter(o => to(o) === t && from(o) !== f && (board[from(o)] & 7) === pt);
      if (twins.length) {
        if (!twins.some(o => (from(o) & 7) === (f & 7))) s += name(f)[0];
        else if (!twins.some(o => from(o) >> 4 === f >> 4)) s += name(f)[1];
        else s += name(f);
      }
      s += (captured(m) ? 'x' : '') + name(t);
    }
    make(m);
    if (inCheck()) s += legal().length ? '+' : '#';
    undo();
    return s;
  }

  function repetitions() {
    let n = 1;
    for (let i = sp - 2, k = 2; i >= 0 && k <= half; i -= 2, k += 2)
      if (U[i * 8 + 4] === hlo && U[i * 8 + 5] === hhi) n++;
    return n;
  }

  function insufficient() {
    let minor = 0, knights = 0; const colors = [0, 0];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const t = board[s] & 7;
      if (!t || t === 6) continue;
      if (t === 1 || t > 3) return false;
      minor++;
      if (t === 2) knights++; else colors[((s >> 4) + s) & 1]++;
    }
    return minor <= 1 || (!knights && (!colors[0] || !colors[1]));
  }

  /** null = Partie läuft; sonst { type, winner } */
  function result() {
    if (!legal().length) return inCheck() ? { type: 'checkmate', winner: side ^ 1 } : { type: 'stalemate', winner: -1 };
    if (insufficient()) return { type: 'material', winner: -1 };
    if (half >= 100) return { type: 'fifty', winner: -1 };
    if (repetitions() >= 3) return { type: 'repetition', winner: -1 };
    return null;
  }

  // ---------- Abtausch-Rechnung ----------
  function seeSquare(t) {
    if (!board[t]) return 0;
    let best = 0, bv = 1e9;
    for (const m of gen(true)) {
      if (to(m) !== t || flag(m) === EP) continue;
      const v = (board[from(m)] & 7) === 6 ? 2000 : VAL[board[from(m)] & 7];
      if (v >= bv) continue;
      const us = side; make(m); const ok = !inCheck(us); undo();
      if (ok) { best = m; bv = v; }
    }
    if (!best) return 0;
    const gain = VAL[board[t] & 7];
    make(best); const r = seeSquare(t); undo();
    return Math.max(0, gain - r);
  }
  /** Materialgewinn eines Zuges, wenn danach auf dem Zielfeld weitergetauscht wird. */
  function see(m) {
    const gain = VAL[captured(m) & 7] + (promo(m) ? VAL[promo(m)] - 100 : 0);
    make(m); const r = seeSquare(to(m)); undo();
    return gain - r;
  }

  // ---------- Bewertung ----------
  function evaluate() {
    let mg = 0, eg = 0, phase = 0;
    const pawns = [new Int8Array(10), new Int8Array(10)], bishops = [0, 0], mat = [0, 0];
    const pl = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (!p) continue;
      const t = p & 7, c = p >> 3, sg = c ? -1 : 1;
      const i = (c ? s >> 4 : 7 - (s >> 4)) * 8 + (s & 7);
      if (t === 6) { mg += sg * PST[6][i]; eg += sg * KING_END[i]; continue; }
      mat[c] += VAL[t];
      const v = VAL[t] + PST[t][i];
      mg += sg * v; eg += sg * v;
      if (t === 1) { pawns[c][(s & 7) + 1]++; pl.push(s); continue; }
      phase += t < 4 ? 1 : t === 4 ? 2 : 4;
      if (t === 3) bishops[c]++;
      if (t >= 3) {
        let mob = 0; const dirs = t === 3 ? DIAG : t === 4 ? ORTH : KING;
        for (let k = 0; k < dirs.length; k++) for (let d = s + dirs[k]; !(d & 0x88); d += dirs[k]) { mob++; if (board[d]) break; }
        const b = t === 5 ? mob : mob * 3; mg += sg * b; eg += sg * b;
      }
    }
    if (bishops[0] > 1) { mg += 25; eg += 35; }
    if (bishops[1] > 1) { mg -= 25; eg -= 35; }
    for (const s of pl) {
      const c = board[s] >> 3, sg = c ? -1 : 1, x = (s & 7) + 1;
      let b = 0;
      if (pawns[c][x] > 1) b -= 8;
      if (!pawns[c][x - 1] && !pawns[c][x + 1]) b -= 12;
      const step = c ? -16 : 16, foe = 1 | (c ^ 1) << 3;
      let free = true;
      for (let d = s + step; free && !(d & 0x88); d += step)
        for (let k = -1; k < 2; k++) if (!((d + k) & 0x88) && board[d + k] === foe) free = false;
      const r = c ? 7 - (s >> 4) : s >> 4;
      mg += sg * (b + (free ? PASSED[r] / 2 : 0)); eg += sg * (b + (free ? PASSED[r] : 0));
    }
    for (let c = 0; c < 2; c++) { // Königsschutz
      const k = ks[c]; if (k < 0) continue;
      const step = c ? -16 : 16; let sh = 0;
      for (let d = -1; d < 2; d++) {
        const a = k + step + d;
        if (!(a & 0x88) && board[a] === (1 | c << 3)) sh += 10;
        if (!pawns[c][(k & 7) + 1 + d]) sh -= 8;
      }
      mg += c ? -sh : sh;
    }
    phase = Math.min(phase, 24);
    let v = (mg * phase + eg * (24 - phase)) / 24;
    // Technik: nackten König an den Rand drängen
    for (let c = 0; c < 2; c++) {
      if (mat[c ^ 1] === 0 && mat[c] >= 500 && ks[0] >= 0 && ks[1] >= 0) {
        const e = ks[c ^ 1], k = ks[c];
        const ex = e & 7, ey = e >> 4, edge = Math.max(3 - ex, ex - 4) + Math.max(3 - ey, ey - 4);
        const dist = Math.abs(ex - (k & 7)) + Math.abs(ey - (k >> 4));
        v += (c ? -1 : 1) * (200 + edge * 25 + (14 - dist) * 8);
      }
    }
    return Math.round(side ? -v : v) + 8;
  }

  // ---------- Suche ----------
  const TT = 1 << 19;
  let tl, th, tm, ts, td; // Hashtabelle wird erst bei der ersten Suche angelegt
  let nodes = 0, stopAt = 0, rootSp = 0;
  const killers = [], history = new Int32Array(16 * 128), pv = [];
  for (let i = 0; i < 130; i++) { killers.push([0, 0]); pv.push([]); }
  const STOP = { stop: true };

  function tick() { if ((++nodes & 1023) === 0 && Date.now() > stopAt) throw STOP; }

  function order(moves, hm, ply) {
    const k = killers[ply];
    const sc = moves.map(m => m === hm ? 1e9
      : captured(m) ? 1e7 + VAL[captured(m) & 7] * 16 - (board[from(m)] & 7)
      : promo(m) ? 9e6 + promo(m) : m === k[0] ? 8e6 : m === k[1] ? 7e6
      : history[board[from(m)] * 128 + to(m)]);
    return moves.map((m, i) => i).sort((a, b) => sc[b] - sc[a]).map(i => moves[i]);
  }

  function quiesce(alpha, beta, ply) {
    tick();
    pv[ply].length = 0;
    const chk = ply < 100 && inCheck();
    if (!chk) {
      const v = evaluate();
      if (v >= beta || ply >= 120) return v;
      if (v > alpha) alpha = v;
    }
    const us = side; let any = false;
    for (const m of order(gen(!chk), 0, ply)) {
      make(m);
      if (inCheck(us)) { undo(); continue; }
      any = true;
      const v = -quiesce(-beta, -alpha, ply + 1);
      undo();
      if (v >= beta) return v;
      if (v > alpha) { alpha = v; pv[ply] = [m].concat(pv[ply + 1]); }
    }
    return chk && !any ? -MATE + ply : alpha;
  }

  function search(depth, alpha, beta, ply, canNull) {
    if (ply && (half >= 100 || repetitions() > 1 || insufficient())) { pv[ply].length = 0; return 0; }
    const chk = inCheck();
    if (chk) depth++;
    if (depth <= 0 || ply > 90) return quiesce(alpha, beta, ply);
    tick();
    pv[ply].length = 0;
    const isPv = beta - alpha > 1, us = side, i = hlo & (TT - 1);
    let hm = 0;
    if (tl[i] === hlo && th[i] === hhi) {
      hm = tm[i];
      const e = td[i], d = e >> 2, k = e & 3; let v = ts[i];
      if (v > MATE - 500) v -= ply; else if (v < -MATE + 500) v += ply;
      if (!isPv && d >= depth && (k === 0 || (k === 1 && v >= beta) || (k === 2 && v <= alpha))) return v;
    }
    if (canNull && !isPv && !chk && depth >= 3 && beta < MATE - 500) {
      let big = false;
      for (let s = 0; s < 120 && !big; s++) if (!(s & 0x88) && board[s] >> 3 === us && (board[s] & 7) > 1 && (board[s] & 7) < 6) big = true;
      if (big && evaluate() >= beta) {
        makeNull();
        const v = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
        undo();
        if (v >= beta) return beta;
      }
    }
    let best = -INF, bm = 0, n = 0; const a0 = alpha;
    for (const m of order(gen(false), hm, ply)) {
      make(m);
      if (inCheck(us)) { undo(); continue; }
      n++;
      let v;
      if (n === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const r = n > 4 && depth >= 3 && !captured(m) && !promo(m) && !chk && !inCheck() ? 1 : 0;
        v = -search(depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && (r || v < beta)) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      undo();
      if (v > best) { best = v; bm = m; }
      if (v > alpha) { alpha = v; pv[ply] = [m].concat(pv[ply + 1]); }
      if (alpha >= beta) {
        if (!captured(m)) {
          if (killers[ply][0] !== m) { killers[ply][1] = killers[ply][0]; killers[ply][0] = m; }
          history[board[from(m)] * 128 + to(m)] += depth * depth;
        }
        break;
      }
    }
    if (!n) return chk ? -MATE + ply : 0;
    let sv = best;
    if (sv > MATE - 500) sv += ply; else if (sv < -MATE + 500) sv -= ply;
    tl[i] = hlo; th[i] = hhi; tm[i] = bm; ts[i] = sv;
    td[i] = depth << 2 | (best >= beta ? 1 : best > a0 ? 0 : 2);
    return best;
  }

  /**
   * Iterative Suche ab der aktuellen Stellung.
   * opts: depth, time (ms), moves (nur diese Züge), all (jeden Zug exakt bewerten)
   * Rückgabe: { depth, lines: [{ move, score, pv }] } – bester Zug zuerst, Score aus Sicht des Ziehenden.
   */
  function analyze(opts) {
    if (!tl) { tl = new Int32Array(TT); th = new Int32Array(TT); tm = new Int32Array(TT); ts = new Int32Array(TT); td = new Int32Array(TT); }
    for (const k of killers) k[0] = k[1] = 0;
    history.fill(0);
    nodes = 0; rootSp = sp; stopAt = INF * 1e9;
    const end = Date.now() + (opts.time || 1000);
    let list = opts.moves || legal();
    let done = { depth: 0, lines: list.map(m => ({ move: m, score: 0, pv: [m] })) };
    if (!list.length) return done;
    try {
      for (let d = 1; d <= (opts.depth || 30); d++) {
        const lines = []; let alpha = -INF;
        for (const m of list) {
          make(m);
          let v;
          if (opts.all || alpha === -INF) v = -search(d - 1, -INF, INF, 1, true);
          else {
            v = -search(d - 1, -alpha - 1, -alpha, 1, true);
            if (v > alpha) v = -search(d - 1, -INF, -alpha, 1, true);
          }
          undo();
          if (opts.all || v > alpha) lines.unshift({ move: m, score: v, pv: [m].concat(pv[1]) });
          if (v > alpha) alpha = v;
        }
        lines.sort((a, b) => b.score - a.score);
        done = { depth: d, lines };
        list = lines.map(l => l.move).concat(list.filter(m => !lines.some(l => l.move === m)));
        if (Math.abs(lines[0].score) > MATE - 500 && !opts.all && d > MATE - Math.abs(lines[0].score)) break;
        stopAt = end; // Tiefe 1 wird immer beendet
        if (Date.now() > end) break;
      }
    } catch (e) {
      if (e !== STOP) throw e;
      while (sp > rootSp) undo();
    }
    return done;
  }

  function perft(d) {
    if (!d) return 1;
    let n = 0; const us = side;
    for (const m of gen(false)) { make(m); if (!inCheck(us)) n += perft(d - 1); undo(); }
    return n;
  }

  // ---------- Hilfen für Coach und Oberfläche ----------
  /** Felder, die die Figur auf s angreift oder deckt. */
  function attacksFrom(s) {
    const p = board[s], t = p & 7, out = [];
    if (t === 1) {
      for (const k of [-1, 1]) { const d = s + (p >> 3 ? -16 : 16) + k; if (!(d & 0x88)) out.push(d); }
      return out;
    }
    const dirs = t === 2 ? KNIGHT : t === 3 ? DIAG : t === 4 ? ORTH : KING;
    for (const x of dirs) for (let d = s + x; !(d & 0x88); d += x) { out.push(d); if (board[d] || t === 2 || t === 6) break; }
    return out;
  }
  function pieces(c) {
    const out = [];
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && board[s] && (c === undefined || board[s] >> 3 === c)) out.push({ sq: s, type: board[s] & 7, color: board[s] >> 3 });
    return out;
  }
  /** Führt fn aus, als wäre Farbe c am Zug. */
  function asSide(c, fn) {
    if (side === c) return fn();
    makeNull();
    try { return fn(); } finally { undo(); }
  }

  load(START);
  return {
    START, VAL, MATE, CASTLE, EP, load, fen, legal, make, undo, uci, parse, san, inCheck, attacked, result, see, evaluate, analyze,
    perft, attacksFrom, pieces, asSide, name, sq, from, to, captured, promo, flag, repetitions,
    get side() { return side; }, get full() { return full; }, get board() { return board; }, king: c => ks[c]
  };
}
if (typeof module !== 'undefined') module.exports = createChess;
