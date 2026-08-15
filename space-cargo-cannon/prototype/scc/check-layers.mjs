/* check-layers.mjs — enforce the layer law from ARCHITECTURE.md.
 *
 * Run:  node space-cargo-cannon/prototype/scc/check-layers.mjs
 * Exit: 0 clean, 1 violations found.
 *
 * WHY THIS IS A SCRIPT AND NOT A LIST OF GREPS. ARCHITECTURE.md originally
 * stated L.1-L.6 as grep one-liners. They matched their own explanatory
 * comments — every rule "failed" on the sentence describing it. A check that
 * reports false positives is worse than no check: it gets run once, disbelieved,
 * and never run again. This strips comments and string literals first, so a hit
 * is a real hit.
 *
 * Anchors to its own directory, so it runs from any CWD (Rule 1).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));

/* ── Source scanning ───────────────────────────────────────────────────────── */

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'vendor' || name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js') || name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/* Blank out block comments, line comments and string literals, preserving line
 * structure so reported line numbers stay true. Not a real parser — it does not
 * need to be. It needs to not match the word "AudioContext" inside a sentence
 * explaining that there is no AudioContext here. */
function stripNonCode(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let state = 'code';   // code | block | line | sq | dq | tpl
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '*') { state = 'block'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '/') { state = 'line';  out += '  '; i += 2; continue; }
      if (c === "'")  { state = 'sq';  out += ' '; i++; continue; }
      if (c === '"')  { state = 'dq';  out += ' '; i++; continue; }
      if (c === '`')  { state = 'tpl'; out += ' '; i++; continue; }
      out += c; i++; continue;
    }
    if (state === 'block') {
      if (c === '*' && d === '/') { state = 'code'; out += '  '; i += 2; continue; }
      out += c === '\n' ? '\n' : ' '; i++; continue;
    }
    if (state === 'line') {
      if (c === '\n') { state = 'code'; out += '\n'; i++; continue; }
      out += ' '; i++; continue;
    }
    /* string states */
    if (c === '\\') { out += '  '; i += 2; continue; }
    if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"') ||
        (state === 'tpl' && c === '`')) { state = 'code'; out += ' '; i++; continue; }
    out += c === '\n' ? '\n' : ' '; i++;
  }
  return out;
}

/* The checker excludes itself. stripNonCode blanks comments and strings but not
 * REGEX literals, so this file's own patterns read as live references to the
 * things it forbids. Rather than teach the stripper to parse regex — which is
 * genuinely ambiguous in JS without a full parser — the one file that mentions
 * every banned token on purpose simply opts out. */
const SELF = 'check-layers.mjs';

const files = walk(ROOT)
  .map((path) => {
    const raw = readFileSync(path, 'utf8');
    return { path, rel: relative(ROOT, path).replace(/\\/g, '/'), raw, code: stripNonCode(raw) };
  })
  .filter((f) => f.rel !== SELF);

const violations = [];
const report = (rule, file, line, msg) =>
  violations.push({ rule, file, line, msg });

/* Find a pattern in code-only text, returning [{line, text}]. */
function hits(file, re) {
  const found = [];
  file.code.split('\n').forEach((text, idx) => {
    re.lastIndex = 0;
    if (re.test(text)) found.push({ line: idx + 1, text: text.trim() });
  });
  return found;
}

/* Every `from '...'` / `import '...'` specifier in a file. */
function importsOf(file) {
  const out = [];
  const re = /(?:from|import)\s+['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(file.code)) !== null) out.push(m[1]);
  return out;
}

const inDir = (file, d) => file.rel === d || file.rel.startsWith(d + '/');

/* ── L.1  core/ imports nothing outside core/ ──────────────────────────────── */
for (const f of files.filter((x) => inDir(x, 'core'))) {
  for (const spec of importsOf(f)) {
    if (!spec.startsWith('.')) {
      report('L.1', f.rel, 0, `bare specifier '${spec}' — core/ may not depend on a package`);
      continue;
    }
    const target = resolve(dirname(f.path), spec);
    if (!relative(ROOT, target).replace(/\\/g, '/').startsWith('core')) {
      report('L.1', f.rel, 0, `imports '${spec}', which resolves outside core/`);
    }
  }
}

/* ── L.2  core/ has no engine or DOM types ─────────────────────────────────── */
const L2 = /\bTHREE\b|\bdocument\b|\bwindow\b|\bAudioContext\b|\bHTMLCanvasElement\b|\bcreateElement\b/;
for (const f of files.filter((x) => inDir(x, 'core'))) {
  for (const h of hits(f, L2)) report('L.2', f.rel, h.line, h.text);
}

/* ── L.3  core/ has no ambient nondeterminism ──────────────────────────────── */
const L3 = /Math\s*\.\s*random|Date\s*\.\s*now|performance\s*\.\s*now|new\s+Date\b/;
for (const f of files.filter((x) => inDir(x, 'core'))) {
  for (const h of hits(f, L3)) report('L.3', f.rel, h.line, h.text);
}

/* ── L.4  three.js is imported only by render/adapter.js ───────────────────── */
for (const f of files) {
  if (importsOf(f).some((s) => s.includes('vendor/three')) && f.rel !== 'render/adapter.js') {
    report('L.4', f.rel, 0, 'imports three.js directly; go through render/adapter.js');
  }
}

/* ── L.5  Web Audio construction only in audio/ ────────────────────────────── */
const L5 = /\bAudioContext\b|\bOfflineAudioContext\b|createOscillator|createGain|createBiquadFilter|createConvolver|createPanner|createBufferSource/;
for (const f of files.filter((x) => !inDir(x, 'audio'))) {
  for (const h of hits(f, L5)) report('L.5', f.rel, h.line, h.text);
}

/* ── L.6  render/, audio/, input/ never import each other ──────────────────── */
const SIBLINGS = ['render', 'audio', 'input'];
for (const f of files) {
  const home = SIBLINGS.find((d) => inDir(f, d));
  if (!home) continue;
  for (const spec of importsOf(f)) {
    if (!spec.startsWith('.')) continue;
    const rel = relative(ROOT, resolve(dirname(f.path), spec)).replace(/\\/g, '/');
    const other = SIBLINGS.find((d) => d !== home && (rel === d || rel.startsWith(d + '/')));
    if (other) report('L.6', f.rel, 0, `imports from ${other}/ — siblings talk through core/events.js`);
  }
}

/* ── Extra: only audio/cues.js may know the event catalogue ────────────────── */
for (const f of files.filter((x) => inDir(x, 'audio') && x.rel !== 'audio/cues.js')) {
  if (importsOf(f).some((s) => s.includes('events'))) {
    report('L.5+', f.rel, 0, 'imports core/events.js — only audio/cues.js maps events to sound');
  }
}

/* ── Result ────────────────────────────────────────────────────────────────── */

const scanned = files.length;
if (violations.length === 0) {
  console.log(`layer law: clean across ${scanned} module${scanned === 1 ? '' : 's'}.`);
  process.exit(0);
}

console.error(`layer law: ${violations.length} violation(s) across ${scanned} modules.\n`);
const byRule = new Map();
for (const v of violations) {
  if (!byRule.has(v.rule)) byRule.set(v.rule, []);
  byRule.get(v.rule).push(v);
}
for (const [rule, list] of [...byRule].sort()) {
  console.error(`  ${rule}`);
  for (const v of list) {
    console.error(`    ${v.file}${v.line ? ':' + v.line : ''}  ${v.msg}`);
  }
  console.error('');
}
process.exit(1);
