import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imported = await import('../public/calc_deeplink.js');
const CDL = imported.default || globalThis.CalcDeepLink;

test('valid deep link round-trips model, tokens and calls', () => {
  const parsed = CDL.parseCalcDeepLink('?model=o1&prompt=5000&completion=250&calls=12');
  assert.deepEqual(parsed, { model: 'o1', promptTokens: 5000, completionTokens: 250, callCount: 12 });
  const url = CDL.buildCalcDeepLink('http://127.0.0.1:8110', '/', parsed);
  assert.equal(url, 'http://127.0.0.1:8110/?model=o1&prompt=5000&completion=250&calls=12');
});

test('unknown model and empty query fall back to estimator defaults', () => {
  assert.deepEqual(CDL.parseCalcDeepLink('?model=xx-evil'), { model: 'gpt-4o', promptTokens: 1200, completionTokens: 450, callCount: 1 });
  assert.deepEqual(CDL.parseCalcDeepLink(''), { model: 'gpt-4o', promptTokens: 1200, completionTokens: 450, callCount: 1 });
  assert.deepEqual([...CDL.MODELS].length > 0, true);
  assert.ok(CDL.MODELS.includes('gpt-4o'));
});

test('out-of-range numerics clamp to input bounds, never throw', () => {
  const parsed = CDL.parseCalcDeepLink('?prompt=-5&completion=99999999999&calls=0');
  assert.equal(parsed.promptTokens, 0);
  assert.equal(parsed.completionTokens, 10000000);
  assert.equal(parsed.callCount, 1);
  assert.equal(CDL.buildCalcDeepLink('http://x', '/', { model: 'gpt-4o', promptTokens: 1200, completionTokens: 450, callCount: 1 }), 'http://x/');
  assert.equal(CDL.buildCalcDeepLink('http://x', '/', { model: 'xx', promptTokens: 'abc', completionTokens: NaN, callCount: null }), 'http://x/');
});

test('hostile inputs stay bounded strings with no script sinks', () => {
  const parsed = CDL.parseCalcDeepLink('?model=<script>alert(1)</script>&prompt=12abc&calls=3.9');
  assert.equal(parsed.model, 'gpt-4o');
  assert.equal(parsed.promptTokens, 1200);
  assert.equal(parsed.callCount, 3);
  const src = fs.readFileSync(path.join(ROOT, 'public', 'calc_deeplink.js'), 'utf8');
  assert.doesNotMatch(src, /\.innerHTML\s*=/);
  assert.doesNotMatch(src, /\beval\s*\(/);
  assert.doesNotMatch(src, /\bnew\s+Function\b/);
});

test('deck wires calculator share link with textContent-safe handlers', () => {
  for (const f of ['public/calc_deeplink.js', 'public/budget_engine.js', 'public/index.html']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  for (const needle of ['calc_deeplink.js', 'btnCopyCalcLink', 'Copy Share Link']) {
    assert.ok(html.includes(needle), `index.html missing: ${needle}`);
  }
  const js = fs.readFileSync(path.join(ROOT, 'public/budget_engine.js'), 'utf8');
  for (const needle of ['applyCalcDeepLink', 'initCalcShareLink', 'CalcDeepLink.parseCalcDeepLink', 'CalcDeepLink.buildCalcDeepLink']) {
    assert.ok(js.includes(needle), `budget_engine.js missing: ${needle}`);
  }
  const span = js.slice(js.indexOf('function applyCalcDeepLink'));
  assert.ok(!/\.innerHTML\s*=/.test(span), 'deep-link handoff must not use innerHTML');
});
