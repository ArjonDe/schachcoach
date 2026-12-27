/* Oberfläche: Lernen, Spielen, Puzzles */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('schachcoach.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('schachcoach.' + k, JSON.stringify(v)); } catch { /* privater Modus: ohne Speichern weiter */ } }
  };
  const set = { theme: 'gruen', coach: true, stop: true, warn: true, evalbar: true, sound: true, speech: false, ...store.get('settings', {}) };
  const done = store.get('lessons', {}), solved = store.get('puzzles', { ids: {}, streak: 0, best: 0 });
  const chess = createChess(), aux = createChess(); // Hauptbrett und Rechenbrett
  const G = { start: chess.START, moves: [], sans: [], notes: {}, evals: {}, color: 0, level: 0, view: null, over: null, token: 0, hint: 0, paused: false, active: false, lesson: null };
  const setup = { level: store.get('level', 1), color: 'w' };
  let mode = 'play', panelHTML = '';

  const BOTS = [
    { name: 'Zu zweit', sub: 'Abwechselnd an einem Gerät', pic: 'bK', bg: '#7a746b' },
    { name: 'Paula Bauer', sub: 'Ganz neu am Brett', pic: 'wP', bg: '#6f9a54' },
    { name: 'Sven Springer', sub: 'Anfänger, übersieht noch viel', pic: 'wN', bg: '#4d8f86' },
    { name: 'Lena Läufer', sub: 'Kennt die Grundlagen', pic: 'wB', bg: '#4b7fae' },
    { name: 'Timo Turm', sub: 'Spielt solide', pic: 'wR', bg: '#7d67ad' },
    { name: 'Dora Dame', sub: 'Erfahren und taktisch stark', pic: 'wQ', bg: '#b06493' },
    { name: 'Konrad König', sub: 'Volle Stärke', pic: 'wK', bg: '#b0573f' }
  ];
  const ava = (pic, bg) => `<span class="ava" style="background:${bg}">${PIECE_SVG[pic]}</span>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- Ton und Sprache ----------
  let audio;
  function sound(kind) {
    if (!set.sound) return;
    try {
      audio = audio || new AudioContext();
      const tones = { move: [[220, .05]], capture: [[150, .08]], check: [[520, .08], [660, .1]], good: [[523, .09], [659, .09], [784, .16]], bad: [[200, .12], [150, .16]] }[kind];
      let t = audio.currentTime;
      for (const [f, d] of tones) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); t += d;
      }
    } catch { /* Ton nicht verfügbar */ }
  }
  let spoken = '';
  function speak(text) {
    if (!set.speech || !window.speechSynthesis || text === spoken) return;
    spoken = text; speechSynthesis.cancel();
    const words = { S: 'Springer ', L: 'Läufer ', T: 'Turm ', D: 'Dame ', K: 'König ' };
    const u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, ' ').replace(/\b([SLTDK])([a-h]?[1-8]?x?[a-h][1-8])/g, (_, p, r) => words[p] + r).replace(/x(?=[a-h][1-8])/g, ' schlägt ').replace(/O-O-O/g, 'lange Rochade').replace(/O-O/g, 'kurze Rochade').replace(/[+#]/g, ''));
    u.lang = 'de-DE'; speechSynthesis.speak(u);
  }

  // ---------- Gemeinsame Bausteine ----------
  const coachBox = (html, extra = '') => { speak(html); return `<div class="coach"><div class="face">${PIECE_SVG.wN}</div><div class="bubble" aria-live="polite">${html}</div></div>${extra}`; };
  const act = (name, text, cls = '', attr = '') => `<button class="btn ${cls}" data-act="${name}" ${attr}>${text}</button>`;
  const panel = html => { if (html !== panelHTML) { $('#panel').innerHTML = panelHTML = html; } };

  let actions = {};
  $('#panel').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && actions[b.dataset.act]) actions[b.dataset.act](b.dataset.arg); });

  let ctl = { targets: () => [], onMove() {}, onSquare() {} };
  const board = new Board($('#board'), { targets: s => ctl.targets(s), onMove: (a, b) => ctl.onMove(a, b), onSquare: s => ctl.onSquare && ctl.onSquare(s) });
  const targetsOf = s => { const n = chess.sq(s); return [...new Set(chess.legal().filter(m => chess.from(m) === n).map(m => chess.name(chess.to(m))))]; };

  async function chooseMove(a, b) {
    const ms = chess.legal().filter(m => chess.name(chess.from(m)) === a && chess.name(chess.to(m)) === b);
    if (ms.length < 2) return ms[0];
    const dlg = $('#promo'), col = 'wb'[chess.side];
    $('.promo-row').innerHTML = ms.map(m => `<button value="${chess.promo(m)}" aria-label="${PIECE_WORDS[PIECE_CODES[chess.promo(m)]]}">${PIECE_SVG[col + PIECE_CODES[chess.promo(m)]]}</button>`).join('');
    dlg.showModal();
    return new Promise(res => {
      $$('.promo-row button').forEach(x => x.onclick = () => { dlg.close(); res(ms.find(m => String(chess.promo(m)) === x.value)); });
      dlg.onclose = () => res(0); // Abbruch mit Escape
    });
  }
  const checkSq = c => c.inCheck() ? c.name(c.king(c.side)) : null;
  const loadAux = n => { aux.load(G.start); for (const u of G.moves.slice(0, n)) aux.make(aux.parse(u)); return aux; };

  function players(top, bottom) { $('#player-top').innerHTML = top; $('#player-bottom').innerHTML = bottom; }

  // ---------- Spielen ----------
  const twoPlayer = () => G.level === 0;
  const ply = () => G.view ?? G.moves.length;
  const myTurn = () => twoPlayer() || chess.side === G.color;

  function openingName(n = G.sans.length) {
    if (G.start !== chess.START) return '';
    for (let i = Math.min(n, 10); i > 0; i--) { const o = OPENING_BOOK.get(G.sans.slice(0, i).join(' ')); if (o) return o; }
    return '';
  }
  const bookAt = n => G.start === chess.START && OPENING_BOOK.get(G.sans.slice(0, n).join(' ')) || '';

  function saveGame() { store.set('game', G.active ? { start: G.start, moves: G.moves, color: G.color, level: G.level, notes: G.notes, evals: G.evals, resigned: G.resigned, lesson: G.lesson } : null); }
  function restore() {
    const s = store.get('game'); if (!s) return;
    try {
      Object.assign(G, { ...s, sans: [], active: true, view: null, paused: false });
      chess.load(G.start);
      for (const u of G.moves) { const m = chess.parse(u); if (!m) throw 0; G.sans.push(chess.san(m)); chess.make(m); }
      G.over = G.resigned ? { type: 'resign', winner: G.color ^ 1 } : chess.result();
      G.msg = { text: 'Willkommen zurück! Deine Partie geht genau hier weiter.' };
    } catch { G.active = false; G.moves = []; G.sans = []; }
  }

  function newGame(level, color, start = chess.START, lesson = null) {
    Object.assign(G, { start, moves: [], sans: [], notes: {}, evals: {}, color, level, view: null, over: null, resigned: false, token: G.token + 1, hint: 0, paused: false, active: true, lesson, flip: color === 1 });
    chess.load(start);
    G.msg = { text: twoPlayer() ? 'Viel Spaß zu zweit! Nach der Partie könnt ihr eure Züge analysieren.' : lesson ? 'Zeig, was du gelernt hast! Setze den Computer matt.' : color ? 'Du spielst Schwarz. Weiß beginnt. Achte auf das Zentrum!' : 'Du spielst Weiß und beginnst. Ein guter Start ist der Bauer nach e4 oder d4. Wenn du nicht weiterweißt, frag mich nach einem Tipp.' };
    saveGame(); renderPlay();
    if (!myTurn()) botMove();
  }

  function applyMove(m) {
    const san = chess.san(m);
    G.moves.push(chess.uci(m)); G.sans.push(san); chess.make(m);
    G.token++; G.view = null; G.hint = 0; G.paused = false; G.marks = null;
    G.over = chess.result();
    sound(/[+#]/.test(san) ? 'check' : san.includes('x') ? 'capture' : 'move');
    saveGame();
  }

  async function userMove(a, b) {
    const tok = G.token, m = await chooseMove(a, b);
    if (!m || tok !== G.token) { board.paint(); return; }
    applyMove(m);
    if (twoPlayer()) { G.msg = { text: `${chess.side ? 'Schwarz' : 'Weiß'} ist am Zug.` }; renderPlay(); return; }
    const n = G.moves.length, t = G.token;
    if (set.coach) {
      G.msg = { text: 'Ich schaue mir deinen Zug an …', quiet: true }; G.busy = 'judge'; renderPlay();
      try { await judgePly(n); } catch (e) { console.error(e); }
      if (t !== G.token) return;
      G.busy = null;
      const note = G.notes[n]; G.msg = note ? { note } : { text: 'Dein Zug ist gespielt.' };
      saveGame();
      if (note && set.stop && !G.over && (note.label === 'mistake' || note.label === 'blunder')) { G.paused = true; sound('bad'); renderPlay(); return; }
    } else G.msg = { text: 'Der Coach schaut still zu. Du kannst ihn jederzeit um einen Tipp bitten.' };
    renderPlay();
    if (!G.over) botMove();
  }

  /** Bewertet Halbzug n (1-basiert) und merkt sich Notiz und Bewertung. */
  async function judgePly(n) {
    if (G.notes[n]) return;
    const start = G.start, before = G.moves.slice(0, n - 1), played = G.moves[n - 1];
    const j = await Engine.ask('judge', start, before, { played });
    if (start !== G.start || G.moves[n - 1] !== played || before.some((u, i) => G.moves[i] !== u)) return;
    const c = loadAux(n - 1), sg = c.side ? -1 : 1;
    G.evals[n - 1] = sg * j.best.score; G.evals[n] = sg * j.played.score;
    const note = Coach.judge(c, j, before, bookAt(n));
    note.betterMove = c.uci(j.best.move);
    G.notes[n] = note;
  }

  async function botMove() {
    const t = G.token; G.busy = 'bot'; renderPlay();
    const wait = new Promise(r => setTimeout(r, 600));
    let r;
    try { [r] = await Promise.all([Engine.ask('bot', G.start, G.moves, { level: G.level }), wait]); }
    catch (e) { console.error(e); if (t === G.token) { G.busy = null; G.msg = { text: 'Der Computer konnte nicht ziehen. Nimm deinen Zug zurück und versuche es noch einmal.' }; renderPlay(); } return; }
    if (t !== G.token) return;
    const keep = G.msg; G.busy = null;
    applyMove(r.move);
    G.msg = keep && keep.note ? { note: keep.note } : set.coach && G.moves.length > 1 ? {} : keep || {};
    if (!G.over && set.coach && set.warn) {
      const th = Coach.threats(chess, G.color);
      if (th.text) { G.msg.warn = th.text; G.marks = { arrows: th.serious ? th.arrows : [] }; }
      else {
        const prey = Coach.hanging(chess, G.color ^ 1).filter(h => h.gain >= 200);
        if (prey.length) G.msg.warn = 'Schau genau hin: Dein Gegner hat etwas nicht gut genug geschützt.';
      }
    }
    renderPlay();
  }

  function takeBack() {
    if (!G.moves.length) return;
    G.token++; G.busy = null;
    const pop = () => { const n = G.moves.length; G.moves.pop(); G.sans.pop(); delete G.notes[n]; delete G.evals[n]; chess.undo(); };
    G.resigned = false;
    pop();
    if (!twoPlayer()) while (G.moves.length && chess.side !== G.color) pop();
    Object.assign(G, { over: null, paused: false, view: null, hint: 0, marks: null, msg: { text: 'Kein Problem, neuer Versuch. Schau dir die Stellung in Ruhe an: Was greift der Gegner an? Was ist ungeschützt?' } });
    saveGame(); renderPlay();
    if (!myTurn()) botMove();
  }

  async function askCoach(kind) {
    if (G.over || !myTurn() || G.busy) return;
    G.view = null;
    const me = chess.side, t = G.token;
    if (kind === 'threat') {
      const th = Coach.threats(chess, me);
      G.msg = { text: th.text || 'Im Moment sehe ich keine direkte Drohung. Nutze die Zeit, um deine Figuren zu verbessern.' }; G.marks = { arrows: th.arrows };
      return renderPlay();
    }
    if (!G.cache || G.cache.t !== t) {
      G.msg = { text: 'Einen Moment, ich denke nach …', quiet: true }; G.busy = 'ask'; renderPlay();
      let r; try { r = await Engine.ask('best', G.start, G.moves, { time: 900 }); } catch (e) { console.error(e); }
      if (t !== G.token) return;
      G.busy = null;
      if (!r) { G.msg = { text: 'Das hat nicht geklappt. Frag mich bitte noch einmal.' }; return renderPlay(); }
      G.cache = { t, line: r.line };
    }
    const { line } = G.cache;
    if (kind === 'assess') { G.msg = { text: Coach.assess(chess, me, line.score) }; G.evals[G.moves.length] = me ? -line.score : line.score; }
    else { G.hint = Math.min(3, G.hint + 1); const h = Coach.hint(chess, line.move, G.hint); G.msg = { text: h.text }; G.marks = h; }
    renderPlay();
  }

  function caps(c, color) { // geschlagene Figuren, die color gewonnen hat
    const full = [0, 8, 2, 2, 2, 1], have = [0, 0, 0, 0, 0, 0], val = [0, 0], P = [0, 1, 3, 3, 5, 9, 0];
    for (const p of c.pieces()) { val[p.color] += P[p.type]; if (p.color !== color && p.type < 6) have[p.type]++; }
    if (G.start !== chess.START) return '';
    const d = val[color] - val[color ^ 1]; let s = '';
    for (let t = 1; t < 6; t++) s += `<span>${PIECE_SVG['wb'[color ^ 1] + PIECE_CODES[t]]}</span>`.repeat(Math.max(0, full[t] - have[t]));
    return `<div class="caps">${s}${d > 0 ? `<b>+${d}</b>` : ''}</div>`;
  }

  function resultText() {
    const o = G.over, w = o.winner;
    const why = { checkmate: 'durch Schachmatt', resign: 'durch Aufgabe', stalemate: 'Patt: kein erlaubter Zug mehr', material: 'zu wenig Material zum Mattsetzen', fifty: '50-Züge-Regel', repetition: 'dreimalige Stellungswiederholung' }[o.type];
    if (w < 0) return ['Remis', why];
    return [twoPlayer() ? (w ? 'Schwarz gewinnt!' : 'Weiß gewinnt!') : w === G.color ? 'Du hast gewonnen!' : 'Diesmal hat der Computer gewonnen', why];
  }

  function noteHTML(n) {
    const L = Coach.LABELS[n.label];
    return `<div class="verdict"><span class="chip ${L.tone}">${L.icon}</span>${Coach.german(n.san)}: ${L.name}</div><div>${esc(n.text)}</div>`;
  }

  function renderPlay() {
    if (mode !== 'play') return;
    if (!G.active) return renderSetup();
    const n = ply(), live = G.view === null, c = live ? chess : loadAux(n);
    const note = G.notes[n], lastU = G.moves[n - 1];
    const st = { last: lastU ? [lastU.slice(0, 2), lastU.slice(2, 4)] : [], check: checkSq(c), arrows: [], marks: [] };
    if (note) { const L = Coach.LABELS[note.label]; st.badge = { sq: lastU.slice(2, 4), icon: L.icon, tone: L.tone }; }
    if (live) {
      if (G.marks) { st.arrows = G.marks.arrows || []; st.marks = G.marks.marks || []; }
      if (G.paused && note) st.arrows = note.arrows.filter(a => a[2] === 'bad');
    } else {
      if (note) st.arrows = note.arrows.filter(a => a[2] === 'bad');
      if (G.showBetter === n) { const u = G.notes[n + 1] && G.notes[n + 1].betterMove; if (u) st.arrows = [[u.slice(0, 2), u.slice(2, 4), 'good']]; }
    }
    board.flip(!!G.flip); board.set(positionOf(c), st);

    // Spielerleisten
    const bot = BOTS[G.level], who = col => {
      const mine = !twoPlayer() && col === G.color;
      const label = twoPlayer() ? ava(col ? 'bK' : 'wK', '#7a746b') + `<b>${col ? 'Schwarz' : 'Weiß'}</b>` : mine ? ava(col ? 'bP' : 'wP', '#6d685f') + '<b>Du</b>' : ava(bot.pic, bot.bg) + `<b>${bot.name}</b>`;
      return label + caps(c, col) + (!mine && G.busy === 'bot' ? '<span class="thinking">denkt nach …</span>' : '');
    };
    const up = G.flip ? 0 : 1; players(who(up), who(up ^ 1));

    // Bewertungsbalken
    let ev; for (let i = n; i >= 0 && ev === undefined; i--) ev = G.evals[i];
    evalBar(set.evalbar && (set.coach || G.over) && !twoPlayer() || (twoPlayer() && G.over && ev !== undefined && set.evalbar) ? ev || 0 : null);

    // Coach
    let html = '', extra = '';
    if (!live) {
      html = note ? noteHTML(note) + (note.better ? `<div>${esc(note.better)}</div>` : '') : `<div>${n ? `${Math.ceil(n / 2)}. Zug: ${Coach.german(G.sans[n - 1])}` : 'Die Ausgangsstellung.'}</div>`;
      if (G.showBetter === n && G.notes[n + 1]) html = `<div>${esc(G.notes[n + 1].better)}</div>`;
      extra = `<div class="btns">${note && note.bad ? act('better', 'Besseren Zug zeigen') : ''}${act('last', 'Zur aktuellen Stellung')}</div>`;
    } else {
      const m = G.msg || {};
      if (m.note) html = noteHTML(m.note) + (m.note.better && !(G.paused) ? `<div>${esc(m.note.better)}</div>` : '');
      if (m.text) html += `<div>${esc(m.text)}</div>`;
      if (m.warn) html += `<div class="${html ? 'warn' : ''}">${esc(m.warn)}</div>`;
      if (!html) html = `<div>${G.sans.length ? `Dein Gegner hat ${Coach.german(G.sans[G.sans.length - 1])} gespielt. ` : ''}Du bist am Zug.</div>`;
      if (G.paused) extra = `<div class="btns fill">${act('retry', 'Nochmal versuchen', 'primary')}${act('goon', 'Weiterspielen')}</div>`;
    }
    const off = G.busy || G.paused || !myTurn() ? 'disabled' : '';
    let mid = '';
    if (G.over) mid = overHTML();
    else if (!G.paused && live) mid = `<div class="btns fill">${act('hint', G.hint && G.hint < 3 ? 'Mehr Tipp' : 'Tipp', 'primary', off)}${act('threat', 'Was droht?', '', off)}${act('assess', 'Wie stehe ich?', '', off)}</div>`;

    // Zugliste
    let list = ''; const odd = G.start.split(' ')[1] === 'b' ? 1 : 0;
    G.sans.forEach((s, i) => {
      const k = i + odd;
      if (k % 2 === 0 || i === 0) list += `<span>${(k >> 1) + 1}.</span>` + (i === 0 && odd ? '<span>…</span>' : '');
      const x = G.notes[i + 1], L = x && Coach.LABELS[x.label];
      list += `<button data-act="goto" data-arg="${i + 1}" class="${i + 1 === n ? 'on' : ''}">${Coach.german(s)}${L && !['good', 'excellent'].includes(x.label) ? `<span class="chip ${L.tone}" title="${L.name}">${L.icon}</span>` : ''}</button>`;
    });
    const op = openingName(n);
    panel(coachBox(html, extra) + mid + (op ? `<div class="opening">Eröffnung: ${op}</div>` : '') +
      `<div class="moves" aria-label="Züge">${list || '<span style="grid-column:1/-1">Noch keine Züge</span>'}</div>` +
      `<div class="nav-moves">${act('first', '⏮', '', 'aria-label="Zum Anfang"')}${act('prev', '◀', '', 'aria-label="Zug zurückblättern"')}${act('next', '▶', '', 'aria-label="Zug vorblättern"')}${act('last', '⏭', '', 'aria-label="Zum Ende"')}</div>` +
      `<div class="btns fill">${act('undo', 'Zurücknehmen', '', G.moves.length ? '' : 'disabled')}${act('flip', 'Drehen')}${G.over ? '' : twoPlayer() ? act('new', 'Beenden') : act('resign', G.sure ? 'Wirklich?' : 'Aufgeben')}</div>`);
    const on = $('.moves .on'), box = $('.moves'); if (on) box.scrollTop = on.offsetTop - box.offsetTop - box.clientHeight / 2;
  }

  function evalBar(ev) {
    const el = $('#evalbar'); el.hidden = ev === null; if (ev === null) return;
    const mate = Coach.isMate(ev);
    el.firstChild.style.height = (mate ? (ev > 0 ? 100 : 0) : Math.max(4, Math.min(96, Coach.win(ev)))) + '%';
    el.lastChild.textContent = mate ? 'M' + Coach.mateIn(ev) : (Math.abs(ev) / 100).toFixed(1).replace('.', ',');
    el.classList.toggle('flip', board.flipped); el.classList.toggle('neg', ev < 0);
  }

  function overHTML() {
    const [head, why] = resultText();
    const cols = twoPlayer() ? [0, 1] : [G.color], odd = G.start.split(' ')[1] === 'b' ? 1 : 0;
    const of = col => G.moves.map((_, i) => i + 1).filter(i => (i - 1 + odd) % 2 === col);
    const missing = cols.flatMap(of).filter(i => !G.notes[i]);
    let body = '';
    if (G.busy === 'review') body = `<div class="muted">Analyse läuft: noch ${missing.length} Züge …</div>`;
    else if (missing.length) body = act('review', 'Partie analysieren', 'primary');
    else body = cols.map(col => {
      const ns = of(col).map(i => G.notes[i]); if (!ns.length) return '';
      const acc = ns.reduce((s, x) => s + Coach.accuracy(x.loss), 0) / ns.length, cnt = {};
      ns.forEach(x => cnt[x.label] = (cnt[x.label] || 0) + 1);
      return `<div>${twoPlayer() ? `<b>${col ? 'Schwarz' : 'Weiß'}</b>` : ''}<div class="score">${acc.toFixed(0)} %</div><div class="muted">Genauigkeit</div></div><div class="stats">` +
        Object.entries(Coach.LABELS).filter(([k]) => cnt[k]).map(([k, L]) => `<span class="chip ${L.tone}">${L.icon}</span><span>${L.name}</span><b>${cnt[k]}</b>`).join('') + '</div>';
    }).join('') + (Object.values(G.notes).some(x => x.bad) ? act('errors', 'Fehler ansehen') : '');
    return `<div class="box"><div><h2>${head}</h2><div class="muted">${why}</div></div>${body}<div class="btns fill">${G.lesson ? act('lesson', 'Zurück zur Lektion', 'primary') : ''}${act('again', 'Nochmal spielen', G.lesson ? '' : 'primary')}${act('new', 'Anderer Gegner')}</div></div>`;
  }

  async function review() {
    const tok = G.token, odd = G.start.split(' ')[1] === 'b' ? 1 : 0; G.busy = 'review'; renderPlay();
    for (let i = 1; i <= G.moves.length; i++) {
      if (!twoPlayer() && (i - 1 + odd) % 2 !== G.color) continue;
      try { await judgePly(i); } catch (e) { console.error(e); break; }
      if (tok !== G.token) return;
      renderPlay();
    }
    G.busy = null; saveGame(); renderPlay();
  }

  const goTo = n => { G.showBetter = null; n = Math.max(0, Math.min(G.moves.length, n)); G.view = n === G.moves.length ? null : n; renderPlay(); };
  const playActions = {
    hint: () => askCoach('hint'), threat: () => askCoach('threat'), assess: () => askCoach('assess'),
    retry: takeBack, undo: takeBack, goon() { G.paused = false; renderPlay(); botMove(); },
    goto: a => goTo(+a), first: () => goTo(0), prev: () => goTo(ply() - 1), next: () => goTo(ply() + 1), last: () => goTo(G.moves.length),
    flip() { G.flip = !G.flip; renderPlay(); },
    resign() {
      if (!G.sure) { G.sure = true; setTimeout(() => { if (G.sure) { G.sure = false; renderPlay(); } }, 3000); return renderPlay(); }
      Object.assign(G, { sure: false, token: G.token + 1, busy: null, paused: false, resigned: true, over: { type: 'resign', winner: G.color ^ 1 }, msg: { text: 'Kopf hoch! Aus jeder Partie lernst du etwas. Schau dir deine Fehler in Ruhe an.' } });
      saveGame(); renderPlay();
    },
    new() { G.token++; G.busy = null; G.active = false; saveGame(); renderPlay(); },
    again: () => newGame(G.level, G.lesson || twoPlayer() ? G.color : G.color ^ 1, G.start, G.lesson),
    review,
    better() { const n = ply(); G.view = n - 1; G.showBetter = n - 1; renderPlay(); },
    errors() { const all = Object.keys(G.notes).map(Number).filter(i => G.notes[i].bad).sort((a, b) => a - b); goTo(all.find(i => i > (G.view ?? 0)) || all[0]); if (G.view === null) renderPlay(); },
    lesson() { location.hash = 'lektion/' + G.lesson.id + '/' + G.lesson.step; }
  };

  function renderSetup() {
    board.flip(setup.color === 'b'); chess.load(chess.START); board.set(positionOf(chess)); evalBar(null); players('', '');
    panel(`<h2>Neue Partie</h2><div class="bots">${BOTS.map((b, i) => [i, b]).slice(1).concat([[0, BOTS[0]]]).map(([i, b]) => `<button class="bot" data-act="bot" data-arg="${i}" aria-pressed="${i === setup.level}">${ava(b.pic, b.bg)}<span><b>${b.name}</b><small>${b.sub}</small></span></button>`).join('')}</div>` +
      (setup.level ? `<div class="seg" role="group" aria-label="Deine Farbe">${[['w', 'Weiß'], ['r', 'Zufall'], ['b', 'Schwarz']].map(([k, t]) => `<button data-act="color" data-arg="${k}" aria-pressed="${setup.color === k}">${t}</button>`).join('')}</div>` : '') +
      act('start', 'Partie starten', 'primary big'));
  }
  const setupActions = {
    bot(a) { setup.level = +a; store.set('level', +a); renderSetup(); }, color(a) { setup.color = a; renderSetup(); },
    start() { newGame(setup.level, !setup.level || setup.color === 'w' ? 0 : setup.color === 'b' ? 1 : Math.random() < .5 ? 0 : 1); }
  };

  function enterPlay() {
    mode = 'play'; actions = { ...playActions, ...setupActions };
    ctl = {
      targets: s => G.active && !G.over && !G.paused && !G.busy && G.view === null && myTurn() ? targetsOf(s) : [],
      onMove: userMove
    };
    if (G.active) { // Hauptbrett kann inzwischen von Lektionen benutzt worden sein
      chess.load(G.start); G.moves.forEach(u => chess.make(chess.parse(u)));
      G.token++; G.busy = null;
    }
    renderPlay();
    if (G.active && !G.over && !G.paused && !myTurn()) botMove();
  }

  // ---------- Lernen ----------
  function renderLearn() {
    const total = LESSONS.length, n = LESSONS.filter(l => done[l.id]).length, next = LESSONS.find(l => !done[l.id]);
    const groups = [...new Set(LESSONS.map(l => l.group))];
    const card = l => `<a class="card" href="#lektion/${l.id}"><span class="pic">${PIECE_SVG[l.icon]}</span><div><b>${l.title}</b><small>${l.sub}</small></div><span class="tick ${done[l.id] ? 'on' : ''}" aria-label="${done[l.id] ? 'erledigt' : 'offen'}">${done[l.id] ? '✓' : ''}</span></a>`;
    $('#view-lernen').innerHTML = `<h1>Schach lernen</h1><div class="hero"><span class="pic">${PIECE_SVG.wN}</span><div>` +
      (next ? `<h2>${n ? 'Weiter geht’s' : 'Los geht’s'}: ${next.title}</h2><p class="muted">${n} von ${total} Lektionen geschafft</p><div class="bar"><i style="width:${n / total * 100}%"></i></div><a class="btn primary big" style="text-decoration:none" href="#lektion/${next.id}">${n ? 'Weiterlernen' : 'Erste Lektion starten'}</a>`
        : `<h2>Alle ${total} Lektionen geschafft!</h2><p class="muted">Festige dein Wissen mit Puzzles und Partien.</p><a class="btn primary big" style="text-decoration:none" href="#puzzles">Zu den Puzzles</a>`) + '</div></div>' +
      groups.map(g => { const ls = LESSONS.filter(l => l.group === g); return `<section class="group"><h2>${g}<small>${ls.filter(l => done[l.id]).length}/${ls.length}</small></h2><div class="cards">${ls.map(card).join('')}</div></section>`; }).join('');
  }

  const L = { id: 0 };
  function enterLesson(id, step) {
    const l = LESSONS.find(x => x.id === id); if (!l) { location.hash = 'lernen'; return; }
    mode = 'lesson'; L.l = l; evalBar(null); players('', '');
    actions = {
      next() { if (L.i + 1 < l.steps.length) startStep(L.i + 1); else { const n = LESSONS[LESSONS.indexOf(l) + 1]; location.hash = n ? 'lektion/' + n.id : 'lernen'; } },
      back() { if (L.i) startStep(L.i - 1); else location.hash = 'lernen'; }, reset: () => startStep(L.i),
      tip: lessonTip, play() { newGame(6, 0, L.s.fen, { id: l.id, step: L.i }); location.hash = 'spielen'; }
    };
    startStep(Math.min(+step || 0, l.steps.length - 1));
  }
  function startStep(i) {
    const s = L.l.steps[i];
    Object.assign(L, { id: L.id + 1, i, s, ok: s.kind === 'info' || s.kind === 'play', say: '', pos: 0, stars: (s.stars || []).slice(), left: (s.targets || []).slice(), wait: false, tips: 0, last: [], view: null });
    chess.load(s.fen);
    if (L.ok) finishLesson();
    ctl = {
      targets: q => !L.ok && !L.wait && ['stars', 'take', 'move', 'line'].includes(s.kind) ? targetsOf(q).filter(() => !s.piece || PIECE_CODES[chess.board[chess.sq(q)] & 7] === s.piece) : [],
      onMove: lessonMove,
      onSquare(q) {
        if (s.kind !== 'click' || L.ok) return;
        if (q === L.left[0]) { L.left.shift(); L.last = [q]; sound('move'); L.say = `<div class="ok">Richtig, das ist ${q}!</div>`; if (!L.left.length) stepDone('Du findest dich auf dem Brett zurecht.'); else renderLesson(); }
        else { L.say = `<div class="no">Das war ${q}.</div>`; renderLesson(); }
      }
    };
    board.flip(!!s.flip); renderLesson();
  }
  function finishLesson() { if (L.i === L.l.steps.length - 1 && !done[L.l.id]) { done[L.l.id] = true; store.set('lessons', done); } }
  function stepDone(text) { L.ok = true; L.wait = false; L.say = `<div class="ok">${text}</div>`; sound('good'); finishLesson(); renderLesson(); }
  function solo() { chess.load(chess.fen().replace(/ b .*/, ' w - - 0 1')); } // Weiß darf gleich wieder ziehen

  async function lessonMove(a, b) {
    const id = L.id, s = L.s, m = await chooseMove(a, b);
    if (!m || id !== L.id) { board.paint(); return; }
    const u = chess.uci(m), san = chess.san(m);
    const go = () => { chess.make(m); L.last = [a, b]; L.tips = 0; sound(san.includes('x') ? 'capture' : 'move'); };
    if (s.kind === 'stars' || s.kind === 'take') {
      go(); solo(); L.stars = L.stars.filter(x => x !== b); L.say = '';
      if (s.kind === 'stars' ? !L.stars.length : !chess.pieces(1).length) return stepDone('Super gemacht!');
      return renderLesson();
    }
    const want = s.kind === 'line' ? [s.line[L.pos]] : s.accept;
    const right = s.any || (s.mate ? san.endsWith('#') : want.includes(u)) || (s.kind === 'line' && L.pos === s.line.length - 1 && san.endsWith('#'));
    if (!right) {
      chess.make(m); const r = chess.result(); chess.undo();
      L.say = `<div class="no">${r && r.type === 'stalemate' ? 'Das wäre Patt, also nur Remis! Versuch es nochmal.' : `${Coach.german(san)} ist hier nicht der gesuchte Zug. Versuch es nochmal.`}</div>`; sound('bad'); return renderLesson();
    }
    go();
    if (s.kind !== 'line') return stepDone(san.endsWith('#') ? 'Schachmatt! Großartig!' : 'Genau richtig!');
    L.pos++;
    if (L.pos >= s.line.length) return stepDone(san.endsWith('#') ? 'Schachmatt! Großartig!' : 'Sehr gut, geschafft!');
    L.wait = true; L.say = '<div class="ok">Richtig!</div>'; renderLesson();
    setTimeout(() => {
      if (id !== L.id) return;
      const r = chess.parse(s.line[L.pos++]); L.last = [chess.name(chess.from(r)), chess.name(chess.to(r))]; chess.make(r); L.wait = false; sound('move'); renderLesson();
    }, 700);
  }
  function lessonSolution() {
    const s = L.s, u = s.kind === 'line' ? s.line[L.pos] : s.accept ? s.accept[0] : null;
    if (u) return chess.parse(u);
    return s.mate ? chess.legal().find(m => chess.san(m).endsWith('#')) : chess.legal()[0];
  }
  function lessonTip() {
    if (L.ok || L.wait) return;
    const m = lessonSolution(); L.tips = Math.min(2, L.tips + 1);
    L.say = `<div>${L.tips === 1 ? `Schau dir die Figur auf ${chess.name(chess.from(m))} an.` : `Die Lösung ist ${Coach.german(chess.san(m))}.`}</div>`; renderLesson();
  }
  function renderLesson() {
    const { l, i, s } = L, live = !L.ok && !L.wait;
    const st = { last: L.last, check: chess.king(chess.side) >= 0 ? checkSq(chess) : null, stars: L.stars, marks: s.kind === 'info' ? s.marks || [] : [], arrows: !L.last.length ? s.arrows || [] : [] };
    if (L.tips && live) { const m = lessonSolution(), f = chess.name(chess.from(m)); st.marks = [f]; if (L.tips > 1) st.arrows = [[f, chess.name(chess.to(m)), 'good']]; }
    board.set(positionOf(chess), st);
    let task = '';
    if (s.kind === 'click' && L.left.length) { const k = s.targets.length - L.left.length; task = `<div><b>Klicke auf ${s.names ? s.names[k] + ' (' + L.left[0] + ')' : L.left[0]}</b></div>`; }
    if (s.kind === 'line' && live) task = `<div><b>${esc(s.tips[L.pos / 2])}</b></div>`;
    const lastStep = i === l.steps.length - 1, can = ['move', 'line'].includes(s.kind);
    panel(`<div><div class="muted">${l.group}</div><h2>${l.title}</h2></div><div class="dots" aria-label="Schritt ${i + 1} von ${l.steps.length}">${l.steps.map((_, k) => `<i class="${k < i || (k === i && L.ok) ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>` +
      coachBox(`<div>${esc(s.text)}</div>${task}${L.say}`) + (s.kind === 'play' ? act('play', 'Gegen den Computer spielen', 'primary big') : '') + '<div class="spacer"></div>' +
      `<div class="btns">${can ? act('tip', 'Tipp', '', live ? '' : 'disabled') : ''}${s.kind === 'info' || s.kind === 'play' ? '' : act('reset', 'Neu starten')}</div>` +
      `<div class="btns fill">${act('back', 'Zurück')}${act('next', lastStep ? (LESSONS.indexOf(l) + 1 < LESSONS.length ? 'Nächste Lektion' : 'Abschließen') : 'Weiter', s.kind === 'play' ? '' : 'primary', L.ok ? '' : 'disabled')}</div>`);
  }

  // ---------- Puzzles ----------
  const THEMES = { all: 'Gemischt', mate1: 'Matt in 1', mate2: 'Matt in 2', win: 'Material gewinnen' };
  const Z = { id: 0, theme: 'all' };
  function enterPuzzles() {
    mode = 'puzzle'; evalBar(null); players('', '');
    actions = {
      theme(a) { Z.theme = a; nextPuzzle(); }, next: nextPuzzle, retry: () => loadPuzzle(Z.p),
      hint() { Z.hint = Math.min(2, Z.hint + 1); Z.fail = true; const m = chess.parse(Z.p.line[Z.pos]); Z.say = Z.hint === 1 ? `Schau dir die Figur auf ${chess.name(chess.from(m))} an.` : `Die Lösung ist ${Coach.german(chess.san(m))}.`; renderPuzzle(); }
    };
    ctl = { targets: s => Z.state === 'play' ? targetsOf(s) : [], onMove: puzzleMove };
    if (Z.p) loadPuzzle(Z.p); else nextPuzzle();
  }
  function nextPuzzle() {
    const pool = PUZZLES.filter(p => Z.theme === 'all' || p.theme === Z.theme);
    let open = pool.filter(p => !solved.ids[p.fen]); if (!open.length) open = pool;
    const rest = open.filter(p => p !== Z.p); if (rest.length) open = rest;
    loadPuzzle(open[Math.floor(Math.random() * open.length)]);
  }
  function loadPuzzle(p) {
    chess.load(p.fen);
    Object.assign(Z, { id: Z.id + 1, p, pos: 0, state: 'play', hint: 0, fail: false, last: [], arrows: [], tone: '', me: chess.side });
    Z.say = { mate1: 'Setze in einem Zug matt!', mate2: 'Finde das Matt in zwei Zügen!', win: 'Finde den besten Zug und gewinne Material!' }[p.theme];
    board.flip(chess.side === 1); renderPuzzle();
  }
  async function puzzleMove(a, b) {
    const id = Z.id, m = await chooseMove(a, b);
    if (!m || id !== Z.id) { board.paint(); return; }
    const san = chess.san(m), u = chess.uci(m), hist = Z.p.line.slice(0, Z.pos), fen = chess.fen();
    const right = u === Z.p.line[Z.pos] || (Z.p.theme !== 'win' && san.endsWith('#'));
    if (!right) {
      if (!Z.fail) { solved.streak = 0; store.set('puzzles', solved); }
      Z.fail = true; Z.tone = 'no'; Z.say = `${Coach.german(san)} ist es leider nicht. Ich schaue nach, warum …`; sound('bad'); renderPuzzle();
      try {
        const j = await Engine.ask('judge', fen, [], { played: u });
        if (id !== Z.id || chess.fen() !== fen) return;
        const n = Coach.judge(chess, j, hist, '');
        // Lösung nicht verraten: Begründung ja, besserer Zug nein
        const tell = n.bad && j.played.pv[1] && !/^Schade|Gelegenheit/.test(n.text);
        Z.say = `${Coach.german(san)} ist es nicht. ${tell ? n.text : 'Es gibt einen deutlich stärkeren Zug.'} Versuch es nochmal!`; renderPuzzle();
      } catch (e) { console.error(e); if (id === Z.id) { Z.say = `${Coach.german(san)} ist es nicht. Versuch es nochmal!`; renderPuzzle(); } }
      return;
    }
    const why = Coach.ideas(chess, m).slice(0, 2).map(x => x.text).join(' und ');
    chess.make(m); Z.last = [a, b]; Z.pos++; Z.hint = 0; sound(san.includes('x') ? 'capture' : 'move');
    if (Z.pos >= Z.p.line.length || san.endsWith('#')) {
      Z.state = 'done'; Z.tone = 'ok'; Z.say = `${san.endsWith('#') ? 'Schachmatt! ' : 'Richtig! '}${why && !san.endsWith('#') ? `Der Zug ${why}.` : ''}`;
      if (!Z.fail) { solved.streak++; solved.best = Math.max(solved.best, solved.streak); }
      solved.ids[Z.p.fen] = 1; store.set('puzzles', solved); sound('good'); return renderPuzzle();
    }
    Z.state = 'wait'; Z.tone = 'ok'; Z.say = 'Richtig! Und weiter …'; renderPuzzle();
    setTimeout(() => {
      if (id !== Z.id) return;
      const r = chess.parse(Z.p.line[Z.pos++]); Z.last = [chess.name(chess.from(r)), chess.name(chess.to(r))]; chess.make(r); Z.state = 'play'; Z.tone = ''; Z.say = 'Der Gegner hat geantwortet. Wie geht es weiter?'; sound('move'); renderPuzzle();
    }, 700);
  }
  function renderPuzzle() {
    if (mode !== 'puzzle') return;
    const st = { last: Z.last, check: checkSq(chess), marks: [], arrows: [] };
    if (Z.hint && Z.state === 'play') { const m = chess.parse(Z.p.line[Z.pos]), f = chess.name(chess.from(m)); st.marks = [f]; if (Z.hint > 1) st.arrows = [[f, chess.name(chess.to(m)), 'good']]; }
    board.set(positionOf(chess), st);
    const cnt = PUZZLES.filter(p => solved.ids[p.fen]).length;
    panel(`<h2>Puzzles</h2><label class="row">Thema <select id="theme">${Object.entries(THEMES).map(([k, t]) => `<option value="${k}" ${k === Z.theme ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` +
      coachBox(`<div><b>${Z.me ? 'Schwarz' : 'Weiß'} am Zug</b></div><div class="${Z.tone}">${esc(Z.say)}</div>`) +
      `<div class="btns fill">${Z.state === 'done' ? act('retry', 'Nochmal') + act('next', 'Nächstes Puzzle', 'primary') : act('hint', Z.hint ? 'Lösung zeigen' : 'Tipp', '', Z.state === 'play' ? '' : 'disabled') + act('next', 'Überspringen')}</div><div class="spacer"></div>` +
      `<div class="box"><div class="stats"><span></span><span>Gelöst</span><b>${cnt} von ${PUZZLES.length}</b><span></span><span>Serie ohne Fehler</span><b>${solved.streak}</b><span></span><span>Beste Serie</span><b>${solved.best}</b></div></div>`);
  }
  $('#panel').addEventListener('change', e => { if (e.target.id === 'theme') actions.theme(e.target.value); });

  // ---------- Navigation und Einstellungen ----------
  function route() {
    const [page, a, b] = location.hash.slice(1).split('/');
    const view = page === 'spielen' || page === 'puzzles' || page === 'lektion' ? page : 'lernen';
    // laufende Rechnungen und Zeitgeber der alten Ansicht ungültig machen
    G.token++; L.id++; Z.id++; G.busy = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    $('#view-lernen').hidden = view !== 'lernen'; $('#view-brett').hidden = view === 'lernen';
    $$('[data-nav]').forEach(x => x.dataset.nav === (view === 'lektion' ? 'lernen' : view) ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
    panelHTML = '';
    if (view === 'lernen') { mode = 'learn'; renderLearn(); }
    else if (view === 'spielen') enterPlay();
    else if (view === 'puzzles') enterPuzzles();
    else enterLesson(a, b);
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  addEventListener('keydown', e => {
    if (mode !== 'play' || !G.active || e.target.closest('input,select,dialog,.board')) return;
    if (e.key === 'ArrowLeft') goTo(ply() - 1); else if (e.key === 'ArrowRight') goTo(ply() + 1);
  });

  const applySettings = () => { document.documentElement.dataset.theme = set.theme; store.set('settings', set); };
  $$('[data-set]').forEach(i => {
    const k = i.dataset.set, box = i.type === 'checkbox';
    if (box) i.checked = set[k]; else i.value = set[k];
    i.addEventListener('change', () => { set[k] = box ? i.checked : i.value; applySettings(); renderPlay(); });
  });
  $('#open-settings').addEventListener('click', () => $('#settings').showModal());
  $$('[data-piece]').forEach(x => x.innerHTML = PIECE_SVG[x.dataset.piece]);
  applySettings(); restore(); route();
})();
