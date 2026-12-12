# Brandboards

Corporate Designs der Kunden als Nachschlagewerk: Farben im gewünschten Format kopieren,
Logo im Format mit Schutzraum, Schriftgrößen, Regeln als Skizzen, Rechner. Nur für Mike;
nach außen geht ein Board als HTML-Export.

## Boards sind Code

Jedes Board ist ein Ordner `boards/<kunde>/` mit einer `index.ts`, die ein `Board`
(`src/board.ts`) exportiert. Ein neuer Ordner ist ein neues Board; die Startansicht, die
Suche und der Export finden ihn beim nächsten Bau. Es gibt keine Board-Daten in der
Datenbank und keine Oberfläche zum Anlegen: Claude baut und pflegt die Boards.

Ein Board setzt sich aus den Bausteinen in `src/bausteine/` zusammen. Was nur ein Kunde
braucht, etwa Rechner und Sonderskizzen, liegt in seinem Ordner.

```
boards/rheinmetall/
  index.ts       Board: Name, Bedienfarbe, Logo, Formate, Reiter, Suchindex, eigenes CSS
  daten.ts       Werte aus den Vorgaben des Kunden
  rechner.ts     reine Rechenfunktionen, getestet in tests/brandboards.test.ts
  skizzen.ts     SVG-Skizzen
  logo-svg.ts    Logodatei
  reiter/*.ts    ein Reiter je Datei: html(ctx) und bei Bedarf mount(el, ctx)
```

## Bausteine

| Datei | Bausteine |
|---|---|
| `farben.ts` | Farbfeld (`gross`, `mittel`, `klein`), Farbstreifen, Formatumschalter, Farbtabelle, Farbexport, Suchfunde für Farben |
| `kopie.ts` | Kopierknopf (`chip`, `knopf`, `still`), Hinweis am Wert |
| `logo.ts` | Logo, Bildmarke, Logo in Skizzen, Schutzraumskizze |
| `layout.ts` | Raster, Abschnitt (`voll`, `halb`, `drittel`, `zwei-drittel`), Umschalter, Kennwerte (`k4`, `wort`), Werkzeugrahmen, Spalten, Aufklapper, Merkkasten |
| `regeln.ts` | Faktenliste (`liste`, `nummern`, `karten`), Richtig/Falsch-Kacheln, Tabelle, Skizzenrahmen, Skizzenreihe |
| `ansicht.ts` | Kopf mit Rückweg, Logo, Suche und Reitern; Kopieren, Meldungen, Sprung zu Werten |
| `bewegung.ts` | Gleiten von Reiter und Schieber, erneutes Abspielen einer Animation, Abfrage reduzierter Bewegung |
| `html.ts` | Escapen, Zahlenformat, Kontrast und Textfarbe, Icons |

Bausteine erzeugen HTML als Text. Dieselbe Ansicht läuft so im Modul und im Export.

Die Startansicht (`src/start.ts`) zeigt jedes Board als Karte mit Logo, Farbband (`hauptfarben`)
und Namen. Ab sieben Boards stehen Favoriten und zuletzt geöffnete Boards als eigene Reihen darüber.

## Gestaltung

Die Bausteine tragen die Gestaltung (`bausteine.css`). Ein Board bringt nur CSS für seine
Sonderteile mit (`stil`).

- Schrift ab 16 px, Abstände im Vierer-Raster, Überschriften in Schwarz.
- Getönt in Bedienfarbe heißt kopierbar: Farbfelder, Kopierwerte, Kopierknöpfe. Ein Klick
  kopiert, das Symbol wird zum Haken, die Hülle meldet den Wert.
- Gefüllt in Bedienfarbe ist allein der aktive Reiter.
- Neutrale Knöpfe mit Kontur oder grauer Fläche lösen Aktionen aus oder springen: Export,
  Rückweg, Aufklapper, Sprung aus der Suche.
- Umschalter sind graue Schienen mit weißem Schieber.
- Ecken staffeln sich nach Ebene: Eingaben 10 px, Karten 16 px, Werkzeugrahmen 20 px, Reiter
  und Suche als Pillen.
- Bewegung meldet zurück und führt: Reiter und Schieber gleiten, Inhalte blenden beim Wechsel
  ein, Tasten geben beim Drücken nach. Bei reduzierter Bewegung steht sofort der Endzustand.
- Seltenes steht im Aufklapper (`mehr`). Eine Regel, die nicht untergehen darf, steht im
  Merkkasten, höchstens einer je Reiter.

## Regeln für ein Board

- Weißer Grund. Kundenfarben nur in Farbfeldern, Logo und Skizzen.
- Die Bedienfarbe (`akzent`) stammt aus der Palette des Kunden und markiert Kopierbares und den aktiven Reiter.
- Häufiges oben, wenig Scrollen, Überschriften klein (20 px).
- Je Abschnitt eine Aussage. Fließtext nur, wo eine Skizze, eine Zahl oder eine Liste nicht reicht.
- Nur Werte aus den Vorgaben des Kunden. Keine Seitenzahlen oder Quellen im Board.
- Widersprechen sich Unterlagen, gilt das CD-Manual; die andere Angabe steht als kurzer Hinweis am Wert.

## Adressen

`/werkzeug/brandboards/<kunde>/<reiter>?format=RAL&wert=<ziel>&<umschalter>=<wahl>`.
`wert` springt zu einem Element mit `data-wert`; Abschnitte bekommen ihn über `id`.

## Bau

`pnpm build` im Modul: `vite build`, danach `build.ts`. Das Skript schreibt
`dist/modulsuche/brandboards.json` für die Suche der Hülle und baut je Board einen Viewer unter
`viewer/<kunde>/`. Der Knopf „HTML-Export“ setzt den Viewer zu einer einzelnen Datei
zusammen, die offline läuft und nur dieses Board enthält. Interne Hinweise an Werten zeigt
und findet der Export nicht. Was im Code hinter `EXPORT_BAU` steht, etwa die Pfade im
Markenordner, fehlt schon in der Datei.

## Speicher

`m_brandboards.kv`, Schlüssel `prefs`: Favoriten, zuletzt geöffnete Boards, Kopierformat je Board.
