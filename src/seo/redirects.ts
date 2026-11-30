/**
 * Legacy URL redirects. Framework-free: used by the edge worker, the router and tests.
 *
 *  - dev.meteostat.net/<path>          → /docs/<path> (Docusaurus, .html stripped)
 *  - former cookbook (docs and blog)   → docs cookbook / Python docs
 *  - former blog (/blog, /{locale}/blog) → the closest docs page
 *  - VuePress-era paths (meteostat.github.io) → their current equivalents
 */

/** Former cookbook pages (dev.meteostat.net/cookbook/…) */
export const COOKBOOK_REDIRECTS: Record<string, string> = {
  '/cookbook': '/docs/cookbook',
  '/cookbook/python': '/docs/cookbook',
  '/cookbook/data': '/docs/cookbook',
  '/cookbook/python/location-input': '/docs/python/timeseries#location-input',
  '/cookbook/python/merging-time-series': '/docs/python/timeseries#merging',
  '/cookbook/python/dwd-climate-data': '/docs/cookbook/dwd-climate-data',
  '/cookbook/data/germany-tmax-heatmap': '/docs/cookbook/germany-temperature-heatmap'
};

/** Former blog posts (meteostat.net/{locale}/blog/<slug> and /blog/<slug>) → closest current page */
export const BLOG_REDIRECTS: Record<string, string> = {
  // Cookbook recipes that lived in the blog for a while
  'python-location-input': '/docs/python/timeseries#location-input',
  'merging-time-series-python': '/docs/python/timeseries#merging',
  'dwd-climate-data-python': '/docs/cookbook/dwd-climate-data',
  'germany-temperature-heatmap': '/docs/cookbook/germany-temperature-heatmap',
  // Posts from the former CMS blog (2020–2021)
  'analyze-historical-weather-data-python': '/docs/python',
  'python-library-stable-release': '/docs/python',
  'obtain-weather-data-any-location-python': '/docs/python/points',
  'open-directory-weather-stations': '/docs/data/weather-stations',
  'introduction-meteostat-rapidapi': '/docs/api',
  'meteostat-joins-rapidapi': '/docs/api',
  'shutdown-api-version-1': '/docs/api',
  'relaunching-web-app-cloudflare-workers': '/docs',
  'new-chapter-meteostat': '/docs',
  'climate-data-for-everyone': '/',
  'mild-winter-europe': '/'
};

/**
 * Target for a former blog URL, given the path after /blog ('' for the index, '/<slug>',
 * '/tag/<tag>', '/rss.xml', …). Unknown posts and all tag pages go to the docs.
 */
export function blogRedirect(rest: string): string {
  const clean = rest.replace(/\/+$/, '');
  const slug = clean.match(/^\/([\w-]+)$/)?.[1];
  if (slug && BLOG_REDIRECTS[slug]) return BLOG_REDIRECTS[slug];
  if (clean === '/tag/cookbook') return '/docs/cookbook';
  return '/docs';
}

/** VuePress-era docs (before Docusaurus) → current docs paths (without /docs prefix) */
const LEGACY_PATHS: Record<string, string> = {
  '/guide': '',
  '/sources': '/providers',
  '/bulk': '/data/bulk',
  '/bulk/hourly': '/data/bulk/hourly',
  '/bulk/daily': '/data/bulk/daily',
  '/bulk/monthly': '/data/bulk/monthly',
  '/bulk/normals': '/data/bulk',
  '/bulk/stations': '/data/weather-stations',
  '/python/hourly': '/python/timeseries/hourly',
  '/python/daily': '/python/timeseries/daily',
  '/python/monthly': '/python/timeseries/monthly',
  '/python/point': '/python/points',
  '/python/api/hourly': '/python/api/meteostat.hourly',
  '/python/api/daily': '/python/api/meteostat.daily',
  '/python/api/monthly': '/python/api/meteostat.monthly',
  '/python/api/normals': '/python/api/meteostat.normals',
  '/python/api/point': '/python/api/meteostat.Point',
  '/python/api/units': '/python/api/meteostat.UnitSystem',
  '/python/api/stations': '/python/api/meteostat.stations',
  '/python/api/stations/nearby': '/python/api/meteostat.stations.nearby',
  '/python/api/stations/inventory': '/python/api/meteostat.stations.inventory',
  '/python/api/timeseries': '/python/api/meteostat.TimeSeries',
  '/python/api/timeseries/fetch': '/python/api/meteostat.TimeSeries.fetch',
  '/python/api/timeseries/count': '/python/api/meteostat.TimeSeries.count',
  '/python/api/timeseries/interpolate': '/python/api/meteostat.interpolate'
};

const LEGACY_PREFIXES: [string, string][] = [
  ['/python/api/normals/', '/python/api/meteostat.normals'],
  ['/python/api/stations/', '/python/api/meteostat.stations'],
  ['/python/api/timeseries/', '/python/api/meteostat.TimeSeries']
];

/** Docs pages that moved within /docs (paths without the /docs prefix) */
const MOVED_DOCS: Record<string, string> = {
  // The overview became the docs landing page
  '/overview': ''
};

/** Docs pages replaced by an app page (paths without /docs → app path without locale) */
export const DOCS_TO_APP: Record<string, string> = {
  // Duplicated the app's donate page
  '/donate': '/donate'
};

/** Files that moved under /docs */
const FILES = new Set(['/parameters.json', '/providers.json', '/context7.json', '/llms.txt']);

/**
 * Target for a dev.meteostat.net path (no query/hash), e.g.
 * /formats.html → /docs/formats, /cookbook/data → /docs/cookbook
 */
export function devSiteRedirect(pathname: string): string {
  let p = decodeURIComponent(pathname)
    .replace(/\/index\.html$/, '')
    .replace(/\.html$/, '')
    .replace(/\/+$/, '');
  if (p === '' || p === '/search' || p === '/markdown-page') return '/docs';
  if (FILES.has(p)) return `/docs${p}`;
  if (p.startsWith('/changelog/')) return `/docs${p}`;
  // Docusaurus tag pages only listed cookbook recipes
  if (p === '/tags' || p.startsWith('/tags/')) return '/docs/cookbook';
  if (COOKBOOK_REDIRECTS[p]) return COOKBOOK_REDIRECTS[p];
  if (DOCS_TO_APP[p]) return DOCS_TO_APP[p];
  if (LEGACY_PATHS[p] !== undefined) p = LEGACY_PATHS[p];
  else if (MOVED_DOCS[p] !== undefined) p = MOVED_DOCS[p];
  else {
    const prefix = LEGACY_PREFIXES.find(([from]) => p.startsWith(from));
    if (prefix) p = prefix[1];
  }
  return `/docs${p}`;
}

/**
 * Old paths under /docs: moved pages, pages replaced by an app page (returned without the
 * locale prefix, e.g. /donate), the former Examples section and the former cookbook's structure
 */
export function docsRedirect(pathname: string): string | undefined {
  const p = pathname.replace(/\/+$/, '');
  const rest = p.slice('/docs'.length);
  if (!p.startsWith('/docs/')) return undefined;
  if (DOCS_TO_APP[rest]) return DOCS_TO_APP[rest];
  if (MOVED_DOCS[rest] !== undefined) return `/docs${MOVED_DOCS[rest]}`;
  // The Examples section was renamed to Cookbook
  const examples = rest.match(/^\/examples(\/.*)?$/);
  if (examples) return `/docs/cookbook${examples[1] ?? ''}`;
  // Recipes of the former cookbook (/docs/cookbook/python/…), unless that's the current page
  const recipe = COOKBOOK_REDIRECTS[rest];
  return recipe && recipe !== p ? recipe : undefined;
}
