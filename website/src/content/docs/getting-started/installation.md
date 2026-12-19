---
title: Installation
description: Install the grid and its stylesheet.
---

Install the package and TanStack Table:

```bash
npm install @jxyeverfight/data-table @tanstack/react-table
```

`react` and `react-dom` 19 and `@tanstack/react-table` 9 are peer dependencies, so your app provides them.

Import the stylesheet once, for example in your app's root layout or entry file:

```ts
import '@jxyeverfight/data-table/styles.css';
```

That's the only setup. There's no provider to wrap your app in, and no UI library to install.

## Browser support

Filter menus use the browser's native popover, so the grid needs:

- Chromium 114 or later (Chrome, Edge, Opera)
- Safari 17 or later
- Firefox 125 or later

For Tauri apps on macOS, that means macOS 14 or later.

Next: [build your first table](../quick-start/).
