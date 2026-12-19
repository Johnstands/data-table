import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const root = new URL('.', import.meta.url).pathname;

// Benchmarks run against a production build: React's development build adds
// several times the rendering cost and would measure that instead.
export default defineConfig({
  root,
  plugins: [react()],
  server: { port: 5181, strictPort: true },
  preview: { port: 5181, strictPort: true },
  build: { outDir: `${root}.dist`, emptyOutDir: true },
});
