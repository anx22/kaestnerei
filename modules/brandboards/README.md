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
| `layout.ts` | Raster, Abschnitt (`voll`, `halb`, `drittel`, `zwei-drittel`), Umschalter, Kennwerte, Werkzeugrahmen, Spalten, Aufklapper |
| `regeln.ts` | Faktenliste (`liste`, `nummern`, `karten`), Richtig/Falsch-Kacheln, Tabelle, Skizzenrahmen, Skizzenreihe |
| `ansicht.ts` | Kopf mit Logo, Suche und Reitern; Kopieren, Sprung zu Werten |

Bausteine erzeugen HTML als Text. Dieselbe Ansicht läuft so im Modul und im Export.

## Regeln für ein Board

- Weißer Grund. Kundenfarben nur in Farbfeldern, Logo und Skizzen.
- Die Bedienfarbe (`akzent`) stammt aus der Palette des Kunden; was in ihr erscheint, ist klickbar.
- Häufiges oben, wenig Scrollen, kleine Überschriften.
- Nur Werte aus den Vorgaben des Kunden. Keine Seitenzahlen oder Quellen im Board.
- Widersprechen sich Unterlagen, gilt das CD-Manual; die andere Angabe steht als kurzer Hinweis am Wert.

## Adressen

`/werkzeug/brandboards/<kunde>/<reiter>?format=RAL&wert=<ziel>&<umschalter>=<wahl>`.
`wert` springt zu einem Element mit `data-wert`; Abschnitte bekommen ihn über `id`.

## Bau

`pnpm build` im Modul: `vite build`, danach `build.ts`. Das Skript schreibt
`dist/modulsuche/brandboards.json` für die Suche der Hülle und baut je Board einen Viewer unter
`viewer/<kunde>/`. Der Knopf „HTML-Export“ setzt den Viewer zu einer einzelnen Datei
zusammen, die offline läuft und nur dieses Board enthält. Interne Angaben (Hinweise an
Werten, Pfade im Markenordner) lässt der Export weg.

## Speicher

`m_brandboards.kv`, Schlüssel `prefs`: Favoriten, zuletzt geöffnete Boards, Kopierformat je Board.
