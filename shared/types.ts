/** Datenformen, die Hülle und Server teilen. */
export type Zugang = { id: string; name: string; url: string; tag: string; pinned: boolean };
export type SammlungKurz = { id: string; name: string; icon: string; count: number };
export type Item = {
  id: string; kind: 'image' | 'note' | 'link'; title: string; text: string | null; url: string | null;
  mediaKey: string | null; width: number | null; height: number | null; tint: string | null; createdAt: string;
};
export type Recent = { kind: 'tool' | 'coll' | 'zugang'; refId: string; at: string };
export type Bootstrap = { zugaenge: Zugang[]; tags: string[]; sammlungen: SammlungKurz[]; recent: Recent[]; moduleOrigin: string };

/** Eintrag im Suchindex eines Moduls. `pfad` ist der Unterpfad im Modul, `unter` die zweite Zeile im Treffer. */
export type ModulFund = { titel: string; unter: string; wert?: string; text?: string; farbe?: string; pfad: string };
/** Treffer der Modulsuche, wie die Hülle ihn bekommt. */
export type ModulTreffer = Omit<ModulFund, 'text'> & { modul: string; modulName: string };

export const COLL_ICONS = ['images', 'clapperboard', 'message-square-text', 'type', 'folder', 'palette', 'book-open', 'music', 'camera', 'film', 'box', 'star'] as const;

/** Normalisiert eine eingegebene Adresse. Liefert null, wenn sie keine http(s)-Adresse ist. */
export function normUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = `https://${u}`;
  try {
    const x = new URL(u);
    if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.')) return null;
    return x.href.replace(/\/$/, '');
  } catch { return null; }
}

export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}
