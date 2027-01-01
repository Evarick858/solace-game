// Packs dist/ into one file, Solace.html, that runs with a double click.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url), read = (p, enc = 'utf8') => readFileSync(new URL(p, root), enc), files = readdirSync(new URL('dist/assets', root));
const font = s => s.replace(/url\((["']?)\/?(?:\.\/)?fonts\/([\w-]+\.woff2)\1\)/g, (_m, _q, f) => `url(data:font/woff2;base64,${read('dist/fonts/' + f, null).toString('base64')})`);
const js = read('dist/assets/' + files.find(f => f.endsWith('.js'))).replace(/<\/script/gi, '<\\/script'), css = font(read('dist/assets/' + files.find(f => f.endsWith('.css'))));
let html = font(read('dist/index.html')).replace(/<script type="module"[^>]*src=[^>]*><\/script>\s*/, '').replace(/<link rel="stylesheet"[^>]*>\s*/, () => `<style>${css}</style>\n`);
html = html.replace('</body>', () => `<script type="text/plain" id="solace-audio">${read('dist/audio/solace.pack', null).toString('base64')}</script>\n<script type="module">${js}</script>\n</body>`); writeFileSync(new URL('Solace.html', root), html); console.log('Solace.html', Math.round(html.length / 1024) + ' KB');
