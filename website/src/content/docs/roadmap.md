---
title: Roadmap
description: What the grid does now, what's planned next, and what it won't do.
---

The aim is a grid with everything a serious data grid needs: sorting, filtering, column tools, editing, export and row details, in a package that installs into any React 19 app. Releases come in stages, and each one keeps the API of the last: new features are new props and column options, not changes to existing ones.

This is the current plan, not a promise of dates or of order.

## Available now

**0.1:**
- 100,000 rows in the browser with virtual scrolling on both axes
- Sorting by one or several columns, by each column's real type
- Column filters: text, number, date and an Excel-style checklist
- A quick search across every column
- Spreadsheet-style keyboard focus and screen-reader support
- Themes: light, dark or following the system, accent color, density and corner roundness
- Controlled or uncontrolled sort, filter and search state, with filters saved as plain JSON

**0.2:**
- [Column tools](../guides/column-tools/): resize, move, pin left or right, hide and show, autosize, and a menu on every column
- Column groups (nested headers)
- [Row selection](../guides/selection/) with checkboxes, one row or many
- [Pagination](../guides/pagination/) as an option alongside virtual scrolling
- All of the above as controlled or uncontrolled state, so a user's arrangement can be saved

**0.3:**
- [Cell editing](../guides/editing/): text, number, date and select editors, or your own; saved right away or with a Save button; validation; failed saves kept with their message
- [CSV export](../guides/export/) from a toolbar button or the ref: the rows and columns on screen, or the selected rows, as spreadsheet-ready values

**0.4:**
- [Row details](../guides/row-details/): a panel under any row with a nested grid or your own content, sized to fit, kept in view while columns scroll sideways, and reachable by keyboard
- `height="auto"`, so a small grid is as tall as its rows

**0.5:**
- [Server mode](../guides/server-mode/): your code fetches each page, sort, filter and search from a database, through a fetch function or your own fetching; loading and error states with Retry; checklist values from your app; select all matching rows; CSV export that fetches every page

**0.6:**
- [Motion](../guides/motion/), off by default: menus fade in and out, row details slide open, and small feedback on sorting, ticking, saving and new pages; follows the system's reduced-motion setting

**0.7:**
- Fits for host apps: `loading` without server mode, a `footer` bar beside the pager and `toolbarEnd` for your own controls, `striped` rows and `columnBorders`
- The grid fits flex and grid layouts with no wrapper; custom cells redraw when `meta` changes, and `meta` can be typed once for the app; toolbar controls are named after the grid

**0.8:**
- Turn the [column menu](../guides/column-tools/#turning-the-menu-off) off for the whole grid (`columnMenu={false}`) or one column (`meta.menu`)

## Planned

Not yet assigned to a release:

- Saving a user's view between visits (saving is already possible with [controlled state](../guides/saved-views/))
- Controls inside a cell that render outside it, such as a dropdown that portals to `document.body`, working with the grid's keyboard handling
- CSS custom properties as `theme` values in every key, and a recipe for matching Mantine's colors
- Filter buttons that show without hovering, for touch screens
- A breakpoint below which pinned columns stop pinning, for phones

## Not planned

- Heavy spreadsheet-style features: pivot tables, row grouping with aggregation, built-in charts, Excel export, range selection and clipboard
- Versions for Vue, Angular or plain JavaScript
- Mobile-specific layouts, such as turning rows into cards on narrow screens

To ask for something, [open an issue on GitHub](https://github.com/Johnstands/data-table/issues).
