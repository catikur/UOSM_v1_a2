#!/usr/bin/env node
/**
 * Derleme: data/ + src/ -> index.html (tek dosya) + bundle.json + manifest.
 *
 * Tasarim kararlari
 * -----------------
 * 1) index.html KENDI KENDINE YETER: stil, betik ve veri anlik goruntusu
 *    icine gomulur. Disariya hicbir istek atmaz; file:// uzerinden ve
 *    cevrimdisi calisir. Satir ici betik/stil, parmak izli bir Icerik
 *    Guvenlik Politikasi (CSP) ile kilitlenir.
 * 2) bundle.json ayrica yazilir. Uygulama acilista arka planda bunu cekip
 *    daha yeni bir surum varsa sicak degistirir (bkz. src/app.js).
 * 3) Derleme YENIDEN URETILEBILIR: `generatedAt` saat degil, icerik
 *    parmak izine bagli bir kilit dosyasindan gelir. Ayni girdi -> ayni cikti.
 *    Bu sayede `--check` ile CI'da surukleme (drift) yakalanabilir.
 *
 * Asil is scripts/lib/build-core.mjs icindedir ve dosya yazmaz; bu betik
 * yalnizca sonucu yazar ya da (--check) karsilastirir.
 *
 * Kullanim:
 *   node scripts/build.mjs           # uret ve yaz
 *   node scripts/build.mjs --check   # yazma, calisma agacindakiyle karsilastir
 */
import fs from 'node:fs';
import { p } from './lib/paths.mjs';
import { buildOutputs, driftedFiles } from './lib/build-core.mjs';

const CHECK = process.argv.includes('--check');

function main() {
  const { outputs, hash, changed, meta } = buildOutputs();

  if (CHECK) {
    const drifted = driftedFiles(outputs);
    if (drifted.length) {
      console.error('Uretilen dosyalar kaynakla uyumsuz:');
      for (const file of drifted) console.error(`  - ${file}`);
      console.error('\nDuzeltmek icin: npm run build && git add -A');
      process.exit(1);
    }
    console.log('Derleme ciktilari guncel.');
    return;
  }

  for (const [file, content] of Object.entries(outputs)) fs.writeFileSync(p(file), content, 'utf8');

  const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} kB`;
  console.log(`index.html          ${kb(outputs['index.html'])}`);
  console.log(`bundle.json         ${kb(outputs['bundle.json'])}`);
  console.log(`manifest            ${kb(outputs['manifest.webmanifest'])}`);
  console.log(`veri surumu         ${meta.dataVersion}`);
  console.log(`icerik parmak izi   ${hash.slice(0, 16)}${changed ? ' (degisti, generatedAt tazelendi)' : ' (degismedi)'}`);
}

main();
