import { defineConfig } from 'vite';

// Modul unter MODULE_ORIGIN/brandboards/. Suchindex und Export-Viewer baut danach build.ts.
export default defineConfig({
  base: '/brandboards/',
  build: { outDir: '../../dist/modules/brandboards', emptyOutDir: true, target: 'es2022' },
});
