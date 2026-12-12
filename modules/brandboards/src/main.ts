import { connect } from '@kaestnerei/module-sdk';
import type { Board } from './board.ts';
import { mountAnsicht } from './bausteine/ansicht.ts';
import { ICON_LADEN, ICON_STERN, ICON_ZURUECK } from './bausteine/html.ts';
import { BOARDS, findeBoard } from './boards.ts';
import { exportiere } from './export.ts';
import { lesePfad, schreibePfad } from './pfad.ts';
import { zeigeStart } from './start.ts';
import './schrift.css';
import './bausteine/bausteine.css';
import './app.css';

if (window.parent !== window) document.documentElement.classList.add('embedded');
const k = await connect();
// Pfadwechsel aus der Hülle schon jetzt annehmen; bis die Ansicht steht, gilt der letzte.
let bereit = false;
let wartend: string | null = null;
k.onPath((p) => { if (bereit) { gemeldet = p; melde(zeige(p)); } else wartend = p; });

/** Mikes Einstellungen. Board-Inhalte liegen im Code, nicht im Speicher. */
type Prefs = { favoriten: string[]; zuletzt: string[]; format: Record<string, string> };
const KEY = 'prefs';
let prefs: Prefs = { favoriten: [], zuletzt: [], format: {} };
try {
  const p = await k.storage.get<Partial<Prefs>>(KEY);
  if (p && typeof p === 'object') prefs = {
    favoriten: Array.isArray(p.favoriten) ? p.favoriten.filter((x) => typeof x === 'string') : [],
    zuletzt: Array.isArray(p.zuletzt) ? p.zuletzt.filter((x) => typeof x === 'string') : [],
    format: p.format && typeof p.format === 'object' ? p.format : {},
  };
} catch { /* Standardwerte */ }
let st: ReturnType<typeof setTimeout> | undefined;
const speichere = () => { clearTimeout(st); st = setTimeout(() => { k.storage.set(KEY, prefs).catch(() => k.notify('Einstellungen konnten nicht gespeichert werden.')); }, 300); };

const root = document.getElementById('app')!;
let gemeldet = k.path || '/';
const melde = (pfad: string) => { if (pfad !== gemeldet) { gemeldet = pfad; k.setPath(pfad); } };

type Offen = { slug: string } & ReturnType<typeof mountAnsicht>;
let offen: Offen | null = null;
let startEnde: (() => void) | null = null;

/** Jede Ansicht bekommt ein frisches Element, damit keine Ereignisse der vorigen übrig bleiben. */
function leeren() {
  offen?.ende(); offen = null;
  startEnde?.(); startEnde = null;
  const el = document.createElement('div');
  root.replaceChildren(el);
  return el;
}

const favorit = (slug: string) => {
  prefs.favoriten = prefs.favoriten.includes(slug) ? prefs.favoriten.filter((x) => x !== slug) : [...prefs.favoriten, slug];
  speichere();
};

const sternLabel = (b: Board) => (prefs.favoriten.includes(b.slug) ? 'Aus den Favoriten nehmen' : 'Als Favorit merken');
const kopfLinks = '<button type="button" class="btn still" data-aktion="start" aria-label="Alle Boards">' + ICON_ZURUECK + '<span class="kurz">Alle Boards</span></button>';
const aktionen = (b: Board) => `<button type="button" class="ib" data-aktion="favorit" aria-pressed="${prefs.favoriten.includes(b.slug)}" aria-label="${sternLabel(b)}" title="${sternLabel(b)}">${ICON_STERN}</button>`
  + `<button type="button" class="btn" data-aktion="export" aria-label="HTML-Export herunterladen">${ICON_LADEN}<span class="kurz">HTML-Export</span></button>`;

/** Zeigt ein Board und gibt die vollständige Adresse zurück, etwa `/rheinmetall/farben`. */
function zeigeBoard(b: Board, pfad: string) {
  const ort = lesePfad(pfad);
  const zustand = { ...ort.zustand, reiter: b.reiter.some((r) => r.id === ort.zustand.reiter) ? ort.zustand.reiter : b.reiter[0]!.id };
  const fmt = ort.format && b.formate.includes(ort.format) ? ort.format : undefined;
  const pfadMit = (f: string) => schreibePfad(b.slug, zustand, f === b.formate[0] ? undefined : f);
  if (offen?.slug === b.slug) { offen.setze(zustand, fmt); return pfadMit(offen.format()); }
  const el = leeren();
  prefs.zuletzt = [b.slug, ...prefs.zuletzt.filter((x) => x !== b.slug)].slice(0, 8);
  speichere();
  const a = mountAnsicht(el, b, {
    export: false,
    zustand,
    format: fmt ?? prefs.format[b.slug] ?? b.formate[0]!,
    kopfLinks,
    aktionen: aktionen(b),
    onMeldung: k.embedded ? (t) => k.notify(t) : undefined,
    onZustand: (z, f) => melde(schreibePfad(b.slug, z, f === b.formate[0] ? undefined : f)),
    onFormat: (f) => { prefs.format[b.slug] = f; speichere(); },
    onAktion: (name, knopf) => {
      if (name === 'start') { geheZu('/'); return; }
      if (name === 'favorit') {
        favorit(b.slug);
        knopf.setAttribute('aria-pressed', String(prefs.favoriten.includes(b.slug)));
        knopf.setAttribute('aria-label', sternLabel(b)); knopf.title = sternLabel(b);
        return;
      }
      if (name === 'export') {
        knopf.setAttribute('disabled', '');
        exportiere(b).then(() => a.melden('HTML-Datei heruntergeladen')).catch(() => a.melden('Export fehlgeschlagen. Bitte neu laden und erneut versuchen.', true)).finally(() => knopf.removeAttribute('disabled'));
      }
    },
  });
  offen = { slug: b.slug, ...a };
  return pfadMit(a.format());
}

/** Zeigt Board oder Startansicht und gibt die vollständige Adresse zurück. */
function zeige(pfad: string) {
  const b = findeBoard(lesePfad(pfad).slug);
  if (b) return zeigeBoard(b, pfad);
  const el = leeren();
  startEnde = zeigeStart(el, { boards: BOARDS, favoriten: () => prefs.favoriten, zuletzt: () => prefs.zuletzt, oeffne: geheZu, favorit }).ende;
  return '/';
}

/** Wechsel aus dem Modul heraus: anzeigen und der Hülle melden. */
function geheZu(pfad: string) {
  melde(zeige(pfad));
  scrollTo(0, 0);
}

// Erste Ansicht; eine unvollständige Adresse wird zur vollständigen ergänzt.
melde(zeige(wartend ?? (k.path || '/')));
bereit = true;
