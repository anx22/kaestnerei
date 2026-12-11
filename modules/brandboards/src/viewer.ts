import board from '@board';
import { mountAnsicht } from './bausteine/ansicht.ts';
import { lesePfad, schreibePfad } from './pfad.ts';
import './schrift.css';
import './bausteine/bausteine.css';
import './app.css';

/** Einstieg des HTML-Exports: ein Board, Zustand im Anker der Adresse (`#/logo?logo=din-a3`). */
const ort = lesePfad(`/${board.slug}${location.hash.slice(1)}`);
mountAnsicht(document.getElementById('app')!, board, {
  export: true,
  zustand: { ...ort.zustand, reiter: ort.zustand.reiter || board.reiter[0]!.id },
  format: ort.format ?? board.formate[0]!,
  onZustand: (z, f) => history.replaceState(null, '', `#${schreibePfad(board.slug, z, f === board.formate[0] ? undefined : f).slice(board.slug.length + 1)}`),
});
