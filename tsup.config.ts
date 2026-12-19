import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom', '@mantine/core'],
  // Next.js App Router: the table uses hooks, so it must be a client component.
  banner: { js: '"use client";' },
});
