/**
 * Bündelt den Server zu einer Datei und komprimiert die statischen Builds vor.
 * Abhängigkeiten mit nativen Teilen (sharp) bleiben extern und kommen aus node_modules.
 */
import { build } from 'esbuild';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

await build({
  entryPoints: ['server/index.ts'],
  outfile: 'dist/server/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  sourcemap: true,
  logLevel: 'warning',
});

const COMPRESS = /\.(js|css|html|svg|json|txt|webmanifest)$/;
async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (COMPRESS.test(e.name)) out.push(p);
  }
  return out;
}
let n = 0;
for (const root of ['dist/shell', 'dist/modules']) {
  for (const f of await walk(root).catch(() => [])) {
    if ((await stat(f)).size < 1024) continue;
    const buf = await readFile(f);
    await writeFile(`${f}.br`, brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
    await writeFile(`${f}.gz`, gzipSync(buf, { level: 9 }));
    n++;
  }
}
console.log(`Server gebündelt, ${n} Dateien vorkomprimiert.`);
