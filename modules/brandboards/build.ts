/**
 * Bau-Schritt nach `vite build`: schreibt den Suchindex für die Hülle und baut je Board
 * einen Viewer für den HTML-Export. Beides liest die Ordner unter `boards/`.
 *
 *   dist/modules/brandboards/suchindex.json
 *   dist/modules/brandboards/viewer/<board>/viewer.js, viewer.css
 */
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import type { Board } from './src/board.ts';
import { fundPfad } from './src/bausteine/suche.ts';

const hier = dirname(fileURLToPath(import.meta.url));
const ziel = join(hier, '../../dist/modules/brandboards');
const ordner = readdirSync(join(hier, 'boards'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(hier, 'boards', d.name, 'index.ts')))
  .map((d) => d.name);

const boards: Board[] = [];
for (const o of ordner) boards.push(((await import(pathToFileURL(join(hier, 'boards', o, 'index.ts')).href)) as { default: Board }).default);

// Suchindex für die Hülle. Form: siehe `ModulFund` in shared/types.ts.
const index = boards.flatMap((b) => [
  { titel: b.name, unter: 'Board', pfad: `/${b.slug}` },
  ...b.suche.map((f) => ({
    titel: f.titel,
    unter: `${b.name} · ${b.reiter.find((r) => r.id === f.reiter)?.titel ?? f.reiter}`,
    ...(f.wert ? { wert: f.wert } : {}),
    ...(f.text ? { text: f.text } : {}),
    ...(f.farbe ? { farbe: f.farbe } : {}),
    pfad: fundPfad(b.slug, f),
  })),
]);
writeFileSync(join(ziel, 'suchindex.json'), JSON.stringify(index));

// Ein Viewer je Board, damit der Export nur dieses Board enthält. Schriften als data-URL, damit die Datei offline vollständig ist.
for (const o of ordner) {
  await build({
    configFile: false,
    logLevel: 'warn',
    root: hier,
    resolve: { alias: { '@board': join(hier, 'boards', o, 'index.ts') } },
    build: {
      outDir: join(ziel, 'viewer', o),
      emptyOutDir: true,
      target: 'es2022',
      assetsInlineLimit: 1_000_000,
      lib: { entry: join(hier, 'src/viewer.ts'), formats: ['iife'], name: 'Brandboard', fileName: () => 'viewer.js', cssFileName: 'viewer' },
    },
  });
}
console.log(`Brandboards: ${boards.length} Board(s), ${index.length} Sucheinträge, Viewer gebaut.`);
