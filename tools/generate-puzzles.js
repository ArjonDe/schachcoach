/* Erzeugt js/puzzles.js aus Partien der Engine gegen sich selbst.
 * Aufruf: node tools/generate-puzzles.js [Sekunden]
 * Verteilt die Suche auf mehrere Prozesse und führt die Ergebnisse zusammen.
 * Jede Aufgabe hat genau einen richtigen Lösungsweg (bei Matt zählt am Ende jedes Matt). */
const fs = require('fs'), path = require('path'), os = require('os'), { fork } = require('child_process');
const SECONDS = +process.argv[2] || 50, worker = +process.argv[3] || 0;
const c = require('../js/engine.js')();
const WANT = { mate1: 30, mate2: 30, win: 40 };
const out = { mate1: [], mate2: [], win: [] }, seen = new Set();
const M = c.MATE;
// Vorhandene Aufgaben bleiben erhalten; jeder Lauf ergänzt mit neuen Partien
let old = []; try { old = require('../js/puzzles.js'); } catch { /* erster Lauf */ }
let s = 20261227 + worker * 7919 + old.length * 104729;
const rand = () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; };
const full = () => Object.values(WANT).every((n, i) => out[Object.keys(WANT)[i]].length >= n);

function probe(fen) {
  c.load(fen);
  // Schneller Vorfilter: nur Stellungen mit Matt oder deutlichem Gewinn gründlich prüfen
  const still = c.evaluate(), first = c.analyze({ depth: 4, time: 250 }).lines[0];
  if (first.score < M - 500 && (first.score < 150 || first.score - still < 120)) return;
  const quick = c.analyze({ depth: 4, time: 400, all: true }).lines;
  if (quick.length < 6) return;
  const [a, b] = quick;
  const matIn1 = quick.filter(l => l.score === M - 1);
  if (matIn1.length === 1 && out.mate1.length < WANT.mate1) return add('mate1', fen, [c.uci(matIn1[0].move)], a);
  if (matIn1.length) return;
  if (a.score === M - 3 && b.score < M - 500 && out.mate2.length < WANT.mate2) {
    const first = a.move; c.make(first);
    const reply = c.analyze({ depth: 4, time: 500 }).lines[0].move; c.make(reply);
    const mate = c.legal().find(m => c.san(m).endsWith('#'));
    c.undo(); c.undo();
    if (mate) add('mate2', fen, [c.uci(first), c.uci(reply), c.uci(mate)], a);
    return;
  }
  if (out.win.length >= WANT.win || a.score > M - 500 || a.score < 150 || a.score - b.score < 180 || b.score > 250) return;
  if (c.promo(a.move)) return;
  // direkte, ungeschützte Beute ist zu leicht: höchstens jede vierte Aufgabe
  if (c.see(a.move) >= 200 && out.win.filter(p => p.easy).length > out.win.length / 4) return;
  const easy = c.see(a.move) >= 200;
  const deep = c.analyze({ depth: 8, time: 2500, all: true }).lines;
  if (!deep[0] || deep[0].move !== a.move || deep[0].score < 150 || deep[0].score - deep[1].score < 180) return;
  const line = [c.uci(a.move)];
  if (!easy) {
    c.make(a.move);
    const r = c.analyze({ depth: 7, time: 800 }).lines[0];
    if (r) {
      c.make(r.move);
      const n = c.analyze({ depth: 6, time: 1500, all: true }).lines;
      if (n.length > 1 && n[0].score - n[1].score > 150 && n[0].score < M - 500) line.push(c.uci(r.move), c.uci(n[0].move));
      c.undo();
    }
    c.undo();
  }
  add('win', fen, line, a, easy);
}
function add(theme, fen, line, a, easy) {
  const key = fen.split(' ')[0];
  if (seen.has(key)) return;
  seen.add(key); out[theme].push({ fen, line, easy });
}

function hunt() {
const t0 = Date.now();
for (let g = 0; !full() && Date.now() - t0 < SECONDS * 1000; g++) {
  c.load(c.START);
  const moves = []; const got = { mate1: 0, mate2: 0, win: 0 };
  for (let ply = 0; ply < 110 && !c.result() && Date.now() - t0 < SECONDS * 1000; ply++) {
    let mv;
    if (ply < 5) { const l = c.legal(); mv = l[Math.floor(rand() * l.length)]; }
    else {
      const r = c.analyze({ depth: 2, all: true });
      const noise = 90;
      mv = r.lines.map(l => [l.score + rand() * noise, l.move]).sort((x, y) => y[0] - x[0])[0][1];
    }
    c.make(mv); moves.push(mv);
    if (ply > 11 && !c.result() && !got.done) {
      const before = Object.values(out).reduce((n, l) => n + l.length, 0), fen = c.fen();
      probe(fen);
      if (Object.values(out).reduce((n, l) => n + l.length, 0) > before) got.n = (got.n || 0) + 1;
      if (got.n >= 3) got.done = 1;
      c.load(c.START); moves.forEach(m => c.make(m));
    }
  }
}
}

function write() {
  const all = Object.entries(out).flatMap(([theme, l]) => l.map(p => ({ theme, fen: p.fen, line: p.line })));
  fs.writeFileSync(path.join(__dirname, '../js/puzzles.js'),
    '// Automatisch erzeugt mit tools/generate-puzzles.js\nconst PUZZLES = [\n' + all.map(p => '  ' + JSON.stringify(p)).join(',\n') +
    '\n];\nif (typeof module !== \'undefined\') module.exports = PUZZLES;\n');
  console.log(Object.entries(out).map(([k, l]) => k + ': ' + l.length).join(', '));
}

if (worker) { hunt(); process.send(out, () => process.exit()); }
else {
  const n = Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2))); // halbe Leistung, der Rechner bleibt benutzbar
  Promise.all(Array.from({ length: n }, (_, i) => new Promise((yes, no) => {
    let got; const p = fork(__filename, [SECONDS, i + 1]);
    p.on('message', m => got = m).on('close', () => got ? yes(got) : no(new Error('Prozess ' + (i + 1) + ' ohne Ergebnis')));
  }))).then(parts => {
    old.forEach(p => add(p.theme, p.fen, p.line));
    for (const p of parts) for (const [k, l] of Object.entries(p)) for (const z of l) if (out[k].length < WANT[k]) add(k, z.fen, z.line, z.easy);
    write();
  });
}
