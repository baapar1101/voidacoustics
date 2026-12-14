'use strict';
const fs = require('fs');
const path = require('path');
const { routeFor, canonicalRoute } = require('./seo.js');
const root = path.resolve(__dirname, '../dist');
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
const files = walk(root).filter(file => file.endsWith('.html') && !file.endsWith(path.join('enamad', 'index.html')));
const errors = [];
const titles = new Map();
const descriptions = new Map();
const knownRoutes = new Set(files.map(file => routeFor(path.relative(root, file))));
let products = 0;
for (const file of files) {
  const route = routeFor(path.relative(root, file));
  const html = fs.readFileSync(file, 'utf8');
  const url = 'https://voidacoustics.ir' + canonicalRoute(route);
  if (route === '/' && !html.includes(`<meta name="google-site-verification" content="${require('./google-site-verification.json').token}">`)) errors.push('Missing Google verification tag');
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  if (canonical.length !== 1 || canonical[0][1] !== url) errors.push(`Canonical mismatch: ${route}`);
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  const desc = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
  if (!title || !desc) errors.push(`Missing metadata: ${route}`);
  if (route === canonicalRoute(route)) {
    if (titles.has(title)) errors.push(`Duplicate title: ${route} / ${titles.get(title)}`);
    if (descriptions.has(desc)) errors.push(`Duplicate description: ${route} / ${descriptions.get(desc)}`);
    titles.set(title, route); descriptions.set(desc, route);
  }
  const json = html.match(/<script type="application\/ld\+json" data-void-seo>([\s\S]*?)<\/script>/)?.[1];
  try {
    const data = JSON.parse(json);
    if (!data['@graph'].some(node => node.url === url && /Page$/.test(node['@type']))) errors.push(`Missing WebPage: ${route}`);
    if (data['@graph'].some(node => node['@type'] === 'Product')) products++;
    if (json.includes('voidacoustics.com')) errors.push(`Foreign domain in schema: ${route}`);
    for (const node of data['@graph'].filter(node => node['@type'] === 'BreadcrumbList')) {
      for (const crumb of node.itemListElement) if (!knownRoutes.has(new URL(crumb.item).pathname)) errors.push(`Unknown breadcrumb: ${route}`);
    }
  } catch { errors.push(`Invalid JSON-LD: ${route}`); }
  for (const alternate of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) {
    if (!knownRoutes.has(new URL(alternate[2]).pathname)) errors.push(`Unknown language alternate: ${route}`);
  }
}
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
if (urls.length !== new Set(urls).size) errors.push('Duplicate sitemap URLs');
if (urls.length !== titles.size) errors.push('Sitemap count differs from canonical page count');
for (const url of urls) if (!knownRoutes.has(new URL(url).pathname) || !url.startsWith('https://voidacoustics.ir/')) errors.push(`Unknown sitemap URL: ${url}`);
if (!fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').includes('Sitemap: https://voidacoustics.ir/sitemap.xml')) errors.push('Missing sitemap in robots.txt');
console.log(JSON.stringify({ htmlPages: files.length, canonicalPages: urls.length, productSchemas: products, errors: errors.length }, null, 2));
if (errors.length) { console.error(errors.slice(0, 30).join('\n')); process.exitCode = 1; }
