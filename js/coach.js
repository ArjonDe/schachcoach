/* Der Coach: übersetzt Engine-Ergebnisse in verständliche deutsche Sätze. */
const Coach = (() => {
  'use strict';
  const NAMES = [null,
    { n: 'Bauer', a: 'Bauern', g: 'm' }, { n: 'Springer', a: 'Springer', g: 'm' }, { n: 'Läufer', a: 'Läufer', g: 'm' },
    { n: 'Turm', a: 'Turm', g: 'm' }, { n: 'Dame', a: 'Dame', g: 'f' }, { n: 'König', a: 'König', g: 'm' }];
  const den = t => (NAMES[t].g === 'f' ? 'die ' : 'den ') + NAMES[t].a;
  const deinen = t => (NAMES[t].g === 'f' ? 'deine ' : 'deinen ') + NAMES[t].a;
  const dein = t => (NAMES[t].g === 'f' ? 'deine ' : 'dein ') + NAMES[t].n;
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const german = san => san.replace(/[NBRQ]/g, x => ({ N: 'S', B: 'L', R: 'T', Q: 'D' })[x]);

  const LABELS = {
    book: { name: 'Buchzug', icon: '≡', tone: 'book' }, best: { name: 'Bester Zug', icon: '★', tone: 'best' },
    excellent: { name: 'Ausgezeichnet', icon: '✓', tone: 'good' }, good: { name: 'Gut', icon: '✓', tone: 'good' },
    inaccuracy: { name: 'Ungenau', icon: '?!', tone: 'inaccuracy' }, mistake: { name: 'Fehler', icon: '?', tone: 'mistake' },
    blunder: { name: 'Patzer', icon: '??', tone: 'blunder' }
  };

  const MATE = 100000;
  const isMate = s => Math.abs(s) > MATE - 500;
  const mateIn = s => Math.ceil((MATE - Math.abs(s)) / 2);
  /** Gewinnchance in Prozent aus Sicht des Ziehenden */
  const win = s => isMate(s) ? (s > 0 ? 100 : 0) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * s)) - 1);
  const accuracy = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

  function classify(best, played, same) {
    const loss = Math.max(0, win(best) - win(played));
    const label = same || loss < 0.5 ? 'best' : loss < 2 ? 'excellent' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder';
    return { label, loss };
  }

  /** Figuren von color, die der Gegner mit Gewinn schlagen könnte. */
  function hanging(c, color) {
    return c.asSide(color ^ 1, () => {
      const map = new Map();
      for (const m of c.legal(true)) {
        if (!c.captured(m) || c.flag(m) === c.EP) continue;
        const gain = c.see(m) - (c.promo(m) ? 800 : 0), t = c.to(m);
        if (gain >= 90 && (!map.has(t) || map.get(t).gain < gain)) map.set(t, { sq: t, type: c.captured(m) & 7, gain, move: m });
      }
      return [...map.values()].sort((a, b) => b.gain - a.gain);
    });
  }

  function mateThreat(c, color) { // Kann der Gegner von color sofort mattsetzen, wenn er dran wäre?
    if (c.inCheck(color)) return 0;
    return c.asSide(color ^ 1, () => c.legal().find(m => {
      c.make(m); const r = c.inCheck() && !c.legal().length; c.undo(); return r;
    }) || 0);
  }

  /** Ideen hinter einem Zug, wichtigste zuerst. Brett steht VOR dem Zug. */
  function ideas(c, m) {
    const us = c.side, f = c.from(m), t = c.to(m), type = c.board[f] & 7, taken = c.captured(m) & 7;
    const san = c.san(m), at = s => ' auf ' + c.name(s), out = [];
    const say = (kind, text) => out.push({ kind, text });
    if (san.endsWith('#')) { say('mate', 'setzt matt'); return out; }
    const before = c.inCheck() ? [] : hanging(c, us);
    const see = taken ? c.see(m) : 0;
    c.make(m);
    const check = c.inCheck();
    const now = c.board[t] & 7;
    // Angriffe, die die gezogene Figur jetzt ausübt
    const safe = !hanging(c, us).some(h => h.sq === t);
    const hits = c.attacksFrom(t).filter(s => {
      const p = c.board[s];
      if (!p || p >> 3 === us) return false;
      const k = p & 7;
      if (k === 6 || c.VAL[k] > c.VAL[now]) return true;
      return k !== 1 && now !== 6 && !c.asSide(us, () => c.attacked(s, us ^ 1));
    });
    const after = hanging(c, us);
    const discovered = check && !c.attacksFrom(t).includes(c.king(us ^ 1));
    c.undo();

    if (c.promo(m)) say('promo', 'verwandelt den Bauern in ' + (c.promo(m) === 5 ? 'eine Dame' : 'einen ' + NAMES[c.promo(m)].a));
    if (taken) {
      if (see >= 90) say('win', `gewinnt ${den(taken)}${at(t)}`);
      else if (see > -60) say('trade', `tauscht ${den(type)} gegen ${den(taken)}${at(t)}`);
      else say('sac', `opfert ${den(type)} für ${den(taken)}${at(t)}`);
    }
    if (hits.length > 1 && safe) say('fork', 'greift ' + hits.slice(0, 2).map(s => den(c.board[s] & 7) + at(s)).join(' und ') + ' gleichzeitig an (Gabel)');
    if (check) say('check', discovered ? 'gibt Abzugsschach' : 'gibt Schach');
    if (c.flag(m) === c.CASTLE) say('castle', 'bringt den König in Sicherheit und holt den Turm ins Spiel');
    if (hits.length === 1 && safe && (c.board[hits[0]] & 7) !== 6) say('attack', `greift ${den(c.board[hits[0]] & 7)}${at(hits[0])} an`);
    const own = before.find(h => h.sq === f);
    if (own && safe && type > 1) say('save', `bringt ${den(type)} in Sicherheit`);
    const helped = before.find(h => h.sq !== f && !after.some(a => a.sq === h.sq));
    if (helped) say('defend', `schützt ${den(helped.type)}${at(helped.sq)}`);
    const back = us ? 7 : 0;
    if ((type === 2 || type === 3) && f >> 4 === back && c.full <= 14) say('develop', `entwickelt ${den(type)}`);
    if (type === 1 && ['d4', 'e4', 'd5', 'e5'].includes(c.name(t)) && c.full <= 12 && !taken) say('center', 'kämpft um das Zentrum');
    if (type === 1 && !c.promo(m) && (us ? 7 - (t >> 4) : t >> 4) >= 5) say('push', 'bringt den Bauern näher an die Umwandlung');
    if (type === 4 && !c.pieces().some(p => p.type === 1 && (p.sq & 7) === (t & 7)) && (f & 7) !== (t & 7)) say('file', 'stellt den Turm auf eine offene Linie');
    if (type === 6 && c.flag(m) !== c.CASTLE && c.pieces().filter(p => p.type > 1 && p.type < 6).length <= 4) say('king', 'aktiviert den König');
    return out;
  }
  const join = list => list.slice(0, 2).map(i => i.text).join(' und ');

  /** Allgemeine Eröffnungsfehler; Brett steht VOR dem Zug. */
  function principle(c, m, history) {
    if (c.full > 10 || c.captured(m) || c.inCheck()) return '';
    const f = c.from(m), t = c.to(m), type = c.board[f] & 7;
    if (type === 5 && c.full <= 5) return 'Die Dame kommt sehr früh heraus. Sie kann leicht gejagt werden. Entwickle lieber zuerst Springer und Läufer.';
    if (type === 6 && c.flag(m) !== c.CASTLE) return 'Nach einem Königszug darfst du nicht mehr rochieren.';
    if (type === 1 && (f & 7) === 5 && c.full <= 6) return 'Der f-Bauer schützt deinen König. Zieh ihn am Anfang nur mit gutem Grund.';
    if (type === 2 && ((t & 7) === 0 || (t & 7) === 7)) return 'Ein Springer am Rand kontrolliert wenige Felder. In der Mitte ist er stärker.';
    const prev = history[history.length - 2];
    if (type !== 1 && prev && prev.slice(2, 4) === c.name(f)) return 'Du ziehst dieselbe Figur zweimal. Bring lieber neue Figuren ins Spiel.';
    if (type === 1 && ((f & 7) === 0 || (f & 7) === 7)) return 'Randbauernzüge helfen in der Eröffnung selten. Kümmere dich um Zentrum und Entwicklung.';
    return '';
  }

  /**
   * Bewertet einen Zug des Lernenden.
   * j: { best:{move,score}, played:{move,score,pv} } – Brett steht VOR dem Zug.
   */
  function judge(c, j, history, bookName) {
    const m = j.played.move, same = j.best.move === m;
    let { label, loss } = classify(j.best.score, j.played.score, same);
    if (bookName && loss < 8) label = 'book';
    const bad = ['inaccuracy', 'mistake', 'blunder'].includes(label);
    const res = { label, loss, bad, text: '', better: '', arrows: [], san: c.san(m) };
    const did = ideas(c, m);
    if (did[0] && did[0].kind === 'mate') { res.text = 'Schachmatt! Großartig gespielt!'; res.label = 'best'; return res; }
    c.make(m); const end = c.result(); c.undo();
    if (end && end.winner < 0 && bad) {
      res.text = (end.type === 'stalemate' ? 'Das ist Patt: Der Gegner hat keinen erlaubten Zug und steht nicht im Schach.' : 'Damit ist die Partie unentschieden.') + ' Schade, du standest besser!';
      res.better = betterText(c, j.best.move, 'Besser war'); return res;
    }
    if (!bad) {
      if (label === 'book') res.text = `Das ist bekannte Theorie: ${bookName}.` + (did.length ? ` Der Zug ${join(did)}.` : '');
      else if (isMate(j.played.score) && j.played.score > 0) res.text = `Stark! Du kannst jetzt in ${Math.max(1, mateIn(j.played.score) - 1)} ${mateIn(j.played.score) - 1 > 1 ? 'Zügen' : 'Zug'} mattsetzen.`;
      else if (did.length) res.text = `${label === 'best' ? 'Genau richtig!' : 'Guter Zug.'} Er ${join(did)}.`;
      else res.text = label === 'best' ? 'Genau richtig! Das ist der stärkste Zug in dieser Stellung.' : 'Ein solider Zug, deine Stellung bleibt in Ordnung.';
      if (label === 'good' && !same) res.better = betterText(c, j.best.move, 'Noch etwas stärker war');
      return res;
    }
    const reply = j.played.pv[1];
    let why = '';
    if (isMate(j.played.score) && j.played.score < 0) {
      c.make(m); const rs = reply ? german(c.san(reply)) : ''; c.undo();
      const n = mateIn(j.played.score);
      why = `Achtung, das erlaubt dem Gegner Matt in ${n} ${n > 1 ? 'Zügen' : 'Zug'}` + (rs ? `, beginnend mit ${rs}.` : '.');
    } else if (isMate(j.best.score) && j.best.score > 0) {
      const n = mateIn(j.best.score);
      why = `Schade, du hattest Matt in ${n} ${n > 1 ? 'Zügen' : 'Zug'}!`;
    } else if (reply) {
      c.make(m);
      const taken = c.captured(reply) & 7, rs = german(c.san(reply)), t = c.to(reply);
      if (taken && c.see(reply) >= 90) {
        const guarded = c.attacked(t, c.side ^ 1);
        why = `Jetzt kann der Gegner mit ${rs} ${deinen(taken)} auf ${c.name(t)} schlagen` + (guarded ? ' und gewinnt dabei Material.' : '. Dort steht ' + (NAMES[taken].g === 'f' ? 'sie' : 'er') + ' ungeschützt.');
      } else {
        const strong = ideas(c, reply).filter(i => ['mate', 'fork', 'win', 'attack', 'promo'].includes(i.kind));
        if (strong.length) why = `Der Gegner hat nun die starke Antwort ${rs}: Der Zug ${join(strong)}.`;
      }
      c.undo();
    }
    if (reply) res.arrows.push([c.name(c.from(reply)), c.name(c.to(reply)), 'bad']);
    if (!why) {
      const missed = ideas(c, j.best.move).filter(i => ['win', 'fork', 'promo'].includes(i.kind));
      why = missed.length ? 'Du hast eine gute Gelegenheit ausgelassen.' : principle(c, m, history) || 'Deine Stellung wird dadurch etwas schwieriger.';
    }
    res.text = why;
    res.better = betterText(c, j.best.move, 'Besser war');
    res.arrows.push([c.name(c.from(j.best.move)), c.name(c.to(j.best.move)), 'good']);
    return res;
  }
  function betterText(c, m, lead) {
    const why = join(ideas(c, m));
    return `${lead} ${german(c.san(m))}` + (why ? `: Der Zug ${why}.` : '.');
  }

  /** Was droht? Aus Sicht von color, das gerade am Zug ist. */
  function threats(c, color) {
    const out = { text: '', arrows: [], serious: false };
    if (c.inCheck(color)) {
      out.text = 'Du stehst im Schach! Zieh den König weg, stell etwas dazwischen oder schlage den Angreifer.';
      out.serious = true; return out;
    }
    const mt = mateThreat(c, color);
    if (mt) {
      out.text = `Vorsicht: Der Gegner droht Matt auf ${c.name(c.to(mt))}!`;
      out.arrows.push([c.name(c.from(mt)), c.name(c.to(mt)), 'bad']); out.serious = true; return out;
    }
    const h = hanging(c, color);
    if (h.length) {
      const x = h[0], att = c.board[c.from(x.move)] & 7;
      out.text = `Pass auf: ${cap(dein(x.type))} auf ${c.name(x.sq)} ist in Gefahr. ${cap(den(att)).replace(/^Den /, 'Der ').replace('Bauern', 'Bauer')} auf ${c.name(c.from(x.move))} greift ${NAMES[x.type].g === 'f' ? 'sie' : 'ihn'} an.`;
      if (h.length > 1) out.text += ` Auch ${dein(h[1].type)} auf ${c.name(h[1].sq)} ist angegriffen.`;
      out.arrows.push([c.name(c.from(x.move)), c.name(x.sq), 'bad']); out.serious = x.gain >= 200;
    }
    return out;
  }

  const GENERIC = {
    mate: 'Du kannst sofort mattsetzen! Prüfe alle Schachgebote.', win: 'Eine gegnerische Figur ist nicht ausreichend geschützt. Welche?',
    fork: 'Suche einen Zug, der zwei Figuren gleichzeitig angreift.', check: 'Prüfe deine Schachgebote. Eines davon ist stark.',
    castle: 'Dein König steht noch in der Mitte. Wie bringst du ihn in Sicherheit?', develop: 'Einige deiner Figuren schlafen noch. Bring eine davon ins Spiel.',
    center: 'Kämpfe um die Felder in der Mitte.', save: 'Eine deiner Figuren ist angegriffen. Bring sie in Sicherheit.', defend: 'Eine deiner Figuren braucht Schutz.',
    trade: 'Ein Abtausch hilft dir hier.', attack: 'Setze eine wertvolle gegnerische Figur unter Druck.', push: 'Ein Bauer träumt davon, Dame zu werden.',
    promo: 'Ein Bauer kann sich verwandeln!', file: 'Türme lieben offene Linien.', king: 'Im Endspiel ist der König eine starke Figur. Nutze ihn!', sac: 'Manchmal lohnt sich ein Opfer.'
  };
  /** Tipps in drei Stufen: Idee, Figur, Zug */
  function hint(c, m, level) {
    const id = ideas(c, m), f = c.name(c.from(m)), t = c.name(c.to(m)), type = c.board[c.from(m)] & 7;
    if (level === 1) return { text: id.length ? GENERIC[id[0].kind] : 'Überlege: Welche deiner Figuren steht am schlechtesten? Verbessere sie.', marks: [], arrows: [] };
    if (level === 2) return { text: `Schau dir ${deinen(type)} auf ${f} genauer an.`, marks: [f], arrows: [] };
    return { text: `Mein Vorschlag: ${german(c.san(m))}.` + (id.length ? ` Der Zug ${join(id)}.` : ''), marks: [f], arrows: [[f, t, 'good']] };
  }

  /** Kurze Einschätzung der Lage aus Sicht von color; score aus Sicht von color. */
  function assess(c, color, score) {
    const mat = [0, 0], minor = [0, 0], PTS = [0, 1, 3, 3, 5, 9, 0];
    for (const p of c.pieces()) {
      mat[p.color] += PTS[p.type];
      if ((p.type === 2 || p.type === 3) && p.sq >> 4 === (p.color ? 7 : 0)) minor[p.color]++;
    }
    const d = mat[color] - mat[color ^ 1], out = [];
    if (isMate(score)) out.push(score > 0 ? `Du stehst auf Gewinn: Matt in ${mateIn(score)} ist möglich!` : 'Es sieht schlecht aus, der Gegner kann mattsetzen. Kämpfe weiter, vielleicht übersieht er es.');
    else out.push(score > 400 ? 'Du stehst auf Gewinn.' : score > 130 ? 'Du stehst besser.' : score > -130 ? 'Die Stellung ist ungefähr ausgeglichen.' : score > -400 ? 'Der Gegner steht etwas besser.' : 'Der Gegner steht deutlich besser. Suche nach Chancen und Drohungen.');
    out.push(d ? `Du hast ${Math.abs(d)} ${Math.abs(d) === 1 ? 'Punkt' : 'Punkte'} Material ${d > 0 ? 'mehr' : 'weniger'}.` : 'Das Material ist gleich.');
    if (c.full < 15 && minor[color]) out.push(`${minor[color] === 1 ? 'Eine Leichtfigur steht' : minor[color] + ' deiner Springer und Läufer stehen'} noch auf der Grundreihe. Bring sie ins Spiel.`);
    const k = c.king(color);
    if (c.full > 6 && c.full < 25 && (k & 7) === 4 && k >> 4 === (color ? 7 : 0)) out.push('Dein König steht noch in der Mitte. Denk an die Rochade, falls sie möglich ist.');
    else if (d >= 3) out.push('Mit mehr Material gilt: Tausche Figuren ab und halte es einfach.');
    return out.join(' ');
  }

  return { LABELS, NAMES, german, isMate, mateIn, win, accuracy, classify, hanging, ideas, judge, threats, hint, assess };
})();
if (typeof module !== 'undefined') module.exports = Coach;
