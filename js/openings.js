/* Bekannte Eröffnungen, als Zugfolge in englischer Notation. */
const OPENINGS = [
  ['e4', 'Königsbauernspiel'], ['d4', 'Damenbauernspiel'], ['c4', 'Englische Eröffnung'], ['Nf3', 'Réti-Eröffnung'], ['f4', 'Bird-Eröffnung'],
  ['e4 e5', 'Offene Spiele'], ['e4 e5 Nf3', 'Königsspringerspiel'], ['e4 e5 Nf3 Nc6', 'Königsspringerspiel'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italienische Partie'], ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Italienische Partie'], ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'Italienische Partie'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'Italienische Partie'], ['e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 'Italienische Partie'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Zweispringerspiel im Nachzug'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Spanische Partie'], ['e4 e5 Nf3 Nc6 Bb5 a6', 'Spanische Partie, Morphy-Verteidigung'], ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'Spanische Partie, Morphy-Verteidigung'],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Spanische Partie, Berliner Verteidigung'], ['e4 e5 Nf3 Nc6 d4', 'Schottische Partie'], ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4', 'Schottische Partie'],
  ['e4 e5 Nf3 Nc6 Nc3', 'Dreispringerspiel'], ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Vierspringerspiel'], ['e4 e5 Nf3 Nf6', 'Russische Verteidigung'], ['e4 e5 Nf3 d6', 'Philidor-Verteidigung'],
  ['e4 e5 f4', 'Königsgambit'], ['e4 e5 Bc4', 'Läuferspiel'], ['e4 e5 Nc3', 'Wiener Partie'], ['e4 e5 d4', 'Mittelgambit'],
  ['e4 c5', 'Sizilianische Verteidigung'], ['e4 c5 Nf3', 'Sizilianische Verteidigung'], ['e4 c5 Nf3 d6', 'Sizilianische Verteidigung'], ['e4 c5 Nf3 Nc6', 'Sizilianische Verteidigung'],
  ['e4 c5 Nf3 d6 d4', 'Offener Sizilianer'], ['e4 c5 Nf3 d6 d4 cxd4 Nxd4', 'Offener Sizilianer'], ['e4 c5 Nf3 Nc6 d4', 'Offener Sizilianer'], ['e4 c5 Nc3', 'Geschlossener Sizilianer'], ['e4 c5 c3', 'Alapin-Variante'],
  ['e4 e6', 'Französische Verteidigung'], ['e4 e6 d4', 'Französische Verteidigung'], ['e4 e6 d4 d5', 'Französische Verteidigung'], ['e4 e6 d4 d5 e5', 'Französisch, Vorstoßvariante'], ['e4 e6 d4 d5 Nc3', 'Französische Verteidigung'], ['e4 e6 d4 d5 exd5', 'Französisch, Abtauschvariante'],
  ['e4 c6', 'Caro-Kann-Verteidigung'], ['e4 c6 d4', 'Caro-Kann-Verteidigung'], ['e4 c6 d4 d5', 'Caro-Kann-Verteidigung'], ['e4 c6 d4 d5 e5', 'Caro-Kann, Vorstoßvariante'], ['e4 c6 d4 d5 exd5', 'Caro-Kann, Abtauschvariante'], ['e4 c6 d4 d5 Nc3', 'Caro-Kann-Verteidigung'],
  ['e4 d5', 'Skandinavische Verteidigung'], ['e4 d5 exd5', 'Skandinavische Verteidigung'], ['e4 d5 exd5 Qxd5', 'Skandinavische Verteidigung'], ['e4 d5 exd5 Qxd5 Nc3', 'Skandinavische Verteidigung'],
  ['e4 d6', 'Pirc-Verteidigung'], ['e4 g6', 'Moderne Verteidigung'], ['e4 Nf6', 'Aljechin-Verteidigung'],
  ['d4 d5', 'Geschlossene Spiele'], ['d4 d5 c4', 'Damengambit'], ['d4 d5 c4 e6', 'Abgelehntes Damengambit'], ['d4 d5 c4 e6 Nc3', 'Abgelehntes Damengambit'], ['d4 d5 c4 e6 Nc3 Nf6', 'Abgelehntes Damengambit'], ['d4 d5 c4 e6 Nc3 Nf6 Bg5', 'Abgelehntes Damengambit'],
  ['d4 d5 c4 dxc4', 'Angenommenes Damengambit'], ['d4 d5 c4 c6', 'Slawische Verteidigung'], ['d4 d5 c4 c6 Nf3', 'Slawische Verteidigung'], ['d4 d5 Bf4', 'Londoner System'], ['d4 d5 Nf3', 'Damenbauernspiel'], ['d4 d5 Nf3 Nf6', 'Damenbauernspiel'], ['d4 d5 Nf3 Nf6 Bf4', 'Londoner System'], ['d4 d5 Nf3 Nf6 c4', 'Damengambit'],
  ['d4 Nf6', 'Indische Verteidigung'], ['d4 Nf6 c4', 'Indische Verteidigung'], ['d4 Nf6 Nf3', 'Indische Verteidigung'], ['d4 Nf6 Bf4', 'Londoner System'], ['d4 Nf6 c4 e6', 'Indische Verteidigung'], ['d4 Nf6 c4 e6 Nc3', 'Indische Verteidigung'], ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzowitsch-Indische Verteidigung'], ['d4 Nf6 c4 e6 Nf3 b6', 'Damenindische Verteidigung'],
  ['d4 Nf6 c4 g6', 'Königsindische Verteidigung'], ['d4 Nf6 c4 g6 Nc3', 'Königsindische Verteidigung'], ['d4 Nf6 c4 g6 Nc3 Bg7', 'Königsindische Verteidigung'], ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld-Indische Verteidigung'], ['d4 f5', 'Holländische Verteidigung'],
  ['c4 e5', 'Englische Eröffnung'], ['c4 Nf6', 'Englische Eröffnung'], ['Nf3 d5', 'Réti-Eröffnung'], ['Nf3 Nf6', 'Réti-Eröffnung'], ['Nf3 d5 g3', 'Königsindischer Angriff']
];
const OPENING_BOOK = new Map(OPENINGS);
if (typeof module !== 'undefined') module.exports = OPENING_BOOK;
