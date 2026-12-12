import type { Farbe } from './bausteine/farben.ts';

/**
 * Was ein Board ist. Jedes Board liegt als Ordner unter `boards/<kunde>/` und
 * exportiert in `index.ts` ein `Board` als Standard. Es setzt sich aus den Bausteinen
 * in `bausteine/` zusammen; Rechner und Sonderskizzen baut es selbst.
 */
export type Logo = {
  /** SVG-Datei ohne Metadaten, so wie „SVG kopieren“ sie liefert. */
  svg: string;
  /** viewBox des sichtbaren Umrisses der Wortbildmarke im Koordinatensystem der SVG-Datei. */
  zuschnitt: string;
  /** Bildmarke allein, falls es sie gibt: eigene SVG-Datei und viewBox ihres Umrisses. */
  bildmarke?: { svg: string; zuschnitt: string };
  /** Abstand von der Oberkante des Zuschnitts bis zur Grundlinie der Schrift. */
  grundlinie: number;
};

/** Ein Eintrag im Suchindex: was die Suche findet und wohin sie springt. */
export type Fund = {
  titel: string;
  /** Kopierbarer Wert, wenn der Fund ein Wert ist. */
  wert?: string;
  /** Weitere Suchbegriffe, die nicht angezeigt werden. */
  text?: string;
  /** Interner Hinweis am Wert als Suchbegriff. Der Export sucht nicht danach. */
  hinweis?: string;
  /** Fund in einem Abschnitt, den der Export weglässt. */
  intern?: boolean;
  reiter: string;
  /** Kennung des Elements mit `data-wert` im Reiter. */
  ziel?: string;
  /** Kopierformat, das beim Sprung eingestellt wird. */
  format?: string;
  farbe?: string;
};

/** Zustand der Ansicht, wie er in der Adresse steht. */
export type Zustand = { reiter: string; wert?: string; wahl: Record<string, string> };

/**
 * `true` nur im Bau des Export-Viewers (gesetzt in build.ts). Was hinter dieser Konstanten
 * steht, fällt dort beim Bau weg und steht nicht in der Exportdatei.
 */
declare const __BB_EXPORT__: boolean | undefined;
export const EXPORT_BAU = typeof __BB_EXPORT__ !== 'undefined' && __BB_EXPORT__ === true;

export type Ctx = {
  board: Board;
  format: string;
  /** Im HTML-Export: ohne Verbindung zur Kästnerei. */
  export: boolean;
  /** Auswahl eines Umschalters aus der Adresse, etwa das Format eines Rechners. */
  wahl(name: string, standard: string): string;
};

export type Reiter = {
  id: string;
  titel: string;
  html(ctx: Ctx): string;
  /** Verhalten nach dem Einsetzen, etwa Eingaben eines Rechners. */
  mount?(el: HTMLElement, ctx: Ctx): void;
};

export type Board = {
  slug: string;
  name: string;
  /** Bedienfarbe aus der Palette des Kunden. Sie markiert Kopierbares und den aktiven Reiter; für Text dunkelt `textfarbe` sie ab. */
  akzent: string;
  /** Farbe der Nummern und Marken in Listen und Skizzen. */
  kopffarbe?: string;
  /** Farbband unter dem Kopf: Farbe und relativer Anteil. */
  band?: Array<[string, number]>;
  /** Formate des Formatumschalters. */
  formate: string[];
  logo: Logo;
  /** Zusätzliches CSS des Boards, etwa lokale Hausschriften. Gilt nur innerhalb des Boards. */
  stil?: string;
  /** Farben für die Exporte (CSS, JSON, Liste). */
  farben?: Farbe[];
  /** Drei Hauptfarben für die Kachel auf der Startseite. */
  hauptfarben: string[];
  reiter: Reiter[];
  /** Suchindex des Boards. Die Ansicht sucht darin, der Build schreibt daraus den Index für die Hülle. */
  suche: Fund[];
};
