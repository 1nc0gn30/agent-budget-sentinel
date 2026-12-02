/**
 * Agent Budget Sentinel — shareable calculator deep links.
 * Browser: <script src="calc_deeplink.js"></script> exposes window.CalcDeepLink.
 * Node: require('./calc_deeplink.js') returns the same API (unit-tested).
 * Pure string/param builder — no DOM, no network, no secrets. Hostile and
 * overlong inputs are clamped to safe defaults, never thrown on.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CalcDeepLink = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '2.8.1';

  var DEFAULTS = {
    model: 'gpt-4o',
    promptTokens: 1200,
    completionTokens: 450,
    callCount: 1
  };

  // Allowlist mirrors the calculator <select> option values in index.html.
  var MODELS = [
    'gpt-5', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini', 'o3', 'o1',
    'claude-sonnet-4', 'claude-opus-4', 'claude-3-5-sonnet',
    'gemini-2.5-pro', 'gemini-3.8-flash',
    'deepseek-r1', 'deepseek-v3',
    'ollama/qwen2.5-coder', 'agy/local', 'hermes/local'
  ];

  var MAX_TOKENS = 10000000;
  var MAX_CALLS = 10000;

  function clampInt(v, fallback, min, max) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    n = Math.floor(n);
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function cleanModel(v) {
    var s = String(v == null ? '' : v).slice(0, 64);
    return MODELS.indexOf(s) !== -1 ? s : DEFAULTS.model;
  }

  function parseCalcDeepLink(search) {
    var out = {
      model: DEFAULTS.model,
      promptTokens: DEFAULTS.promptTokens,
      completionTokens: DEFAULTS.completionTokens,
      callCount: DEFAULTS.callCount
    };
    var params = null;
    try {
      var raw = String(search || '');
      if (typeof URLSearchParams === 'undefined') return out;
      params = new URLSearchParams(raw);
    } catch (_e) {
      return out;
    }
    var m = params.get('model');
    if (m) out.model = cleanModel(m);
    if (params.get('prompt') != null) {
      out.promptTokens = clampInt(params.get('prompt'), DEFAULTS.promptTokens, 0, MAX_TOKENS);
    }
    if (params.get('completion') != null) {
      out.completionTokens = clampInt(params.get('completion'), DEFAULTS.completionTokens, 0, MAX_TOKENS);
    }
    if (params.get('calls') != null) {
      out.callCount = clampInt(params.get('calls'), DEFAULTS.callCount, 1, MAX_CALLS);
    }
    return out;
  }

  function buildCalcDeepLink(origin, pathname, opts) {
    var o = opts || {};
    var parts = [];
    var model = String(o.model == null ? '' : o.model).slice(0, 64);
    if (MODELS.indexOf(model) !== -1 && model !== DEFAULTS.model) {
      parts.push('model=' + encodeURIComponent(model));
    }
    var prompt = clampInt(o.promptTokens, DEFAULTS.promptTokens, 0, MAX_TOKENS);
    if (prompt !== DEFAULTS.promptTokens) parts.push('prompt=' + prompt);
    var completion = clampInt(o.completionTokens, DEFAULTS.completionTokens, 0, MAX_TOKENS);
    if (completion !== DEFAULTS.completionTokens) parts.push('completion=' + completion);
    var calls = clampInt(o.callCount, DEFAULTS.callCount, 1, MAX_CALLS);
    if (calls !== DEFAULTS.callCount) parts.push('calls=' + calls);
    var qs = parts.join('&');
    return String(origin || '') + String(pathname || '') + (qs ? '?' + qs : '');
  }

  return {
    VERSION: VERSION,
    DEFAULTS: DEFAULTS,
    MODELS: MODELS,
    parseCalcDeepLink: parseCalcDeepLink,
    buildCalcDeepLink: buildCalcDeepLink
  };
});
