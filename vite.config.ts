import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/shell', emptyOutDir: true, target: 'es2022', cssCodeSplit: false, reportCompressedSize: true },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
