import { defineConfig } from 'vite';

// Jedes Modul baut für sich nach dist/modules/<id>/ und wird unter MODULE_ORIGIN/<id>/ ausgeliefert.
export default defineConfig({
  base: '/splitter/',
  build: { outDir: '../../dist/modules/splitter', emptyOutDir: true, target: 'es2022' },
});
