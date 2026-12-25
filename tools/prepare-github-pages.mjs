import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const base = '/';
const build = existsSync('.pages-build/browser/index.html')
  ? '.pages-build/browser'
  : '.pages-build';
if (!existsSync(join(build, 'index.html'))) {
  throw new Error('Angular static output is missing. Build the site first.');
}

await rm('_site', { recursive: true, force: true });
await mkdir('_site', { recursive: true });
await cp(build, '_site', { recursive: true });
await writeFile('_site/.nojekyll', '');

// Pages cannot rewrite unknown URLs to index.html. Restore the original URL
// before Angular starts when the 404 page has forwarded a client-side route.
const restore = `<script>
try {
  var key = 'nestjs-pages-route';
  var route = sessionStorage.getItem(key);
  if (route) {
    sessionStorage.removeItem(key);
    if (route.indexOf('${base}') === 0) history.replaceState(null, '', route);
  }
} catch (_) {}
</script>`;

for (const version of ['v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11']) {
  const source = join('dist', version);
  if (!existsSync(source)) continue;
  const target = join('_site', version);
  await cp(source, target, { recursive: true });
  const htmlPath = join(target, 'index.html');
  let html = await readFile(htmlPath, 'utf8');
  html = html.replace(/<base href="[^"]*"\s*\/?>/, `<base href="${base}${version}/">`);
  html = html.replace(/(\s(?:src|href)=")\/(?!\/)/g, `$1${base}`);
  await writeFile(htmlPath, html.replace('<head>', '<head>' + restore));
}

// Ensure direct requests to all prerendered pages have directory indexes.
const manifest = JSON.parse(await readFile('.pages-build/prerendered-routes.json', 'utf8'));
for (const route of Object.keys(manifest.routes)) {
  const path = route;
  if (path === '/') continue;
  const page = join('_site', path, 'index.html');
  if (!existsSync(page)) throw new Error(`Missing prerendered page: ${relative('_site', page)}`);
}
const index = await readFile('_site/index.html', 'utf8');
await writeFile('_site/index.html', index.replace('<head>', '<head>' + restore));

await writeFile('_site/404.html', `<!doctype html>
<html><head><meta charset="utf-8"><title>Redirecting</title></head>
<body><script>
(function () {
  var base = '${base}';
  var path = location.pathname;
  if (path.indexOf(base) !== 0) return;
  var version = path.slice(base.length).split('/')[0];
  if (!/^v(?:[4-9]|10|11)$/.test(version)) version = '';
  try {
    sessionStorage.setItem('nestjs-pages-route', path + location.search + location.hash);
    location.replace(base + (version ? version + '/' : ''));
  } catch (_) {}
})();
</script><a href="${base}">Documentation home</a></body></html>`);

// Pages does not interpret Netlify's redirect rules. Publish copies of moved
// Markdown files so existing links to those files continue to work.
const redirects = await readFile('src/_redirects', 'utf8');
for (const line of redirects.split('\n')) {
  const match = line.match(/^\/(\S+\.md)\s+\/(\S+\.md)\s+301\s*$/);
  if (!match) continue;
  const [, from, to] = match;
  const target = join('_site', to);
  if (!existsSync(target)) continue;
  const alias = join('_site', from);
  await mkdir(join(alias, '..'), { recursive: true });
  if (!existsSync(alias)) await cp(target, alias);
}
console.log(`Prepared ${Object.keys(manifest.routes).length} pages for ${base}`);
