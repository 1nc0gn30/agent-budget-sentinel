import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imported = await import('../public/runway_snapshot.js');
const RS = imported.default || globalThis.RunwaySnapshot;

test('idle state renders headroom without an ETA', () => {
  const md = RS.snapshotMarkdown({ spendUsd: 0, ceilingUsd: 5, remainingUsd: 5, velocityPerMin: 0, verdict: 'IDLE', minutesRemaining: null, atIso: '2026-12-01T00:00:00Z' });
  assert.ok(md.includes('# Budget Runway Snapshot'));
  assert.ok(md.includes('$0.0000'));
  assert.ok(md.includes('$5.0000'));
  assert.ok(md.includes('IDLE'));
  assert.ok(md.includes('idle, no burn'));
});

test('burning state carries verdict, countdown and ETA', () => {
  const md = RS.snapshotMarkdown({ spendUsd: 1.5, ceilingUsd: 5, remainingUsd: 3.5, velocityPerMin: 0.1, verdict: 'TRIPS_WITHIN_HOUR', minutesRemaining: 35, etaIso: '2026-12-01T01:00:00Z', atIso: '2026-12-01T00:25:00Z' });
  assert.ok(md.includes('TRIPS_WITHIN_HOUR'));
  assert.ok(md.includes('~35.0 min'));
  assert.ok(md.includes('2026-12-01T01:00:00Z'));
});

test('hostile and missing inputs never throw and stay bounded', () => {
  const md = RS.snapshotMarkdown({ spendUsd: 'abc', ceilingUsd: null, velocityPerMin: NaN, verdict: '<script>x</script>', minutesRemaining: NaN, atIso: 'x'.repeat(500), note: 'y\n'.repeat(500) });
  assert.ok(typeof md === 'string' && md.length > 0);
  assert.ok(md.split('\n').every((l) => l.length <= 320));
  const empty = RS.snapshotMarkdown(null);
  assert.ok(empty.includes('# Budget Runway Snapshot'));
});

test('deck wires snapshot export with textContent-safe handlers', () => {
  for (const f of ['public/runway_snapshot.js', 'public/budget_engine.js', 'public/index.html']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  for (const needle of ['runway_snapshot.js', 'btnCopyRunway', 'btnDownloadRunway', 'Copy Snapshot', 'Download .md']) {
    assert.ok(html.includes(needle), `index.html missing: ${needle}`);
  }
  const js = fs.readFileSync(path.join(ROOT, 'public/budget_engine.js'), 'utf8');
  for (const needle of ['buildRunwaySnapshot', 'lastRunwayInput', 'RunwaySnapshot.snapshotMarkdown', 'runway-snapshot.md']) {
    assert.ok(js.includes(needle), `budget_engine.js missing: ${needle}`);
  }
  const span = js.slice(js.indexOf('function buildRunwaySnapshot'));
  assert.ok(!/\.innerHTML\s*=/.test(span), 'snapshot handoff must not use innerHTML');
});
