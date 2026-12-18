import fs from 'node:fs';
import path from 'node:path';

const SITE_ORIGIN = 'https://toolshala.in';
const ROOT = process.cwd();

const publicHtmlFiles = fs
  .readdirSync(ROOT, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
  .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).replaceAll(path.sep, '/'));

const excludedHtml = new Set([
  '404.html',
  'components.html',
  'guide.html',
  'tool.html',
  'mock-test/exam.html'
]);

const ignoredDirectories = /^(?:[.]|(?:node_modules|dist|_site|api|netlify|supabase|src|test|tests)\/)/;
const seen = new Set();
const urls = [];

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const toUrl = (route) => `${SITE_ORIGIN}${route}`;

const addUrl = (route, options = {}) => {
  if (!route || route.includes('#')) return;
  const normalizedRoute = route === '/index.html' ? '/' : route;
  const absoluteUrl = normalizedRoute.startsWith('https://') ? normalizedRoute : toUrl(normalizedRoute);
  if (!absoluteUrl.startsWith(SITE_ORIGIN) || seen.has(absoluteUrl)) return;

  seen.add(absoluteUrl);
  urls.push({
    loc: absoluteUrl,
    changefreq: options.changefreq || 'monthly',
    priority: options.priority || '0.60'
  });
};

const attributes = (tag) => Object.fromEntries(
  [...tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)]
    .map(([, key, double, single, bare]) => [key.toLowerCase(), double ?? single ?? bare])
);

const isIndexableHtml = (file) => {
  if (excludedHtml.has(file) || ignoredDirectories.test(file)) return false;
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const markup = head.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const pageUrl = toUrl(file === 'index.html' ? '/' : `/${file}`);
  for (const [tag, kind] of markup.matchAll(/<(meta|link)\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    if (kind.toLowerCase() === 'meta' && /^(robots|googlebot)$/i.test(attrs.name || '') &&
        /(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test(attrs.content || '')) return false;
    if (kind.toLowerCase() === 'link' && /(?:^|\s)canonical(?:$|\s)/i.test(attrs.rel || '') && attrs.href &&
        URL.canParse(attrs.href, pageUrl) && new URL(attrs.href, pageUrl).href !== pageUrl) return false;
  }
  return true;
};

// Static, crawlable HTML pages.
if (publicHtmlFiles.includes('index.html') && isIndexableHtml('index.html')) {
  addUrl('/', { changefreq: 'daily', priority: '1.00' });
}
publicHtmlFiles
  .filter(isIndexableHtml)
  .sort((a, b) => a.localeCompare(b))
  .forEach((file) => {
    if (file === 'index.html') return;

    const isCoreLanding = ['tools.html', 'opportunities.html', 'templates.html', 'career.html', 'guides.html', 'mock-test.html'].includes(file);
    const isLegal = ['privacy.html', 'terms.html', 'disclaimer.html', 'license.html'].includes(file);
    const isMockTest = file.startsWith('mock-test/');
    const isTemplate = file.endsWith('-template.html') || file.includes('template');

    addUrl(`/${file}`, {
      changefreq: isCoreLanding || isMockTest ? 'weekly' : 'monthly',
      priority: isCoreLanding ? '0.90' : isMockTest ? '0.75' : isTemplate ? '0.70' : isLegal ? '0.40' : '0.65'
    });
  });

urls.sort((a, b) => {
  const homeDiff = Number(b.loc === `${SITE_ORIGIN}/`) - Number(a.loc === `${SITE_ORIGIN}/`);
  if (homeDiff !== 0) return homeDiff;
  const priorityDiff = Number(b.priority) - Number(a.priority);
  if (priorityDiff !== 0) return priorityDiff;
  return a.loc.localeCompare(b.loc);
});

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml);
console.log(`Generated sitemap.xml with ${urls.length} URLs.`);
