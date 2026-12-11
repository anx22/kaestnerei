# Brandboards (geplant)

Rahmen für das Modul, das die Brandboards aller Kunden zeigt. Noch nicht gebaut und
deshalb nicht in `modules.config.ts` eingetragen.

## Bezug zur Hülle

- Kunden liegen in `core.kunden` (`id`, `name`, `slug`). Das Modul speichert nur die
  `kunden.id`, nie eine Kopie von Name oder Daten.
- Eigene Daten im Schema `m_brandboards`, angelegt über das Recht `storage` oder eine
  eigene Migration im Modulordner.
- Medien (Logos, Farbmuster, Schriftproben) über eine Modulroute unter
  `MODULE_ORIGIN/api/brandboards/…`, die das Modul-Token prüft.

## Board-Grundsätze

Weißer Grund, wenig Scrollen, keine Seitenzahlen oder Quellen im Board, nur Werte aus
den Vorgaben des Kunden, Häufiges oben, Blau heißt klickbar.

Referenz: Rheinmetall-Brandboard (Claude-Artifact) und das Kurzkonzept vom 11.12.2026.

## Aufnehmen

1. `modules/brandboards/` mit `package.json`, `vite.config.ts` (`base: '/brandboards/'`)
   und `index.html` anlegen, Bridge über `@kaestnerei/module-sdk`.
2. Eintrag in `modules.config.ts` mit `permissions: ['storage']`.
3. Für Kunden eine lesende Modulroute ergänzen, die `core.kunden` ausliefert.
