// ?scroll opens the scroll benchmark, ?grid the mounted-grid benchmark,
// ?columns the column-tools and selection benchmark, ?editing the editing benchmark, ?export the CSV
// export benchmark, ?details the row details benchmark, and anything else the engine benchmark. Each page exports start(): the package's
// "sideEffects" setting would let the bundler drop a page that only ran code
// on import.
const query = location.search;
const page = query.includes('scroll')
  ? import('./scroll-page')
  : query.includes('details')
    ? import('./details-page')
  : query.includes('export')
    ? import('./export-page')
  : query.includes('editing')
    ? import('./editing-page')
  : query.includes('columns')
    ? import('./columns-page')
  : query.includes('grid')
    ? import('./grid-page')
    : import('./engine-page');
void page.then((m) => m.start());
