'use strict';
const SITE = 'https://voidacoustics.ir';
const googleVerification = require('./google-site-verification.json').token;
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const text = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&(?:nbsp|zwnj);/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, ' ').trim();
const attr = (tag, key) => tag.match(new RegExp(`\\b${key}=["']([^"']*)["']`, 'i'))?.[1] || '';
const meta = (html, key) => {
  const tag = [...html.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]).find(tag => attr(tag, 'name') === key || attr(tag, 'property') === key);
  return tag ? text(attr(tag, 'content')) : '';
};
const routeFor = file => '/' + file.replace(/\\/g, '/').replace(/index\.html$/, '');
const canonicalRoute = route => route.replace('/insights/baziquefestival/', '/insights/bazique2025/');
const editorial = {
  '/': ['سیستم صوتی حرفه‌ای وید | طراحی، مشاوره و خرید تجهیزات', 'انتخاب و خرید بلندگو، ساب‌ووفر و آمپلی‌فایر وید اکوستیکس؛ مشاوره طراحی و اجرای سیستم صوتی برای فضاهای مسکونی، اداری، تجاری و تفریحی.'],
  '/products/': ['محصولات وید اکوستیکس | بلندگو، ساب‌ووفر و آمپلی‌فایر', 'مدل‌های بلندگو، ساب‌ووفر و آمپلی‌فایر وید اکوستیکس را با مشخصات فنی بررسی کنید و برای انتخاب و خرید سیستم صوتی مناسب پروژه مشاوره بگیرید.'],
  '/contact/': ['تماس با وید اکوستیکس | مشاوره پروژه و خرید سیستم صوتی', 'برای مشاوره طراحی و اجرای پروژه صوتی یا خرید تجهیزات وید اکوستیکس با ۰۹۹۰۱۰۴۶۵۹۶ تماس بگیرید یا درخواست تماس ثبت کنید. نشانی دفتر در اصفهان.'],
  '/design/': ['طراحی و اجرای سیستم صوتی | مشاوره پروژه با وید اکوستیکس', 'از انتخاب بلندگو تا طراحی و اجرای سیستم صوتی متناسب با معماری و کاربری فضا؛ برای پروژه مسکونی، اداری، تجاری یا تفریحی درخواست مشاوره ثبت کنید.'],
  '/about/': ['درباره وید اکوستیکس | طراحی و مهندسی صدای حرفه‌ای', 'با رویکرد وید اکوستیکس در طراحی و مهندسی سیستم‌های صوتی، خانواده محصولات و کاربردهای آن در فضاهای معماری، تجاری و سرگرمی آشنا شوید.'],
  '/discover/': ['کاربرد سیستم‌های صوتی وید | از خانه تا هتل و مجموعه تفریحی', 'راهکارهای صوتی وید اکوستیکس برای خانه، هتل، رستوران، فروشگاه و فضاهای تفریحی را بررسی کنید و برای انتخاب سیستم متناسب با پروژه مشاوره بگیرید.'],
  '/resources/': ['منابع و مستندات وید اکوستیکس | مشخصات و راهنمای فنی', 'به مشخصات فنی، راهنماها و فایل‌های محصولات وید اکوستیکس دسترسی پیدا کنید؛ اطلاعات موردنیاز برای انتخاب تجهیزات و طراحی پروژه‌های صوتی.'],
  '/insights/': ['پروژه‌ها و مطالب تخصصی صوت | وید اکوستیکس', 'پروژه‌ها، کاربردها و مطالب تخصصی درباره سیستم‌های صوتی وید اکوستیکس را بخوانید و برای طراحی فضای خود ایده بگیرید.']
};
function pageInfo(html, route) {
  const en = route.startsWith('/en/');
  let title = text(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]) || (en ? 'Void Acoustics' : 'وید اکوستیکس');
  let description = meta(html, 'description');
  if (!en && editorial[route]) [title, description] = editorial[route];
  const persianLetters = (description.match(/[\u0600-\u06ff]/g) || []).length;
  const latinLetters = (description.match(/[a-z]/gi) || []).length;
  if (!description || (!en && (persianLetters < 12 || latinLetters > persianLetters))) {
    const label = title.split('|')[0].trim();
    description = en ? `Explore ${label} from Void Acoustics. View product information and request advice on equipment selection and sound system design for your project.`
      : `اطلاعات و مشخصات ${label} را بررسی کنید؛ برای انتخاب تجهیزات، خرید و طراحی سیستم صوتی متناسب با پروژه خود از تیم وید اکوستیکس مشاوره بگیرید.`;
  }
  let image = meta(html, 'og:image');
  if (image) {
    image = image.replace(/^https?:\/\/(?:www\.)?voidacoustics\.com/, SITE);
    image = new URL(image, SITE).href;
  }
  return { route, en, title, description, image };
}
function enhanceSeo(html, info, index) {
  info = index.get(canonicalRoute(info.route)) || info;
  const { route, en, title, description, image } = info;
  const url = SITE + route;
  const faRoute = en ? route.slice(3) : route;
  const enRoute = '/en' + faRoute;
  const home = en ? '/en/' : '/';
  let out = html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, tag => attr(tag, 'rel') === 'canonical' || attr(tag, 'hreflang') ? '' : tag)
    .replace(/<meta\b[^>]*>/gi, tag => /^(?:description|robots|twitter:)/.test(attr(tag, 'name')) || /^og:/.test(attr(tag, 'property')) ? '' : tag);
  const organization = {
    '@type': 'LocalBusiness', '@id': SITE + '/#organization', name: 'وید اکوستیکس', alternateName: 'Void Acoustics', url: SITE + '/',
    telephone: '+989901046596', email: 'info@voidacoustics.ir',
    address: { '@type': 'PostalAddress', addressCountry: 'IR', addressRegion: 'اصفهان', addressLocality: 'اصفهان', streetAddress: 'خلجا، خیابان شیخ بهایی، بن بست مینا ۲۹، پلاک ۴۷۵، ساختمان ایزدی' }
  };
  const crumbs = [{ '@type': 'ListItem', position: 1, name: en ? 'Home' : 'خانه', item: SITE + home }];
  const segments = route.slice(home.length).split('/').filter(Boolean);
  for (let i = 0; i < segments.length; i++) {
    const parent = home + segments.slice(0, i + 1).join('/') + '/';
    if (!index.has(parent)) continue;
    crumbs.push({ '@type': 'ListItem', position: crumbs.length + 1, name: index.get(parent).title.split('|')[0].trim(), item: SITE + parent });
  }
  const graph = [organization,
    { '@type': 'WebSite', '@id': SITE + home + '#website', url: SITE + home, name: en ? 'Void Acoustics' : 'وید اکوستیکس', inLanguage: en ? 'en' : 'fa-IR', publisher: { '@id': organization['@id'] } },
    { '@type': faRoute === '/contact/' ? 'ContactPage' : faRoute === '/about/' ? 'AboutPage' : 'WebPage', '@id': url + '#webpage', url, name: title, description, inLanguage: en ? 'en' : 'fa-IR', isPartOf: { '@id': SITE + home + '#website' }, breadcrumb: { '@id': url + '#breadcrumb' }, ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: image } } : {}) },
    { '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: crumbs }
  ];
  // Technical product pages have no fabricated prices, availability or ratings.
  if (/^\/products\/[^/]+\/[^/]+\/$/.test(faRoute)) {
    graph.push({ '@type': 'Product', '@id': url + '#product', url, name: title.split('|')[0].trim(), description, brand: { '@type': 'Brand', name: 'Void Acoustics' }, ...(image ? { image } : {}) });
    graph[2].mainEntity = { '@id': url + '#product' };
  }
  const tags = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:locale" content="${en ? 'en_GB' : 'fa_IR'}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${en ? 'Void Acoustics' : 'وید اکوستیکس'}">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${url}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escape(title)}">`,
    `<meta name="twitter:description" content="${escape(description)}">`,
    ...(image ? [`<meta property="og:image" content="${escape(image)}">`, `<meta name="twitter:image" content="${escape(image)}">`] : [])
  ];
  if (route === '/') tags.push(`<meta name="google-site-verification" content="${escape(googleVerification)}">`);
  if (index.has(faRoute) && index.has(enRoute)) {
    for (const [language, destination] of [['fa', faRoute], ['en', enRoute], ['x-default', faRoute]]) tags.push(`<link rel="alternate" hreflang="${language}" href="${SITE}${destination}">`);
  }
  tags.push(`<script type="application/ld+json" data-void-seo>${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`);
  out = out.replace(/<\/head>/i, tags.join('\n') + '\n</head>');
  return out;
}
function sitemap(index) {
  const urls = [...index.values()].filter(info => info.route === canonicalRoute(info.route)).sort((a, b) => a.route.localeCompare(b.route)).map(info => {
    const fa = info.en ? info.route.slice(3) : info.route;
    const en = '/en' + fa;
    const alternates = index.has(fa) && index.has(en) ? [['fa', fa], ['en', en], ['x-default', fa]].map(([lang, route]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}${route}"/>`).join('') : '';
    return `<url><loc>${SITE}${info.route}</loc>${alternates}</url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}
const robots = `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /enamad/\nDisallow: /*?s=\nDisallow: /wp-json/\n\nSitemap: ${SITE}/sitemap.xml\n`;
module.exports = { pageInfo, routeFor, canonicalRoute, enhanceSeo, sitemap, robots };
