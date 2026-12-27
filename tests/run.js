/* node tests/run.js        – alle Teile gleichzeitig
 * node tests/run.js regeln – nur ein Teil (regeln, lektionen, taktik, inhalte, coach) */
const PARTS = ['regeln', 'lektionen', 'taktik', 'inhalte', 'coach'], part = process.argv[2];
if (!part) {
  const { spawn } = require('child_process');
  Promise.all(PARTS.map(p => new Promise(res => spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('close', res))))
    .then(codes => process.exit(codes.some(Boolean) ? 1 : 0));
} else {
const c = require('../js/engine.js')(), LESSONS = require('../js/lessons.js'), Coach = require('../js/coach.js');
const PUZZLES = part === 'inhalte' ? require('../js/puzzles.js') : [], BOOK = require('../js/openings.js');
let bad = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { bad++; console.error('FEHLER', msg); } };

if (part === 'regeln') {
// Zuggenerator gegen bekannte Referenzwerte
for (const [fen, d, want] of [
  [c.START, 4, 197281], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333]]) {
  c.load(fen); ok(c.perft(d) === want, 'perft ' + fen); ok(c.fen() === fen, 'fen ' + fen);
}
}
const play = (...ms) => ms.forEach(u => { const m = c.parse(u); ok(m, 'illegal ' + u + ' in ' + c.fen()); if (m) c.make(m); });

if (part === 'regeln') {
// Partieende
c.load(c.START); play('f2f3', 'e7e5', 'g2g4', 'd8h4'); ok(c.result().type === 'checkmate' && c.result().winner === 1, 'Narrenmatt');
c.load(c.START); play('g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'); ok(c.result().type === 'repetition', 'Wiederholung');
c.load('7k/5Q2/8/8/8/8/8/K7 b - - 0 1'); ok(c.result().type === 'stalemate', 'Patt');
c.load('4k3/8/8/8/8/8/8/3NK3 w - - 0 1'); ok(c.result().type === 'material', 'Material');
c.load('4k3/8/8/8/8/8/R7/R3K3 w - - 0 1'); ok(c.san(c.parse('a2b2')) === 'Rb2', 'SAN');
c.load('4k3/8/8/8/8/R7/8/R3K3 w - - 0 1'); ok(c.san(c.parse('a1a2')) === 'R1a2', 'SAN eindeutig');

}
// Lektionen
const heavy = l => ['Taktik', 'Endspiel'].includes(l.group);
const isMate = () => c.result() && c.result().type === 'checkmate';
for (const l of LESSONS.filter(l => part === (heavy(l) ? 'taktik' : 'lektionen'))) l.steps.forEach((s, i) => {
  const id = l.id + '#' + (i + 1); c.load(s.fen);
  ok(s.text, id + ' Text');
  for (const u of s.accept || []) { ok(c.parse(u), id + ' ' + u); }
  if (s.any) ok(c.legal().length > 0 && c.legal().length < 5, id + ' any');
  if (s.mate) ok(c.legal().some(m => c.san(m).endsWith('#')), id + ' kein Matt');
  if (s.kind === 'line') { play(...s.line); ok(s.tips.length === Math.ceil(s.line.length / 2), id + ' Tipps'); if (['grundreihe', 'treppe'].includes(l.id)) ok(isMate(), id + ' endet nicht matt'); }
  if (s.kind === 'play') ok(c.analyze({ time: 300 }).lines[0].score > 500 || l.id === 'bauernendspiel', id + ' nicht gewonnen');
  if (['Taktik', 'Endspiel'].includes(l.group) || l.id === 'werte' || l.id === 'schaefer') { // Lösung muss auch objektiv gut sein
    const sol = s.accept || (s.line && [s.line[0]]);
    if (sol) {
      c.load(s.fen); const r = c.analyze({ depth: 7, time: 4000, all: true });
      for (const u of sol) { const e = r.lines.find(x => c.uci(x.move) === u); const loss = Coach.classify(r.lines[0].score, e.score).loss; ok(loss < 10, `${id} ${u} verliert ${loss.toFixed(1)}% gegen ${c.uci(r.lines[0].move)}`); }
    }
  }
  // Sterne: jeder Stern ist einsammelbar
  if (s.kind === 'stars' || s.kind === 'take') {
    let st = c.pieces(0)[0]; if (s.piece) st = c.pieces(0).find(p => p.type === 2);
    const goals = (s.stars || c.pieces(1).map(p => c.name(p.sq))).slice(), seen = new Set(), q = [s.fen];
    while (q.length && seen.size < 3000 && goals.length) {
      c.load(q.shift());
      for (const m of c.legal()) { const g = goals.indexOf(c.name(c.to(m))); if (g >= 0) goals.splice(g, 1); c.make(m); const f = c.fen().replace(/ b .*/, ' w - - 0 1'); c.undo(); if (!seen.has(f)) { seen.add(f); q.push(f); } }
    }
    ok(!goals.length, id + ' unerreichbar ' + goals);
  }
});

// Puzzles
if (part === 'inhalte') {
ok(PUZZLES.length >= 60, 'zu wenige Puzzles: ' + PUZZLES.length);
for (const p of PUZZLES) { c.load(p.fen); play(...p.line); if (p.theme !== 'win') ok(isMate(), 'kein Matt ' + p.fen); }

// Eröffnungen
for (const [line, name] of BOOK) { c.load(c.START); for (const s of line.split(' ')) { const m = c.legal().find(x => c.san(x) === s); ok(m, name + ' ' + s); if (m) c.make(m); } }

}
// Coach
if (part === 'coach') {
const judge = (fen, u) => {
  c.load(fen); const best = c.analyze({ time: 300, depth: 8 }), m = c.parse(u), before = c.fen();
  const pl = c.analyze({ depth: best.depth, time: 2000, moves: [m] });
  const r = Coach.judge(c, { best: best.lines[0], played: pl.lines[0] }, [], ''); ok(c.fen() === before, 'Coach verändert Brett'); return r;
};
let r = judge('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1g4'); console.log(r.label, '|', r.text, '|', r.better);
r = judge('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'g8f6'); console.log(r.label, '|', r.text, '|', r.better); ok(r.label === 'blunder', 'Schäfermatt nicht erkannt');
r = judge('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'd1h5'); console.log(r.label, '|', r.text, '|', r.better);
r = judge('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'f1a6'); console.log(r.label, '|', r.text, '|', r.better); ok(r.bad, 'La6');
c.load('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'); console.log(Coach.threats(c, 1).text);
r = judge('k7/8/2K5/8/8/8/8/1Q6 w - - 0 1', 'b1b6'); console.log(r.label, '|', r.text); ok(/Patt/.test(r.text), 'Patt erklären');
}
console.log(`${part}: ${n - bad}/${n} Prüfungen bestanden`);
process.exit(bad ? 1 : 0);
}
