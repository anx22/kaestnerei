/**
 * Rechner des Rheinmetall-Boards. Reine Funktionen ohne DOM, damit Tests sie mit den
 * Werten des Manuals prüfen. Maße in mm, wenn nicht anders angegeben.
 */

/** Schutzraum als Anteile der Logobreite, jeweils [optimal, minimal]. Oben und unten ab der Grundlinie. */
export const SCHUTZRAUM = { seitlich: [0.2, 0.1], oben: [0.4, 0.3], unten: [0.25, 0.15] } as { seitlich: [number, number]; oben: [number, number]; unten: [number, number] };

/** Claimbreite = 1,36 × Logobreite, wie in den Formatvorgaben. */
export const CLAIM_FAKTOR = 1.36;

/** Seitenverhältnis der Wortbildmarke (Höhe / Breite des sichtbaren Umrisses). */
export const LOGO_AR = 50.8 / 184.4;

export function logoMasse(breite: number) {
  const [so, sm] = SCHUTZRAUM.seitlich, [oo, om] = SCHUTZRAUM.oben, [uo, um] = SCHUTZRAUM.unten;
  return {
    breite,
    hoehe: breite * LOGO_AR,
    seitlich: [breite * so, breite * sm] as [number, number],
    oben: [breite * oo, breite * om] as [number, number],
    unten: [breite * uo, breite * um] as [number, number],
  };
}

export const claimbreite = (logoBreite: number) => logoBreite * CLAIM_FAKTOR;

/** Blau-Blauer Balken: Höhe 1 % der längsten Formatseite, Breite im goldenen Schnitt geteilt, dunkler Teil links und größer. */
export function balken(laengsteSeite: number, breite: number) {
  const dunkel = breite / ((1 + Math.sqrt(5)) / 2);
  return { hoehe: laengsteSeite * 0.01, dunkel, mittel: breite - dunkel, zuBreit: breite > laengsteSeite && laengsteSeite > 0 };
}

/**
 * Kommunikative Headline: Versal, erster oder letzter Teil Black, Rest Light.
 * Ab drei Wörtern ist die Zahl der Black-Wörter wählbar; Richtwert höchstens fünf Wörter.
 */
export const HEADLINE_MAX_WOERTER = 5;
export function headline(text: string, seite: 'anfang' | 'ende', anzahl: number) {
  const w = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  const maxBlack = Math.max(1, w.length - 1);
  const k = w.length < 2 ? w.length : Math.min(Math.max(1, anzahl), maxBlack);
  const black = seite === 'anfang' ? w.slice(0, k) : w.slice(w.length - k);
  const light = seite === 'anfang' ? w.slice(k) : w.slice(0, w.length - k);
  return { woerter: w.length, k, maxBlack, black: black.join(' '), light: light.join(' '), zuLang: w.length > HEADLINE_MAX_WOERTER, waehlbar: w.length >= 3 };
}
