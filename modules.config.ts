/**
 * Steckbriefe aller Werkzeuge. Die Hülle kennt ein Modul nur über diesen Eintrag.
 *
 * Ein neues Werkzeug: Ordner `modules/<id>/` mit eigenem Build anlegen, hier eintragen.
 * Werkzeuge kommen über Claude in die Kästnerei, nicht über die Oberfläche.
 *
 * `src` ist ein Pfad unter dem Modul-Ursprung (`MODULE_ORIGIN`) oder eine
 * absolute URL, wenn das Modul woanders läuft. In beiden Fällen läuft es in einem
 * iframe auf eigenem Ursprung und spricht mit der Hülle nur über die Bridge aus
 * `packages/module-sdk`.
 */
export type ModuleManifest = {
  /** Kleinbuchstaben, Ziffern, Bindestrich. Gleichzeitig Ordnername und Schema `m_<id>`. */
  id: string;
  name: string;
  /** Name eines Lucide-Icons, siehe `src/components/Icon.tsx`. */
  icon: string;
  description: string;
  src: string;
  /** Rechte, die die Hülle dem Modul gewährt. `storage`: eigener Schlüsselspeicher in `m_<id>`. */
  permissions: Array<'storage' | 'clipboard'>;
  /** Suchbegriffe zusätzlich zu Name und Beschreibung. */
  keywords?: string[];
  /**
   * Das Modul schreibt beim Bau `dist/modulsuche/<id>.json` (Form: `ModulFund[]` in
   * shared/types.ts), außerhalb des öffentlich ausgelieferten Modulordners. Die Suche der Hülle zeigt Treffer daraus und springt über den Pfad ins Modul.
   */
  search?: boolean;
};

export const modules: ModuleManifest[] = [
  {
    id: 'splitter',
    name: 'Einkünfte-Splitter',
    icon: 'split',
    description: 'Rechnungsbetrag in Verfügbar, Steuer-, KSK-Rücklage und MwSt. aufteilen',
    src: '/splitter/',
    permissions: ['storage', 'clipboard'],
    keywords: ['rechnung', 'steuer', 'ksk', 'mwst', 'rücklage', 'netto', 'brutto'],
  },
  {
    id: 'brandboards',
    name: 'Brandboards',
    icon: 'palette',
    description: 'Corporate Designs der Kunden: Farben kopieren, Logo im Format, Regeln, HTML-Export',
    src: '/brandboards/',
    permissions: ['storage', 'clipboard'],
    keywords: ['brandboard', 'corporate design', 'ci', 'cd', 'farben', 'logo', 'kunde', 'schutzraum'],
    search: true,
  },
];

export const MODULE_ID = /^[a-z][a-z0-9-]{1,30}$/;

export function findModule(id: string): ModuleManifest | undefined {
  return modules.find((m) => m.id === id);
}
