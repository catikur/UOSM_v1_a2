/**
 * Derlemenin saf cekirdegi: kaynaklari okur, ciktilari BELLEKTE uretir,
 * hicbir dosyaya yazmaz. scripts/build.mjs bunu cagirip yazar; testler ise
 * ayni fonksiyonu calisma agacina dokunmadan kullanir. (Onceden testler
 * build.mjs'i calistirip index.html'i yerinde yeniden yaziyordu; bu da bayat
 * bir index.html'i sessizce "duzeltip" surukleme denetimini etkisiz kiliyordu.)
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { p } from './paths.mjs';
import { loadBundle } from './data.mjs';
import { bundleModules } from './bundle-modules.mjs';

export const SRC_FILES = ['src/engine.js', 'src/icons.js', 'src/app.js'];
export const LOCK_FILE = 'data/build.lock.json';

export const FAVICON = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="1.8"><circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="10" ry="4.5"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(120 12 12)"/></svg>`,
);

/** HTML metin dugumu icinde guvenli hale getirir (sablon degiskenleri icin). */
export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/**
 * JSON'u <script> icine gomerken `</script>` ve satir ayiricilarini kacirir.
 * Aksi halde veri icindeki bir dizge betigi erken kapatabilir.
 */
const LINE_SEPARATORS = new RegExp(`[${String.fromCharCode(0x2028)}${String.fromCharCode(0x2029)}]`, 'g');
export const escapeJsonForScript = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(LINE_SEPARATORS, (ch) => '\\u' + ch.charCodeAt(0).toString(16));

/** CSP icin satir ici blogun parmak izi ('sha256-...'). */
export const cspHash = (text) => `'sha256-${crypto.createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/**
 * Icerik Guvenlik Politikasi. Yalnizca derlemenin kendi urettigi satir ici
 * betik ve stil calisir; dis kaynak, eval, form gonderimi ve <base> yasaktir.
 * Veri tazeleme icin yalnizca ayni kokene (bundle.json) istek atilabilir.
 */
export function buildCsp({ script, styles }) {
  const policy = [
    "default-src 'none'",
    `script-src ${cspHash(script)}`,
    `style-src ${cspHash(styles)}`,
    'img-src data:',
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  // content="..." niteligine kacislamadan yazilir; tek tirnaklar CSP sozdiziminin
  // parcasidir. Cift tirnak/acili parantez/ampersand asla olusmamali.
  if (/["<>&]/.test(policy)) throw new Error('CSP beklenmeyen karakter iceriyor');
  return policy;
}

export function contentHash(bundle, script, styles, template) {
  const { generatedAt, ...stableBundle } = bundle;
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(stableBundle))
    .update(script)
    .update(styles)
    .update(template)
    .digest('hex');
}

function resolveGeneratedAt(hash, now) {
  let lock = null;
  try { lock = JSON.parse(fs.readFileSync(p(LOCK_FILE), 'utf8')); } catch { /* ilk derleme */ }
  if (lock && lock.contentHash === hash) return { generatedAt: lock.generatedAt, changed: false };
  return { generatedAt: now().toISOString(), changed: true };
}

export function buildManifest(meta) {
  return {
    name: meta.app.title,
    short_name: meta.app.shortTitle,
    description: meta.app.description,
    lang: meta.app.locale,
    dir: 'ltr',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0f172a',
    theme_color: meta.app.themeColor,
    icons: [
      { src: `data:image/svg+xml,${FAVICON}`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}

export function render(template, values) {
  const missing = [];
  const output = template.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => {
    if (!(key in values)) { missing.push(key); return match; }
    return values[key];
  });
  if (missing.length) throw new Error(`Sablonda karsiligi olmayan degisken(ler): ${missing.join(', ')}`);
  const unused = Object.keys(values).filter((key) => !template.includes(`{{${key}}}`));
  if (unused.length) throw new Error(`Sablonda kullanilmayan degisken(ler): ${unused.join(', ')}`);
  return output;
}

/**
 * Tum ciktilari bellekte uretir. Dosya yazmaz.
 * @returns {{ outputs: Record<string,string>, hash: string, changed: boolean, meta: object }}
 */
export function buildOutputs({ now = () => new Date() } = {}) {
  const styles = fs.readFileSync(p('src/styles.css'), 'utf8');
  const template = fs.readFileSync(p('src/index.template.html'), 'utf8');
  const script = bundleModules(SRC_FILES, { footer: '\ndocument.addEventListener("DOMContentLoaded", boot);\n' });

  const bundle = loadBundle();
  const hash = contentHash(bundle, script, styles, template);
  const { generatedAt, changed } = resolveGeneratedAt(hash, now);
  bundle.generatedAt = generatedAt;

  const meta = bundle.meta;
  const html = render(template, {
    CSP: buildCsp({ script, styles }), // tirnak/ozel karakter icermez; bkz. buildCsp
    TITLE: escapeHtml(meta.app.title),
    SHORT_TITLE: escapeHtml(meta.app.shortTitle),
    DESCRIPTION: escapeHtml(meta.app.description),
    DISCLAIMER: escapeHtml(meta.disclaimer.long),
    THEME_COLOR: escapeHtml(meta.app.themeColor),
    DATA_VERSION: escapeHtml(meta.dataVersion),
    GENERATED_AT: escapeHtml(generatedAt),
    FAVICON,
    STYLES: styles,
    SCRIPT: script,
    BUNDLE: escapeJsonForScript(bundle),
  });

  const outputs = {
    'index.html': html,
    'bundle.json': `${JSON.stringify(bundle, null, 2)}\n`,
    'manifest.webmanifest': `${JSON.stringify(buildManifest(meta), null, 2)}\n`,
    [LOCK_FILE]: `${JSON.stringify({ contentHash: hash, generatedAt, dataVersion: meta.dataVersion }, null, 2)}\n`,
  };

  return { outputs, hash, changed, meta };
}

/** Calisma agacindaki dosyalardan hangilerinin uretilen ciktiyla uyusmadigini dondurur. */
export function driftedFiles(outputs) {
  return Object.entries(outputs)
    .filter(([file, content]) => {
      let current = null;
      try { current = fs.readFileSync(p(file), 'utf8'); } catch { /* eksik dosya */ }
      return current !== content;
    })
    .map(([file]) => file);
}
