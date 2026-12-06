/**
 * Gelistirme sunucusunun guvenlik davranisi: klasor disina cikis, gizli
 * dosyalar ve bozuk adresler.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveRequestPath, createServer } from '../scripts/serve.mjs';

test('resolveRequestPath klasor disina cikisi ve gizli dosyalari engeller', () => {
  const root = path.join(os.tmpdir(), 'pet-root');
  assert.equal(resolveRequestPath('/', root).filePath, path.join(root, 'index.html'));
  assert.equal(resolveRequestPath('/bundle.json?t=1', root).filePath, path.join(root, 'bundle.json'));
  // %2e%2e URL ayristiricisinca zaten ".." olarak normallestirilir ve kokte kalir.
  assert.equal(resolveRequestPath('/%2e%2e/etc/passwd', root).filePath, path.join(root, 'etc', 'passwd'));
  // %2f ise ayrac sayilmaz; cozulunce ".." olur ve klasor disina cikmaya calisir.
  assert.equal(resolveRequestPath('/..%2fetc/passwd', root).status, 403);
  // Onceki surumdeki onek hatasi: "<kok>-gizli" klasoru "<kok>" ile basladigi icin sunuluyordu.
  assert.equal(resolveRequestPath('/..%2fpet-root-gizli/x.txt', root).status, 403);
  assert.equal(resolveRequestPath('/.git/config', root).status, 404);
  assert.equal(resolveRequestPath('/data/.env', root).status, 404);
  assert.equal(resolveRequestPath('/%E0%A4%A', root).status, 400, 'bozuk yuzde kodlamasi sunucuyu dusurmemeli');
});

test('sunucu bozuk istekte ayakta kalir ve guvenlik basliklari gonderir', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-serve-'));
  fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><p>ok</p>');
  const server = createServer(root);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.close(); fs.rmSync(root, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;

  const bad = await fetch(`${base}/%E0%A4%A`);
  assert.equal(bad.status, 400);

  const ok = await fetch(`${base}/`);
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), '<!doctype html><p>ok</p>');
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');

  const post = await fetch(`${base}/`, { method: 'POST' });
  assert.equal(post.status, 405);
});
