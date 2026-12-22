---
title: Next.js, Tailwind and Mantine
description: Use the grid in a Next.js, Tailwind or Mantine app.
---

The grid ships its own stylesheet and needs no UI library, so the setup is the same in every React app. This page covers the few things that differ.

## Next.js

The package is marked `"use client"`, so `<DataTable>` can be rendered from a server component. Column definitions that contain `cell` or `header` functions can't cross from server to client, though. Put them, and the `<DataTable>` that uses them, in a client file:

```tsx
// app/delegates/DelegatesTable.tsx
'use client';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';

// ...columns and the component, as in the quick start
```

Then fetch the data in the server component and pass it down as `data`.

## Tailwind and Mantine

Every rule in the grid's stylesheet targets its own `.jdt-` classes. Tailwind's preflight and Mantine's global styles don't change the grid, and the grid's styles don't reach outside it or into your custom cells. A Tailwind button or a Mantine `Badge` in a cell keeps its own look.

## Layouts

The grid fits the space its container gives it. In a flex row, a dashboard's main column or a CSS grid cell, it scrolls sideways inside itself instead of making the page wider, so you don't need a wrapper with `min-width: 0` or `contain`. In a container sized by its content, such as an `inline-block`, it is as wide as its columns.

## Following your app's dark mode

The grid is light unless you tell it otherwise. Pass your app's current scheme as `colorScheme`, or `'auto'` to follow the operating system.

With Mantine 7:

```tsx
const { colorScheme } = useMantineColorScheme();

<DataTable colorScheme={colorScheme === 'dark' ? 'dark' : 'light'} /* ... */ />
```

With Tailwind and a `dark` class on `<html>`:

```tsx
const dark = useSyncExternalStore(
  (onChange) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  },
  () => document.documentElement.classList.contains('dark'),
  () => false,
);

<DataTable colorScheme={dark ? 'dark' : 'light'} /* ... */ />
```
