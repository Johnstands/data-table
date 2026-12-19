import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom', '@tanstack/react-table'],
  // Next.js App Router: the grid uses hooks, so it is a client component.
  banner: { js: '"use client";' },
  async onSuccess() {
    mkdirSync('dist', { recursive: true });
    copyFileSync('src/styles/styles.css', 'dist/styles.css');
  },
});
