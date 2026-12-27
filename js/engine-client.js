/* Startet die Engine in einem Web Worker, damit die Oberfläche flüssig bleibt.
 * Der Worker entsteht aus dem Quelltext von createChess: so läuft die App auch per Doppelklick (file://). */
function engineWorker(createChess) {
  const c = createChess();
  //          Tiefe, Rauschen, Anteil Zufallszüge, Zeit
  const LEVELS = [null, [1, 260, .18, 300], [2, 170, .06, 400], [2, 70, 0, 400], [3, 35, 0, 700], [5, 12, 0, 1200], null];
  const run = {
    best: o => { const r = c.analyze({ time: o.time || 700, depth: o.depth || 20 }); return { depth: r.depth, line: r.lines[0] }; },
    judge: o => {
      const m = c.parse(o.played);
      let best = c.analyze({ time: 450, depth: 12 });
      if (best.lines[0].move === m) return { best: best.lines[0], played: best.lines[0], depth: best.depth };
      const pl = c.analyze({ moves: [m], depth: best.depth, time: 1500 });
      if (pl.depth < best.depth) best = c.analyze({ depth: pl.depth, time: 1500 });
      return { best: best.lines[0], played: pl.lines[0], depth: pl.depth };
    },
    bot: o => {
      const L = LEVELS[o.level];
      if (!L) return { move: c.analyze({ time: 1200 }).lines[0].move };
      if (Math.random() < L[2]) { const l = c.legal(); return { move: l[Math.floor(Math.random() * l.length)] }; }
      const lines = c.analyze({ depth: L[0], time: L[3], all: true }).lines;
      return { move: lines.map(l => [l.score + Math.random() * L[1], l.move]).sort((a, b) => b[0] - a[0])[0][1] };
    }
  };
  onmessage = e => {
    const { id, cmd, fen, moves, opt } = e.data;
    try {
      c.load(fen);
      for (const u of moves) c.make(c.parse(u));
      postMessage({ id, res: run[cmd](opt) });
    } catch (err) { postMessage({ id, err: String(err) }); }
  };
}

const Engine = (() => {
  const src = `(${engineWorker})(${createChess})`;
  const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  const open = new Map(); let next = 1;
  w.onmessage = e => {
    const p = open.get(e.data.id); open.delete(e.data.id);
    if (e.data.err) p.no(new Error(e.data.err)); else p.yes(e.data.res);
  };
  w.onerror = e => { for (const p of open.values()) p.no(new Error(e.message)); open.clear(); };
  return { ask: (cmd, fen, moves, opt = {}) => new Promise((yes, no) => { const id = next++; open.set(id, { yes, no }); w.postMessage({ id, cmd, fen, moves, opt }); }) };
})();
