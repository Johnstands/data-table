// ?scroll opens the scroll benchmark; anything else opens the engine benchmark.
// Each page exports start(): the package's "sideEffects" setting would let the
// bundler drop a page that only ran code on import.
const page = location.search.includes('scroll') ? import('./scroll-page') : import('./engine-page');
void page.then((m) => m.start());
