import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./studio', import.meta.url));

export default defineConfig({
  root,
  base: '/studio/',
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL('./studio-dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        studio: fileURLToPath(new URL('./studio/index.html', import.meta.url)),
        preview: fileURLToPath(new URL('./studio/preview.html', import.meta.url))
      }
    }
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:4173',
      '/moylabs-media.mjs': 'http://127.0.0.1:4173',
      '/project.json': 'http://127.0.0.1:4173',
      '/scenes': 'http://127.0.0.1:4173'
    }
  }
});
