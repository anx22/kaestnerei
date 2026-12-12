import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import rheinmetall from '../modules/brandboards/boards/rheinmetall/index.ts';
import { ABTOENUNGEN, LOGOFORMATE } from '../modules/brandboards/boards/rheinmetall/daten.ts';
import { logoZeilen } from '../modules/brandboards/boards/rheinmetall/reiter/logo.ts';
import { balken, claimbreite, headline, logoMasse } from '../modules/brandboards/boards/rheinmetall/rechner.ts';
import { farbexport, farbfeld, flaeche } from '../modules/brandboards/src/bausteine/farben.ts';
import { inline, kontrast, schriftAuf, textfarbe, TOENUNG, toenung } from '../modules/brandboards/src/bausteine/html.ts';
import { finde, fundPfad } from '../modules/brandboards/src/bausteine/suche.ts';
import type { Ctx } from '../modules/brandboards/src/board.ts';
import { exportSeite } from '../modules/brandboards/src/export.ts';
import { lesePfad, schreibePfad } from '../modules/brandboards/src/pfad.ts';
import { isModulePath } from '../packages/module-sdk/src/protocol.ts';
import { modulsucheRoutes, sucheImIndex, normSuche } from '../server/routes/modulsuche.ts';

const ctx = (wahl: Record<string, string> = {}): Ctx => ({ board: rheinmetall, format: 'HEX', export: false, wahl: (n, std) => wahl[n] ?? std });

describe('Rheinmetall: Rechner', () => {
  it('A4: Logo 50 mm mit Schutzraum und Claim 68 mm', () => {
    const m = logoMasse(50);
    expect(m.seitlich).toEqual([10, 5]);
    expect(m.oben).toEqual([20, 15]);
    expect(m.unten[0]).toBeCloseTo(12.5);
    expect(m.unten[1]).toBeCloseTo(7.5);
    const a4 = LOGOFORMATE.find((f) => f.id === 'din-a4')!;
    expect(a4.logo).toBe(50);
    expect(a4.claim).toBe(68);
    expect(claimbreite(50)).toBeCloseTo(68);
  });
  it('zeigt die A4-Werte im Logo-Reiter so an', () => {
    const z = Object.fromEntries(logoZeilen(LOGOFORMATE[0]!, 0));
    expect(z).toMatchObject({
      Logobreite: '50 mm', 'Schutzraum seitlich': '10 / 5 mm', 'über Grundlinie': '20 / 15 mm',
      'unter Grundlinie': '12,5 / 7,5 mm', Claimbreite: '68 mm', 'Rand links / rechts': '18 / 18 mm', 'Rand unten bis Grundlinie': '14 mm',
    });
  });
  it('eigene Breite: Claim ≈ 1,36 × Logobreite, keine Ränder', () => {
    const z = Object.fromEntries(logoZeilen(null, 100));
    expect(z.Claimbreite).toBe('≈ 136 mm');
    expect(z['Rand links / rechts']).toBeUndefined();
  });
  it('Balken: 1 % der längsten Seite, goldener Schnitt', () => {
    const b = balken(297, 210);
    expect(b.hoehe).toBeCloseTo(2.97);
    expect(b.dunkel).toBeCloseTo(129.79, 1);
    expect(b.mittel).toBeCloseTo(80.21, 1);
    expect(b.zuBreit).toBe(false);
    expect(balken(100, 200).zuBreit).toBe(true);
  });
  it('Headline: Black am Anfang oder Ende, Warnung ab sechs Wörtern', () => {
    expect(headline('Taking responsibility', 'anfang', 1)).toMatchObject({ black: 'TAKING', light: 'RESPONSIBILITY', waehlbar: false });
    expect(headline('in a changing world', 'ende', 2)).toMatchObject({ black: 'CHANGING WORLD', light: 'IN A', waehlbar: true });
    expect(headline('eins zwei drei vier fünf sechs', 'anfang', 9)).toMatchObject({ k: 5, zuLang: true });
  });
});

describe('Rheinmetall: Board', () => {
  it('hat alle acht Reiter des Artifacts', () => {
    expect(rheinmetall.reiter.map((r) => r.titel)).toEqual(['Farben', 'Logo', 'Typografie', 'Claim', 'Layout', 'Screen und Video', 'Key Visual', 'Print und Messe']);
  });
  it('jeder Sucheintrag zeigt auf einen Reiter und ein vorhandenes Sprungziel', () => {
    const html = new Map(rheinmetall.reiter.map((r) => [r.id, r.html(ctx())]));
    for (const f of rheinmetall.suche) {
      expect(html.has(f.reiter), `${f.titel}: Reiter ${f.reiter}`).toBe(true);
      if (f.ziel) expect(html.get(f.reiter), `${f.titel}: Ziel ${f.ziel}`).toContain(`data-wert="${f.ziel}"`);
    }
  });
  it('Export: jeder Sucheintrag, den er kennt, hat dort sein Sprungziel', () => {
    const html = new Map(rheinmetall.reiter.map((r) => [r.id, r.html({ ...ctx(), export: true })]));
    for (const f of rheinmetall.suche.filter((x) => !x.intern)) {
      if (f.ziel) expect(html.get(f.reiter), `${f.titel}: Ziel ${f.ziel}`).toContain(`data-wert="${f.ziel}"`);
    }
    expect(rheinmetall.suche.some((f) => f.intern)).toBe(true);
  });
  it('jede Logo-Formatwahl rendert', () => {
    for (const id of [...LOGOFORMATE.map((f) => f.id), 'eigene-breite']) expect(rheinmetall.reiter[1]!.html(ctx({ logo: id }))).toContain('Logobreite');
  });
  it('Farbfeld zeigt den Wert im gewählten Format zum Kopieren', () => {
    const html = rheinmetall.reiter[0]!.html({ ...ctx(), format: 'RAL' });
    expect(html).toContain('data-copy="RAL 5015"');
    expect(html).toContain('kein RAL-Wert');
  });
  it('Suche findet RAL 5015 zuerst als Wert von RM Mittelblau', () => {
    const [f] = finde(rheinmetall.suche, '5015');
    expect(f).toMatchObject({ titel: 'RM Mittelblau', wert: 'RAL 5015', format: 'RAL', ziel: 'mittelblau' });
    expect(fundPfad('rheinmetall', f!)).toBe('/rheinmetall/farben?format=RAL&wert=mittelblau');
  });
  it('Export: Skript und Stil können die Seite nicht vorzeitig schließen', () => {
    const html = exportSeite(rheinmetall, 'a="</script><!--"', 'b{}</style>');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html.match(/<\/style>/g)).toHaveLength(1);
    expect(html).not.toContain('<!--"');
  });
  it('Export lässt interne Angaben weg', () => {
    expect(rheinmetall.reiter[1]!.html({ ...ctx(), export: true })).not.toContain('X:\\');
    expect(rheinmetall.reiter[1]!.html(ctx())).toContain('X:\\');
  });
  it('Schrift auf jedem Farbfeld hält 4,5:1', () => {
    for (const f of [...(rheinmetall.farben ?? []), ...ABTOENUNGEN]) {
      expect(kontrast(flaeche(f), schriftAuf(flaeche(f))), f.name).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('Bedienfarbe hält als Text 4,5:1 auf Weiß und auf ihren getönten Flächen, auch bei Rot, Grün und Gelb', () => {
    for (const akzent of [rheinmetall.akzent, '#E2001A', '#00A651', '#F7A800', '#FFCC00']) {
      const t = textfarbe(akzent);
      for (const grund of ['#ffffff', toenung(akzent, TOENUNG.ruhe), toenung(akzent, TOENUNG.zeiger)]) {
        expect(kontrast(t, grund), `${akzent} auf ${grund}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('Hinweis am Farbfeld steht als Beschreibung am Knopf, nicht in seinem Namen', () => {
    const feld = farbfeld(rheinmetall.farben![0]!, 'HEX', 'gross');
    expect(feld).toContain('aria-label="RM Mittelblau: HEX #007EC1 kopieren"');
    expect(feld).toContain('aria-describedby="hinweis-mittelblau"');
    expect(feld).toContain('id="hinweis-mittelblau"');
  });
  it('Fließtext hält Zahl und Einheit zusammen und lässt Wörter in Ruhe', () => {
    expect(inline('oben 40 / 30 %, 2 s, 13 pt')).toBe('oben 40 / 30\u00a0%, 2\u00a0s, 13\u00a0pt');
    expect(inline('3 Kästen, 2 sehr')).toBe('3 Kästen, 2 sehr');
  });
  it('Farbexport als CSS-Variablen', () => {
    expect(farbexport('css', rheinmetall.farben!, rheinmetall.formate, 'HEX')).toContain('--rm-mittelblau: #007ec1;');
  });
});

describe('Brandboards: Adressen', () => {
  it('liest und schreibt Board, Reiter, Format, Wert und Umschalter', () => {
    const o = lesePfad('/rheinmetall/logo?format=RAL&wert=logo-svg&logo=din-a3');
    expect(o).toEqual({ slug: 'rheinmetall', zustand: { reiter: 'logo', wert: 'logo-svg', wahl: { logo: 'din-a3' } }, format: 'RAL' });
    expect(schreibePfad(o.slug, o.zustand, o.format)).toBe('/rheinmetall/logo?format=RAL&wert=logo-svg&logo=din-a3');
    expect(lesePfad('/').slug).toBeNull();
    expect(lesePfad('/Böse/../x').slug).toBeNull();
    expect(schreibePfad(null)).toBe('/');
  });
  it('Protokoll nimmt nur Pfade ab / ohne Leerraum oder doppelten Schrägstrich', () => {
    expect(isModulePath('/rheinmetall/farben?format=RAL')).toBe(true);
    expect(isModulePath('//boese.example')).toBe(false);
    expect(isModulePath('rheinmetall')).toBe(false);
    expect(isModulePath('/a b')).toBe(false);
    expect(isModulePath(`/${'x'.repeat(600)}`)).toBe(false);
    expect(isModulePath('/rheinmetall/../../zugaenge')).toBe(false);
    expect(isModulePath('/a/%2E%2e/b')).toBe(false);
    expect(isModulePath('/rheinmetall#farben')).toBe(false);
  });
});

describe('Modulsuche der Hülle', () => {
  const idx = [
    { titel: 'RM Mittelblau · HEX', unter: 'Rheinmetall · Farben', wert: '#007EC1', pfad: '/rheinmetall/farben?format=HEX&wert=mittelblau' },
    { titel: 'RM Mittelblau · RAL', unter: 'Rheinmetall · Farben', wert: 'RAL 5015', pfad: '/rheinmetall/farben?format=RAL&wert=mittelblau' },
    { titel: 'Schutzraum', unter: 'Rheinmetall · Logo', text: 'seitlich 20 %', pfad: '/rheinmetall/logo' },
  ].map((f) => ({ ...f, n: normSuche(`${f.titel} ${f.unter} ${f.wert ?? ''} ${f.text ?? ''}`) }));
  it('findet Werte und Regeln, Werte zuerst', () => {
    expect(sucheImIndex(idx, '5015').map((f) => f.wert)).toEqual(['RAL 5015']);
    expect(sucheImIndex(idx, 'mittelblau ral')[0]!.wert).toBe('RAL 5015');
    expect(sucheImIndex(idx, 'schutzraum')[0]!.pfad).toBe('/rheinmetall/logo');
    expect(sucheImIndex(idx, 'x')).toEqual([]);
  });
  it('Route liest suchindex.json der Module mit search: true', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'modsuche-'));
    writeFileSync(join(dir, 'brandboards.json'), JSON.stringify(idx.map(({ n: _, ...f }) => f)));
    const list = [{ id: 'brandboards', name: 'Brandboards', icon: 'palette', description: '', src: '/brandboards/', permissions: [], search: true }, { id: 'ohne', name: 'Ohne', icon: 'box', description: '', src: '/ohne/', permissions: [], search: true }];
    const r = modulsucheRoutes(dir, list as never);
    const res = await r.request('/modulsuche?q=5015');
    expect(await res.json()).toEqual([{ modul: 'brandboards', modulName: 'Brandboards', titel: 'RM Mittelblau · RAL', unter: 'Rheinmetall · Farben', wert: 'RAL 5015', pfad: '/rheinmetall/farben?format=RAL&wert=mittelblau' }]);
  });
});
