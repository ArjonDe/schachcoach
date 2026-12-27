# Schachcoach

Schach spielen und lernen im Browser, auf Deutsch und ohne Anmeldung oder Installation.

- **Lernen:** 24 interaktive Lektionen, von den Figuren über Rochade und Taktik bis zu einfachen Endspielen
- **Spielen:** sechs Computergegner vom Neuling bis zur vollen Stärke, oder zu zweit an einem Gerät
- **Coach:** bewertet und erklärt jeden Zug, warnt vor Drohungen, gibt Tipps in drei Stufen und lässt dich Fehler neu versuchen
- **Analyse:** Genauigkeit und Fehlerübersicht nach jeder Partie
- **Puzzles:** Matt in 1, Matt in 2 und Materialgewinn

Fortschritt und laufende Partie werden nur im eigenen Browser gespeichert.

## Starten

`index.html` doppelklicken. Oder mit Node.js: `npm start` und http://localhost:8123 öffnen.

## Mit GitHub Pages veröffentlichen

Im Repository auf **Settings → Pages** gehen, bei *Source* „Deploy from a branch“ wählen, dann `main` und `/ (root)` speichern.
Nach kurzer Zeit läuft das Spiel unter `https://<dein-name>.github.io/<repository>/`.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/engine.js` | Schachregeln, Bewertung und Suche |
| `js/engine-client.js` | Engine im Web Worker, Spielstärken |
| `js/coach.js` | Übersetzt Bewertungen in Erklärungen |
| `js/lessons.js`, `js/openings.js`, `js/puzzles.js` | Inhalte |
| `js/board.js`, `js/app.js`, `css/style.css` | Brett und Oberfläche |
| `tools/generate-puzzles.js` | Erzeugt weitere Puzzles |

Tests: `npm test`

Ein eigenständiges Projekt, ohne Verbindung zu Chess.com. Lizenz: MIT.
