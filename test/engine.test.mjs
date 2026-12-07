import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIcd, isWellFormedIcd, renderTemplate, evaluatePredicate,
  resolveCodeSet, matchCode, resolveMarker, icdHasPrefix, icdMatches,
  compareDataVersion, isNewerBundle, createBundle,
} from '../src/engine.js';
import { loadBundle } from '../scripts/lib/data.mjs';
import { bundle, newWizard } from './helpers.mjs';

test('normalizeIcd bosluk, ayrac ve kucuk harfi temizler', () => {
  assert.equal(normalizeIcd('  c34 '), 'C34');
  assert.equal(normalizeIcd('c-50.9'), 'C50.9');
  assert.equal(normalizeIcd('e21 0'), 'E21.0');
  assert.equal(normalizeIcd(null), '');
});

test('normalizeIcd ondalik virgulu ve noktasiz alt kodu kanonik bicime getirir', () => {
  // Turkce klavyede ondalik ayirac virguldur; onceden "C50,9" reddediliyordu.
  assert.equal(normalizeIcd('c50,9'), 'C50.9');
  assert.equal(normalizeIcd('C509'), 'C50.9');
  assert.equal(normalizeIcd('E210'), 'E21.0');
  assert.equal(normalizeIcd('C34.'), 'C34');
  assert.equal(normalizeIcd('C7A1'), 'C7A.1');
  for (const raw of ['c50,9', 'C509', 'E210', 'C34.']) {
    assert.ok(isWellFormedIcd(normalizeIcd(raw)), `${raw} kabul edilmeliydi`);
  }
  assert.ok(!isWellFormedIcd(normalizeIcd('C34..1')));
  assert.ok(!isWellFormedIcd(normalizeIcd('C3.41')));
});

test('ICD onek karsilastirmasi nokta yazimindan bagimsizdir', () => {
  assert.ok(icdHasPrefix('C43.1', 'C43'));
  assert.ok(icdHasPrefix('E34.0', 'E340'));
  assert.ok(icdHasPrefix('E340', 'E34.0'));
  assert.ok(!icdHasPrefix('C50.9', 'C43'));
  assert.equal(matchCode(bundle, 'net-tanilar', 'E34.0').entry.code, 'E34.0');
  assert.equal(matchCode(bundle, 'net-tanilar', normalizeIcd('E340')).entry.code, 'E34.0');
});

test('normalizeIcd Turkce harfleri ASCII karsiligina cevirir', () => {
  // Turkce klavyede 'ı' ve 'İ' ICD kodlarinda yanlislikla uretilebiliyor.
  assert.equal(normalizeIcd('ı21'), 'I21');
  assert.equal(normalizeIcd('İ21'), 'I21');
});

test('isWellFormedIcd bicim denetimi yapar', () => {
  for (const good of ['C34', 'C50.9', 'E21.0', 'R97.2', 'C7A', 'D3A', 'G40']) {
    assert.ok(isWellFormedIcd(good), `${good} gecerli olmaliydi`);
  }
  for (const bad of ['', 'C', 'C3', 'HELLO', '34C', 'C34..1', '<IMG SRC=X>']) {
    assert.ok(!isWellFormedIcd(bad), `${bad} gecersiz olmaliydi`);
  }
});

test('renderTemplate bilinen belirtecleri doldurur, bilinmeyeni korur', () => {
  const ctx = { code: 'C34', params: { indication: 'Evreleme' }, marker: { label: 'CEA artisi' } };
  assert.equal(renderTemplate('Kod: {code}', ctx), 'Kod: C34');
  assert.equal(renderTemplate('{params.indication}', ctx), 'Evreleme');
  assert.equal(renderTemplate('{marker.label}', ctx), 'CEA artisi');
  assert.equal(renderTemplate('{bilinmeyen}', ctx), '{bilinmeyen}');
});

test('evaluatePredicate mantiksal isleclari degerlendirir', () => {
  const ctx = { code: 'C43.1', tracerId: 'fdg' };
  assert.ok(evaluatePredicate({ icdStartsWith: ['C43'] }, ctx));
  assert.ok(!evaluatePredicate({ icdStartsWith: ['C50'] }, ctx));
  assert.ok(evaluatePredicate({ allOf: [{ icdStartsWith: ['C43'] }, { tracerIs: ['fdg'] }] }, ctx));
  assert.ok(evaluatePredicate({ not: { tracerIs: ['psma'] } }, ctx));
  assert.ok(evaluatePredicate(null, ctx), 'kosul yoksa gorunur kabul edilir');
});

test('icdStartsWith kategori araligini ("C00-C32") destekler', () => {
  assert.ok(icdMatches('C18.7', 'C00-C32'));
  assert.ok(icdMatches('C00', 'C00-C32'));
  assert.ok(icdMatches('C32.9', 'C00-C32'), 'uc deger dahil');
  assert.ok(!icdMatches('C34', 'C00-C32'));
  assert.ok(!icdMatches('C7A', 'C00-C32'));
  assert.ok(!icdMatches('D10', 'C00-C32'));
  assert.ok(icdMatches('D48.9', 'D48.9'), 'aralik olmayan oge onek gibi davranir');
  assert.ok(!icdMatches('D48', 'D48.9'));
  assert.ok(evaluatePredicate({ icdStartsWith: ['C00-C32', 'C80'] }, { code: 'C25.1' }));
  assert.ok(!evaluatePredicate({ icdStartsWith: ['C00-C32', 'C80'] }, { code: 'C50.9' }));
});

test('evaluatePredicate bilinmeyen isleci sessizce gecmez', () => {
  assert.throws(() => evaluatePredicate({ uydurmaislec: [1] }, {}), /Bilinmeyen kosul isleci/);
});

test('resolveCodeSet extends zincirini birlestirir', () => {
  const base = resolveCodeSet(bundle, 'tablo-1');
  const derived = resolveCodeSet(bundle, 'naf-onkolojik');
  assert.equal(derived.codes.length, base.codes.length + 1, 'naf kumesi tablo-1 + C61 olmali');
  assert.ok(derived.codes.some((c) => c.code === 'C61'));
  assert.ok(derived.codes.some((c) => c.code === 'C34'), 'miras alinan kodlar korunmali');
});

test('matchCode en uzun oneki secer', () => {
  assert.equal(matchCode(bundle, 'tablo-1', 'C349').entry.code, 'C34');
  assert.equal(matchCode(bundle, 'tablo-1', 'C34.1').entry.code, 'C34');
  assert.equal(matchCode(bundle, 'net-tanilar', 'C7A').entry.code, 'C7A');
  assert.equal(matchCode(bundle, 'tablo-1', 'C99').matched, false);
});

test('resolveMarker ICD koduna gore belirtec secer', () => {
  assert.match(resolveMarker(bundle, 'C50.9', 'fdg').label, /CA 15-3/);
  assert.match(resolveMarker(bundle, 'C18', 'fdg').label, /CA 19-9/);
  assert.equal(resolveMarker(bundle, 'C99', 'fdg').label, bundle.tumorMarkers.default.label);
});

test('Wizard basta start dugumunde ve geri alinamaz durumda', () => {
  const wizard = newWizard();
  const view = wizard.currentView();
  assert.equal(view.kind, 'question');
  assert.equal(view.nodeId, 'start');
  assert.equal(wizard.canGoBack, false);
  assert.equal(view.options.length, bundle.tracers.tracers.length);
});

test('Wizard tanimsiz secenekte hata firlatir', () => {
  assert.throws(() => newWizard().choose('olmayan-secenek'), /Tanimsiz secenek/);
});

test('Wizard gecersiz secimde geri alma gecmisini kirletmez', () => {
  const wizard = newWizard();
  assert.throws(() => wizard.choose('olmayan-secenek'));
  assert.equal(wizard.canGoBack, false, 'hatali secim gecmise yazilmamali');
  wizard.choose('fdg');
  assert.throws(() => wizard.choose('fdg'), /secim yapilamaz/);
  assert.equal(wizard.history.length, 1);
});

test('submitIcd yanlis adimda durumu degistirmez', () => {
  const wizard = newWizard();
  const result = wizard.submitIcd('C34');
  assert.equal(result.ok, false);
  assert.equal(wizard.state.code, '');
  assert.equal(wizard.canGoBack, false);
});

test('compareDataVersion surumleri sayisal karsilastirir', () => {
  assert.ok(compareDataVersion('2024.04.30+2', '2024.04.30+1') > 0);
  assert.ok(compareDataVersion('2024.04.30+10', '2024.04.30+9') > 0, '+10, +9\'dan yeni olmali (metin karsilastirmasi degil)');
  assert.ok(compareDataVersion('2024.05.01+1', '2024.04.30+9') > 0);
  assert.equal(compareDataVersion('2024.04.30+1', '2024.04.30+1'), 0);
  assert.equal(compareDataVersion('bozuk', '2024.04.30+1'), null);
});

test('isNewerBundle eski veya taninmayan paketi kabul etmez', () => {
  const current = { meta: { dataVersion: '2024.04.30+2' }, generatedAt: '2026-09-21T00:00:00.000Z' };
  const at = (dataVersion, generatedAt) => ({ meta: { dataVersion }, generatedAt });
  assert.equal(isNewerBundle(at('2024.04.30+3', '2026-01-01T00:00:00.000Z'), current), true);
  assert.equal(isNewerBundle(at('2024.04.30+1', '2027-01-01T00:00:00.000Z'), current), false, 'eski veri surumu geri alinmamali');
  assert.equal(isNewerBundle(at('2024.04.30+2', '2026-10-01T00:00:00.000Z'), current), true, 'ayni surumde yeni derleme');
  assert.equal(isNewerBundle(at('2024.04.30+2', '2026-09-21T00:00:00.000Z'), current), false, 'ayni paket');
  assert.equal(isNewerBundle(at('2024.04.30+2', '2026-01-01T00:00:00.000Z'), current), false, 'ayni surumde eski derleme');
  assert.equal(isNewerBundle(at('yeni', '2027-01-01T00:00:00.000Z'), current), false);
  assert.equal(isNewerBundle(null, current), false);
});

test('createBundle eksik veya bozuk paketi reddeder', () => {
  const good = loadBundle();
  assert.doesNotThrow(() => createBundle(good));
  assert.throws(() => createBundle(null), /bulunamadi/);
  assert.throws(() => createBundle({ ...good, rules: undefined }), /rules/);
  assert.throws(() => createBundle({ ...good, rules: { ...good.rules, entryNode: 'yok' } }), /entryNode/);
  assert.throws(() => createBundle({ ...good, quickPicks: [] }), /quickPicks/);
  assert.throws(() => createBundle({ meta: { dataVersion: '2024.04.30+9' } }), /eksik veya bozuk/);
});
