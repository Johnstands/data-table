// @ts-check
import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

/** @param {string} path */
const pkg = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

export default defineConfig({
  site: 'https://johnstands.github.io',
  base: '/data-table',
  integrations: [
    starlight({
      title: 'Data Table',
      description: 'A fast, good-looking React data grid on TanStack Table.',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/Johnstands/data-table' }],
      customCss: ['./src/styles/custom.css'],
      editLink: { baseUrl: 'https://github.com/Johnstands/data-table/edit/main/website/' },
      sidebar: [
        {
          label: 'Getting started',
          items: [
            { label: 'Installation', slug: 'getting-started/installation' },
            { label: 'Quick start', slug: 'getting-started/quick-start' },
            { label: 'Next.js, Tailwind and Mantine', slug: 'getting-started/frameworks' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { label: 'Sorting', slug: 'guides/sorting' },
            { label: 'Filters', slug: 'guides/filters' },
            { label: 'Quick search', slug: 'guides/search' },
            { label: 'Custom cells', slug: 'guides/custom-cells' },
            { label: 'Column tools', slug: 'guides/column-tools' },
            { label: 'Row selection', slug: 'guides/selection' },
            { label: 'Pagination', slug: 'guides/pagination' },
            { label: 'Cell editing', slug: 'guides/editing' },
            { label: 'CSV export', slug: 'guides/export' },
            { label: 'Row details', slug: 'guides/row-details' },
            { label: 'Server mode', slug: 'guides/server-mode' },
            { label: 'Keyboard and screen readers', slug: 'guides/keyboard' },
            { label: 'Theming', slug: 'guides/theming' },
            { label: 'Motion', slug: 'guides/motion' },
            { label: 'Saved views', slug: 'guides/saved-views' },
            { label: 'Large data', slug: 'guides/large-data' },
          ],
        },
        {
          label: 'API reference',
          items: [
            { label: 'Overview', slug: 'reference/overview' },
            { label: 'DataTable props', slug: 'reference/datatable' },
            { label: 'Column meta', slug: 'reference/column-meta' },
            { label: 'Column helpers', slug: 'reference/helpers' },
            { label: 'Filter state', slug: 'reference/filter-state' },
            { label: 'Types', slug: 'reference/types' },
            { label: 'CSS custom properties', slug: 'reference/css-variables' },
            { label: 'Changelog and releases', link: 'https://github.com/Johnstands/data-table/releases', attrs: { target: '_blank' } },
          ],
        },
        { label: 'Roadmap', slug: 'roadmap' },
      ],
    }),
    react(),
  ],
  vite: {
    resolve: {
      // The docs run the grid from this repo's source, so they always show the
      // code on main. Examples import it by its published name, as an app would.
      alias: [
        { find: '@jxyeverfight/data-table/styles.css', replacement: pkg('src/styles/styles.css') },
        { find: /^@jxyeverfight\/data-table$/, replacement: pkg('src/index.ts') },
      ],
      // One copy of React, from the website, for both the docs and the grid source.
      dedupe: ['react', 'react-dom', '@tanstack/react-table'],
    },
  },
});
