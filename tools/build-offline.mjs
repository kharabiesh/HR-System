// يبني نسخة ملف واحد تشتغل بدون إنترنت: npm install ثم npm run build:offline
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const P = fileURLToPath(new URL('..', import.meta.url)).replace(/[\/]$/, '');
const NM = fileURLToPath(new URL('../node_modules/', import.meta.url));
const out = process.argv[2] || P + '/offline/نظام-الإجازات.html';
fs.mkdirSync(out.replace(/[^/]+$/, ''), { recursive: true });

const js = (await esbuild.build({
  entryPoints: [P + '/js/app.js'], bundle: true, format: 'iife', write: false,
  define: { __OFFLINE__: 'true' }, target: ['chrome90', 'safari14', 'firefox90'], charset: 'utf8',
})).outputFiles[0].text;

const b64 = (f) => fs.readFileSync(f).toString('base64');
const fontCss = fs.readFileSync(NM + '@fontsource/ibm-plex-sans-arabic/index.css', 'utf8') + 
  ['600', '700'].map((w) => fs.readFileSync(NM + `@fontsource/ibm-plex-sans-arabic/${w}.css`, 'utf8')).join('\n');
// keep only arabic + latin subsets, inline woff2, drop woff fallback
const faces = fontCss.split('@font-face').slice(1).map((b) => '@font-face' + b.split('}')[0] + '}')
  .filter((f) => /-(arabic|latin)-\d+-normal\.woff2/.test(f))
  .map((f) => f.replace(/src:[^;]+;/, (m) => {
    const file = m.match(/files\/([^)]+\.woff2)/)[1];
    return `src: url(data:font/woff2;base64,${b64(NM + '@fontsource/ibm-plex-sans-arabic/files/' + file)}) format('woff2');`;
  })).join('\n');

let css = fs.readFileSync(P + '/css/styles.css', 'utf8');
const xlsx = fs.readFileSync(NM + 'xlsx/dist/xlsx.full.min.js', 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');

let html = fs.readFileSync(P + '/index.html', 'utf8');
html = html
  .replace(/\s*<link rel="icon"[^>]*>/, '')
  .replace(/\s*<link rel="preconnect"[^>]*>/g, '')
  .replace(/\s*<link href="https:\/\/fonts\.googleapis[^>]*>/, '')
  .replace('<link rel="stylesheet" href="css/styles.css">', () => `<style>\n${faces}\n${css}\n</style>`)
  .replace('src="assets/logo-horizontal.svg"', () => `src="data:image/svg+xml;base64,${b64(P + '/assets/logo-horizontal.svg')}"`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script>${safe(xlsx)}</script>\n<script>\n${safe(js)}\n</script>`);
if (/src="(js|css|assets)\//.test(html) || html.includes('googleapis')) throw new Error('external ref left');
fs.writeFileSync(out, html);
console.log('ok', (fs.statSync(out).size / 1024 / 1024).toFixed(2) + ' MB');
