/* Lektionen. Schritt-Arten:
 *  info   – nur lesen, Brett zeigt fen + arrows/marks
 *  click  – bestimmte Felder anklicken (targets)
 *  stars  – alle Sterne mit der eigenen Figur einsammeln (Gegner zieht nicht)
 *  take   – alle gegnerischen Figuren schlagen (Gegner zieht nicht)
 *  move   – richtigen Zug finden: accept (Liste), mate (irgendein Matt) oder any (jeder legale Zug)
 *  line   – Zugfolge: eigene Züge und Antworten im Wechsel, tips[] pro eigenem Zug
 *  play   – Stellung gegen den Computer ausspielen
 */
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LESSONS = [
  { group: 'Grundlagen', id: 'brett', icon: 'wR', title: 'Das Schachbrett', sub: 'Felder, Reihen und Linien', steps: [
    { kind: 'info', fen: START_FEN, text: 'Willkommen! Schach wird auf 64 Feldern gespielt. Jede Seite hat 16 Figuren: 8 Bauern, 2 Türme, 2 Springer, 2 Läufer, 1 Dame und 1 König. Weiß beginnt immer, danach zieht ihr abwechselnd.' },
    { kind: 'info', fen: '8/8/8/8/8/8/8/8 w - - 0 1', marks: ['e1', 'e2', 'e3', 'e4', 'a4', 'b4', 'c4', 'd4'], text: 'Jedes Feld hat einen Namen: zuerst der Buchstabe der Linie (a bis h), dann die Zahl der Reihe (1 bis 8). Dort, wo sich Linie e und Reihe 4 treffen, liegt das Feld e4.' },
    { kind: 'click', fen: '8/8/8/8/8/8/8/8 w - - 0 1', targets: ['e4', 'b7', 'h1', 'c5'], text: 'Jetzt du: Klicke auf das genannte Feld.' },
    { kind: 'click', fen: START_FEN, targets: ['d1', 'e8'], names: ['die weiße Dame', 'den schwarzen König'], text: 'Merksatz für den Aufbau: Die weiße Dame steht auf einem weißen Feld, die schwarze Dame auf einem schwarzen. Der König steht daneben.' }
  ] },
  { group: 'Grundlagen', id: 'turm', icon: 'wR', title: 'Der Turm', sub: 'Gerade in alle Richtungen', steps: [
    { kind: 'stars', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', stars: ['a7', 'g7', 'g2'], text: 'Der Turm zieht gerade: beliebig weit nach vorn, hinten, links oder rechts. Sammle alle Sterne ein!' },
    { kind: 'take', fen: '8/8/3p4/8/p2p4/8/8/R7 w - - 0 1', text: 'Schlagen heißt: Du ziehst auf ein Feld, auf dem eine gegnerische Figur steht, und nimmst sie vom Brett. Schlage alle Bauern!' },
    { kind: 'stars', fen: '8/8/8/8/P7/8/8/R7 w - - 0 1', stars: ['d8'], text: 'Der Turm kann nicht über andere Figuren springen, auch nicht über eigene. Finde einen Weg um den Bauern herum. Tipp: Zuerst zur Seite.' }
  ] },
  { group: 'Grundlagen', id: 'laeufer', icon: 'wB', title: 'Der Läufer', sub: 'Diagonal, immer auf einer Farbe', steps: [
    { kind: 'stars', fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', stars: ['g5', 'd8', 'a5'], text: 'Der Läufer zieht diagonal, so weit er will. Sammle die Sterne ein!' },
    { kind: 'info', fen: '8/8/8/8/3B4/8/8/8 w - - 0 1', arrows: [['d4', 'h8'], ['d4', 'a7'], ['d4', 'a1'], ['d4', 'g1']], text: 'Ein Läufer bleibt sein Leben lang auf seiner Feldfarbe. Deshalb hast du zwei: einen für die hellen und einen für die dunklen Felder.' },
    { kind: 'take', fen: '8/6p1/8/8/3p4/8/1B6/8 w - - 0 1', text: 'Schlage beide Bauern.' }
  ] },
  { group: 'Grundlagen', id: 'dame', icon: 'wQ', title: 'Die Dame', sub: 'Die stärkste Figur', steps: [
    { kind: 'stars', fen: '8/8/8/8/8/8/8/3Q4 w - - 0 1', stars: ['d5', 'g8', 'b8'], text: 'Die Dame kann alles, was Turm und Läufer können: gerade und diagonal, beliebig weit.' },
    { kind: 'take', fen: '8/p6p/8/8/3p4/8/8/3Q4 w - - 0 1', text: 'Schlage alle Bauern. Die Dame ist stark, aber auch wertvoll: Verliere sie nicht leichtfertig!' }
  ] },
  { group: 'Grundlagen', id: 'koenig', icon: 'wK', title: 'Der König', sub: 'Die wichtigste Figur', steps: [
    { kind: 'stars', fen: '8/8/8/8/8/8/8/4K3 w - - 0 1', stars: ['e2', 'f3', 'g4'], text: 'Der König zieht genau ein Feld in jede Richtung. Geht er verloren, ist die Partie vorbei.' },
    { kind: 'move', fen: '4k3/8/8/8/8/8/3r4/4K3 w - - 0 1', accept: ['e1d2'], text: 'Der König darf nie auf ein angegriffenes Feld ziehen. Aber er darf ungeschützte Figuren schlagen. Schlage den Turm!' }
  ] },
  { group: 'Grundlagen', id: 'springer', icon: 'wN', title: 'Der Springer', sub: 'Der Sprung im L', steps: [
    { kind: 'info', fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', arrows: [['d4', 'e6'], ['d4', 'f5'], ['d4', 'f3'], ['d4', 'e2'], ['d4', 'c2'], ['d4', 'b3'], ['d4', 'b5'], ['d4', 'c6']], text: 'Der Springer zieht zwei Felder gerade und eins zur Seite, wie ein L. Er landet dabei immer auf der anderen Feldfarbe.' },
    { kind: 'stars', fen: '8/8/8/8/8/8/PPP5/1N6 w - - 0 1', stars: ['c3', 'd5', 'f6', 'g8'], piece: 'N', text: 'Nur der Springer darf über andere Figuren springen. Sammle die Sterne mit dem Springer.' },
    { kind: 'take', fen: '8/8/8/3p4/5p2/8/4N3/8 w - - 0 1', text: 'Schlage beide Bauern.' }
  ] },
  { group: 'Grundlagen', id: 'bauer', icon: 'wP', title: 'Der Bauer', sub: 'Klein, aber mit großen Plänen', steps: [
    { kind: 'stars', fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', stars: ['e4', 'e5'], text: 'Der Bauer zieht ein Feld nach vorn, nie zurück. Von seinem Startfeld aus darf er auch zwei Felder gehen.' },
    { kind: 'move', fen: '8/8/8/3pp3/4P3/8/8/8 w - - 0 1', accept: ['e4d5'], text: 'Bauern schlagen anders, als sie ziehen: schräg nach vorn. Geradeaus sind sie blockiert. Schlage den Bauern!' },
    { kind: 'move', fen: '8/4P3/8/8/8/8/8/8 w - - 0 1', accept: ['e7e8q'], text: 'Erreicht ein Bauer die letzte Reihe, verwandelt er sich in eine andere Figur. Fast immer ist die Dame am besten. Probier es aus!' }
  ] },

  { group: 'Regeln', id: 'schach', icon: 'wK', title: 'Schach!', sub: 'Den König angreifen und retten', steps: [
    { kind: 'move', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', accept: ['a1a8'], text: 'Greifst du den gegnerischen König an, heißt das „Schach“. Gib Schach mit dem Turm!' },
    { kind: 'move', fen: '4r1k1/8/8/8/8/8/3P1P2/4K3 w - - 0 1', any: true, text: 'Dein König steht im Schach. Du musst sofort reagieren. Möglichkeit 1: Weglaufen. Bring den König in Sicherheit.' },
    { kind: 'move', fen: '4r1k1/8/8/8/8/8/3P1PPP/3RKB2 w - - 0 1', accept: ['f1e2'], text: 'Möglichkeit 2: Dazwischenstellen. Der König hat kein freies Feld, also blockiere die Linie!' },
    { kind: 'move', fen: '6k1/8/8/8/8/8/3PrPPP/3RKB2 w - - 0 1', any: true, text: 'Möglichkeit 3: Die angreifende Figur schlagen. Der Turm auf e2 ist ungeschützt!' }
  ] },
  { group: 'Regeln', id: 'matt', icon: 'wQ', title: 'Schachmatt', sub: 'So gewinnst du', steps: [
    { kind: 'move', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', mate: true, text: 'Matt: Der König steht im Schach und kann weder weglaufen noch blocken noch schlagen. Hier sperren ihn die eigenen Bauern ein. Setze matt!' },
    { kind: 'move', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', mate: true, text: 'Die Dame kann direkt vor dem König mattsetzen, wenn sie geschützt ist. Dein König hilft mit.' },
    { kind: 'move', fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', mate: true, text: 'Ein Turm sperrt die vorletzte Reihe, der andere gibt auf der letzten Reihe matt.' }
  ] },
  { group: 'Regeln', id: 'patt', icon: 'wK', title: 'Patt und Remis', sub: 'Wenn keiner gewinnt', steps: [
    { kind: 'info', fen: '7k/5Q2/8/8/8/8/8/K7 b - - 0 1', marks: ['g8', 'g7', 'h7'], text: 'Schwarz ist am Zug, steht nicht im Schach, hat aber keinen erlaubten Zug. Das ist Patt, also Unentschieden! Pass auf, wenn du haushoch gewinnst.' },
    { kind: 'move', fen: 'k7/8/2K5/8/8/8/8/1Q6 w - - 0 1', mate: true, text: 'Vorsicht: Dame nach b6 wäre Patt. Finde stattdessen das Matt!' },
    { kind: 'info', fen: '4k3/8/8/8/8/8/8/3NK3 w - - 0 1', text: 'Remis gibt es außerdem, wenn zu wenig Figuren zum Mattsetzen übrig sind, wenn dieselbe Stellung dreimal entsteht oder wenn 50 Züge lang nichts geschlagen und kein Bauer bewegt wurde.' }
  ] },
  { group: 'Regeln', id: 'rochade', icon: 'wK', title: 'Die Rochade', sub: 'König in Sicherheit', steps: [
    { kind: 'move', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', accept: ['e1g1'], text: 'Bei der Rochade ziehen König und Turm gleichzeitig: Der König geht zwei Felder zum Turm, der Turm springt auf die andere Seite. Ziehe den König nach g1 (kurze Rochade).' },
    { kind: 'move', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', accept: ['e1c1'], text: 'Zur anderen Seite geht es auch: die lange Rochade. Ziehe den König nach c1.' },
    { kind: 'info', fen: '4kr2/8/8/8/8/8/PPPPP1PP/R3K2R w KQ - 0 1', arrows: [['f8', 'f1']], text: 'Nicht erlaubt ist die Rochade, wenn König oder Turm schon gezogen haben, wenn etwas dazwischen steht, wenn der König im Schach steht oder über ein angegriffenes Feld müsste. Hier verhindert der Turm auf f8 die kurze Rochade.' }
  ] },
  { group: 'Regeln', id: 'enpassant', icon: 'wP', title: 'En passant', sub: 'Schlagen im Vorbeigehen', steps: [
    { kind: 'move', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', accept: ['e5d6'], arrows: [['d7', 'd5']], text: 'Schwarz ist gerade mit dem Bauern zwei Felder von d7 nach d5 gezogen, direkt neben deinen Bauern. Du darfst ihn schlagen, als wäre er nur ein Feld gegangen. Aber nur sofort! Ziehe nach d6.' }
  ] },
  { group: 'Regeln', id: 'werte', icon: 'wQ', title: 'Was ist eine Figur wert?', sub: 'Gut tauschen lernen', steps: [
    { kind: 'info', fen: '8/8/8/8/8/8/8/1P1N1B1R w - - 0 1', text: 'Faustregel: Bauer 1, Springer 3, Läufer 3, Turm 5, Dame 9. Der König ist unbezahlbar. Tausche nur, wenn du mindestens so viel bekommst, wie du gibst.' },
    { kind: 'move', fen: '4k3/8/8/3q1r2/4P3/8/8/4K3 w - - 0 1', accept: ['e4d5'], text: 'Dein Bauer kann zwei Figuren schlagen. Nimm die wertvollere!' },
    { kind: 'move', fen: '4k3/2p5/3p4/4n3/8/8/b3R1K1/8 w - - 0 1', accept: ['e2a2'], text: 'Schau vor dem Schlagen, ob die Figur geschützt ist. Der Springer auf e5 wird vom Bauern gedeckt: Du würdest deinen Turm verlieren. Finde die ungeschützte Beute.' }
  ] },

  { group: 'Eröffnung', id: 'regeln', icon: 'wP', title: 'Die goldenen Regeln', sub: 'Zentrum, Entwicklung, Rochade', steps: [
    { kind: 'line', fen: START_FEN, line: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1'], text: 'In der Eröffnung hast du drei Ziele: das Zentrum besetzen, Springer und Läufer ins Spiel bringen, schnell rochieren.',
      tips: ['Besetze das Zentrum: Ziehe den Bauern vor dem König zwei Felder vor.', 'Entwickle den Königsspringer nach f3. Er greift gleich den Bauern e5 an.', 'Bring den Läufer nach c4. Er schaut auf den schwachen Punkt f7.', 'Jetzt noch die kurze Rochade: König von e1 nach g1.'] },
    { kind: 'info', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4', text: 'Sehr gut! Nach nur vier Zügen stehst du aktiv und sicher. Diese Eröffnung heißt „Italienische Partie“. Vermeide am Anfang: dieselbe Figur mehrmals ziehen, die Dame zu früh herausholen und viele Randbauernzüge.' }
  ] },
  { group: 'Eröffnung', id: 'damengambit', icon: 'wP', title: 'Das Damengambit', sub: 'Die klassische Alternative zu e4', steps: [
    { kind: 'line', fen: START_FEN, line: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5'], text: 'Statt des Königsbauern kannst du auch mit dem Damenbauern beginnen.',
      tips: ['Ziehe den Bauern vor der Dame zwei Felder vor.', 'Greife das Zentrum von der Seite an: Bauer nach c4. Nimmt Schwarz ihn, bekommst du ihn meistens zurück.', 'Erhöhe den Druck auf d5 mit dem Springer von b1.', 'Der Läufer von c1 geht nach g5 und fesselt den Springer an die Dame.'] }
  ] },
  { group: 'Eröffnung', id: 'schaefer', icon: 'wQ', title: 'Das Schäfermatt', sub: 'Erkennen und abwehren', steps: [
    { kind: 'move', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', mate: true, text: 'Das berühmteste Anfängermatt: Dame und Läufer zielen beide auf f7. Schwarz hat nicht aufgepasst. Setze matt!' },
    { kind: 'move', flip: true, fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', accept: ['g7g6', 'd8e7', 'd8f6'], text: 'Jetzt spielst du Schwarz. Es droht Matt auf f7! Finde einen Zug, der das verhindert. Am besten einen, der gleichzeitig die Dame angreift oder f7 schützt.' }
  ] },

  { group: 'Taktik', id: 'gabel', icon: 'wN', title: 'Die Gabel', sub: 'Zwei auf einen Streich', steps: [
    { kind: 'line', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', line: ['d5c7', 'e8d7', 'c7a8'], text: 'Eine Gabel greift zwei Figuren gleichzeitig an. Der Gegner kann nur eine retten.', tips: ['Finde das Feld, von dem dein Springer König und Turm zugleich angreift.', 'Der König musste weg. Hol dir den Turm!'] },
    { kind: 'move', fen: '6k1/5ppp/8/2n1r3/8/3P4/5PPP/5K2 w - - 0 1', accept: ['d3d4'], text: 'Auch Bauern können gabeln, und das tut besonders weh. Finde den Zug!' }
  ] },
  { group: 'Taktik', id: 'fesselung', icon: 'wB', title: 'Die Fesselung', sub: 'Festgenagelt', steps: [
    { kind: 'info', fen: '4k3/8/8/8/1b6/2N5/8/4K3 w - - 0 1', arrows: [['b4', 'e1']], text: 'Dein Springer auf c3 ist gefesselt: Zöge er weg, stünde dein König im Schach. Er darf sich also nicht bewegen.' },
    { kind: 'move', fen: '4k3/8/8/4q3/8/8/5PPP/R4RK1 w - - 0 1', accept: ['a1e1', 'f1e1'], text: 'Dame und König stehen auf einer Linie. Nagle die Dame mit einem geschützten Turm fest!' }
  ] },
  { group: 'Taktik', id: 'spiess', icon: 'wR', title: 'Der Spieß', sub: 'Die Fesselung andersherum', steps: [
    { kind: 'line', fen: '3q4/8/8/3k4/8/8/5PPP/R5K1 w - - 0 1', line: ['a1d1', 'd5e6', 'd1d8'], text: 'Beim Spieß steht die wertvollere Figur vorne. Sie muss weichen, und du schlägst die Figur dahinter.', tips: ['Gib Schach auf der Linie, auf der König und Dame stehen.', 'Der König ist weg. Nimm die Dame!'] }
  ] },
  { group: 'Taktik', id: 'abzug', icon: 'wN', title: 'Der Abzug', sub: 'Der versteckte Angriff', steps: [
    { kind: 'line', fen: '3qk3/8/8/4N3/8/8/5PPP/4R1K1 w - - 0 1', line: ['e5c6', 'e8f7', 'c6d8'], text: 'Zieht eine Figur weg und öffnet dabei den Angriff einer anderen, heißt das Abzug. Hier wartet dein Turm hinter dem Springer.', tips: ['Ziehe den Springer so, dass der Turm Schach gibt und der Springer zugleich die Dame angreift. Das Zielfeld soll sicher sein.', 'Schwarz musste auf das Schach reagieren. Schlage die Dame!'] }
  ] },
  { group: 'Taktik', id: 'grundreihe', icon: 'wR', title: 'Grundreihenmatt', sub: 'Mit Opfer zum Sieg', steps: [
    { kind: 'line', fen: 'r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', line: ['d2d8', 'a8d8', 'd1d8'], text: 'Der schwarze König hat kein Luftloch. Manchmal lohnt es sich, sogar die Dame zu opfern.', tips: ['Schlage mit der Dame auf d8, auch wenn sie dort geschlagen wird!', 'Und jetzt mit dem Turm: Schachmatt!'] },
    { kind: 'info', fen: '6k1/5pp1/7p/8/8/7P/5PP1/6K1 w - - 0 1', marks: ['h7', 'h2'], text: 'So schützt du dich selbst: Ziehe rechtzeitig einen Bauern vor deinem König ein Feld vor. Dann hat er ein Luftloch.' }
  ] },

  { group: 'Endspiel', id: 'treppe', icon: 'wR', title: 'Das Treppenmatt', sub: 'Zwei Türme gegen König', steps: [
    { kind: 'line', fen: '8/8/4k3/8/R7/1R6/8/6K1 w - - 0 1', line: ['b3b5', 'e6d6', 'a4a6', 'd6c7', 'b5h5', 'c7b7', 'a6g6', 'b7c7', 'h5h7', 'c7d8', 'g6g8'], text: 'Zwei Türme drängen den König Reihe für Reihe an den Rand. Kommt er zu nah, wechseln die Türme auf die andere Seite.',
      tips: ['Ein Turm hält die 4. Reihe. Sperre mit dem anderen die 5. Reihe.', 'Jetzt der andere Turm: Schach auf der 6. Reihe!', 'Der König nähert sich deinen Türmen. Bring den Turm von b5 weit weg nach h5.', 'Auch der Turm auf a6 ist angegriffen. Bring ihn auf derselben Reihe nach g6.', 'Schach auf der 7. Reihe!', 'Und matt auf der 8. Reihe!'] },
    { kind: 'play', fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', text: 'Jetzt ohne Hilfe: Setze den Computer mit zwei Türmen matt.' }
  ] },
  { group: 'Endspiel', id: 'damenmatt', icon: 'wQ', title: 'Matt mit der Dame', sub: 'König und Dame gegen König', steps: [
    { kind: 'info', fen: '8/8/8/4k3/8/3Q4/8/4K3 w - - 0 1', text: 'Die Dame allein kann nicht mattsetzen. Der Plan: 1. Die Dame engt den König ein, ein Springerzug Abstand ist ideal. 2. Sobald er am Rand steht, hole deinen König heran. 3. Setze matt. Und pass auf Patt auf!' },
    { kind: 'move', fen: '3k4/7Q/3K4/8/8/8/8/8 w - - 0 1', mate: true, text: 'Der König steht am Rand, dein König hilft. Setze matt!' },
    { kind: 'play', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', text: 'Jetzt das ganze Endspiel: Gewinne gegen den Computer.' }
  ] },
  { group: 'Endspiel', id: 'bauernendspiel', icon: 'wP', title: 'Bauer zur Dame', sub: 'Der König geht voran', steps: [
    { kind: 'move', fen: '8/8/8/P7/8/6k1/8/K7 w - - 0 1', accept: ['a5a6'], text: 'Freie Bahn? Zähle die Züge: Dein Bauer braucht drei Züge bis zur Umwandlung, der schwarze König ist zu weit weg. Lauf los!' },
    { kind: 'move', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', accept: ['e6d6', 'e6f6'], text: 'Der König gehört vor den Bauern! Mach ihm den Weg frei und halte den gegnerischen König fern.' },
    { kind: 'play', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', text: 'Bring den Bauern durch und setze den Computer matt.' }
  ] }
];
if (typeof module !== 'undefined') module.exports = LESSONS;
