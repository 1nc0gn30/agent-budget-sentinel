/**
 * Budget runway snapshot: renders the live runway forecast as Markdown.
 * Browser: <script src="runway_snapshot.js"></script> exposes window.RunwaySnapshot.
 * Node: require('./runway_snapshot.js') returns the same API (unit-tested).
 * Pure string builder — no DOM, no network, no secrets. Money values render
 * with 4 decimals; hostile/overlong fields are capped, never thrown on.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.RunwaySnapshot = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX_LINE = 300;

  function money(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return '$' + n.toFixed(4);
  }

  function oneLine(s, cap) {
    var t = String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim();
    var lim = cap || MAX_LINE;
    return t.length > lim ? t.slice(0, lim) + '…' : t;
  }

  function snapshotMarkdown(input) {
    var d = input || {};
    var verdict = String(d.verdict || 'UNKNOWN');
    var lines = ['# Budget Runway Snapshot', ''];
    lines.push('- at: ' + oneLine(d.atIso || new Date().toISOString(), 64));
    lines.push('- spend: ' + money(d.spendUsd) + ' / ceiling ' + money(d.ceilingUsd));
    lines.push('- remaining: ' + money(d.remainingUsd));
    lines.push('- velocity: ' + money(d.velocityPerMin) + '/min');
    lines.push('- verdict: ' + oneLine(verdict, 32));
    if (d.minutesRemaining == null) {
      lines.push('- exhausts in: — (idle, no burn)');
    } else {
      var m = Number(d.minutesRemaining);
      lines.push('- exhausts in: ~' + (isFinite(m) ? m.toFixed(1) : '?') + ' min');
      if (d.etaIso) lines.push('- eta: ' + oneLine(d.etaIso, 64));
    }
    if (d.note) lines.push('', oneLine(d.note, MAX_LINE));
    return lines.join('\n');
  }

  return {
    snapshotMarkdown: snapshotMarkdown,
    money: money
  };
});
