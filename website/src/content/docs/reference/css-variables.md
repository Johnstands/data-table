---
title: CSS custom properties
description: Theme the grid from CSS instead of props.
---

Set them on `.jdt-root`, or a class you pass with `className`, to theme the grid from CSS instead of props:

```css
.delegates-grid {
  --jdt-accent: #0ea5e9;
  --jdt-border: #d0d7de;
}
```

The [`DataTableTheme`](../types/#datatabletheme) table lists the color properties. These also exist:

| Property | Default | Description |
|---|---|---|
| `--jdt-radius` | `10px` (`md`) | Corner radius of the grid and menus. Set by `radius`. |
| `--jdt-radius-sm` | `6px` (`md`) | Corner radius of inputs, buttons and the focus outline. Set by `radius`. |
| `--jdt-cell-px` | `12px` (`normal`) | Horizontal cell padding. Set by `density`. |
| `--jdt-font-size` | `14px` (`13px` compact) | Cell text size. |
| `--jdt-header-font-size` | `11px` | Header label size. |
| `--jdt-badge-bg` | 14% `accent` | Sort-position badge and pressed AND/OR button. |
| `--jdt-shadow` | soft shadow | Menu and tooltip shadow. |
| `--jdt-motion-scale` | `1` | Multiplies every [motion](../../guides/motion/) duration. Set by `theme.motionScale`. |

The grid fits its container: inside a flex row or a CSS grid cell it takes the space it's given and scrolls sideways inside itself, and in a container sized by its content it is as wide as its columns. No wrapper is needed.

Don't set `--jdt-row-height` or `--jdt-header-height` yourself. The grid writes them from `density`, and its scroll calculations depend on them matching.

The root element also carries `data-density`, `data-radius` and `data-color-scheme` attributes, and `data-motion` while motion is on, if you want to target a mode in your own CSS:

```css
.jdt-root[data-color-scheme='dark'] { --jdt-accent: #38bdf8; }
```
