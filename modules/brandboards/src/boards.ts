import type { Board } from './board.ts';

/** Alle Boards: jeder Ordner unter `boards/` mit einer `index.ts`. Ein neuer Ordner ist ein neues Board. */
const dateien = import.meta.glob<{ default: Board }>('../boards/*/index.ts', { eager: true });

export const BOARDS: Board[] = Object.values(dateien).map((m) => m.default).sort((a, b) => a.name.localeCompare(b.name, 'de'));
export const findeBoard = (slug: string | null) => BOARDS.find((b) => b.slug === slug) ?? null;
