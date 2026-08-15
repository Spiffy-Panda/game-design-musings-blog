/* check-contracts.mjs — catch cross-layer name drift.
 *
 * Run:  node space-cargo-cannon/prototype/scc/check-contracts.mjs
 * Exit: 0 clean, 1 problems found.
 *
 * WHY THIS EXISTS. check-layers.mjs proves the layers do not import each other
 * illegally. It says nothing about whether the names they DO exchange are real.
 * Two failures of that kind got through in one afternoon:
 *
 *   render/fixtures.js imported RIB_T from core/units.js after RIB_T had been
 *   split into RIB_W and RIB_D. A load-time SyntaxError — the module could not
 *   be imported by anything, and `node --check` does not catch it because the
 *   syntax is fine; only the resolution is wrong.
 *
 *   render/panels/ read S.money for a run's credits, while core/sim/state.js
 *   calls the field S.credits. No error at all: the panel would have drawn
 *   "$undefined" and "NET $NaN" and looked like a formatting bug.
 *
 * Both were found by reading. Reading does not scale and does not run twice.
 * This does.
 *
 * TWO CHECKS:
 *   1. every named import resolves to a real named export of the target file
 *   2. every S.<field> read outside core/sim/ exists on a freshly built state
 *
 * Check 2 is deliberately a STATIC scan against a LIVE state object: the scan
 * finds the reads without executing three.js, and the live state means the
 * field list cannot go stale the way a hand-maintained list would.
 *
 * Anchors to its own directory, so it runs from any CWD (Rule 1).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SELF = ['check-contracts.mjs', 'check-layers.mjs'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'vendor' || name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js') || name.endsWith('.mjs')) out.push(p);
  }
  return out;
}

/* Blank comments and strings, preserving line structure. Same rationale as
 * check-layers.mjs: a check that matches its own prose is a check nobody runs
 * twice. Regex literals are not stripped, which is why this file excludes
 * itself and its sibling. */
function stripNonCode(src) {
  let out = '', i = 0, state = 'code';
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '*') { state = 'block'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '/') { state = 'line';  out += '  '; i += 2; continue; }
      if (c === "'") { state = 'sq'; out += ' '; i++; continue; }
      if (c === '"') { state = 'dq'; out += ' '; i++; continue; }
      if (c === '`') { state = 'tpl'; out += ' '; i++; continue; }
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
    if (c === '\\') { out += '  '; i += 2; continue; }
    if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"') ||
        (state === 'tpl' && c === '`')) { state = 'code'; out += ' '; i++; continue; }
    out += c === '\n' ? '\n' : ' '; i++;
  }
  return out;
}

const files = walk(ROOT)
  .map((path) => ({
    path,
    rel: relative(ROOT, path).replace(/\\/g, '/'),
    code: stripNonCode(readFileSync(path, 'utf8')),
  }))
  .filter((f) => !SELF.includes(f.rel));

const byRel = new Map(files.map((f) => [f.rel, f]));
const problems = [];

/* ── Check 1: named imports resolve to real named exports ──────────────────── */

/* What a file exports by name. Covers `export const/let/function/class X`,
 * `export { a, b as c }`, and `export default`. Star re-exports are noted and
 * skipped rather than followed — none exist today, and guessing would be worse
 * than reporting. */
function exportsOf(file) {
  const names = new Set();
  let hasStarReexport = false;

  for (const m of file.code.matchAll(/export\s+(?:const|let|var|function\*?|class)\s+([A-Za-z_$][\w$]*)/g)) {
    names.add(m[1]);
  }
  for (const m of file.code.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const t = part.trim();
      if (!t) continue;
      const as = t.match(/\bas\s+([A-Za-z_$][\w$]*)\s*$/);
      names.add(as ? as[1] : t.split(/\s+/)[0]);
    }
  }
  if (/export\s+default\b/.test(file.code)) names.add('default');
  if (/export\s*\*\s*from/.test(file.code)) hasStarReexport = true;

  return { names, hasStarReexport };
}

const exportCache = new Map();
const getExports = (f) => {
  if (!exportCache.has(f.rel)) exportCache.set(f.rel, exportsOf(f));
  return exportCache.get(f.rel);
};

for (const f of files) {
  /* `import { a, b as c } from './x.js'` — named imports only. Default and
   * namespace imports are checked for target existence but not for shape. */
  for (const m of f.code.matchAll(/import\s+([^;]*?)\s+from\s*['"]([^'"]+)['"]/g)) {
    const clause = m[1], spec = m[2];
    if (!spec.startsWith('.')) continue;

    let targetRel = relative(ROOT, resolve(dirname(f.path), spec)).replace(/\\/g, '/');
    const target = byRel.get(targetRel);
    if (!target) {
      problems.push({ kind: 'import', file: f.rel, msg: `'${spec}' does not resolve to a file in scc/` });
      continue;
    }

    const braces = clause.match(/\{([^}]*)\}/);
    if (!braces) continue;

    const { names, hasStarReexport } = getExports(target);
    if (hasStarReexport) continue;

    for (const part of braces[1].split(',')) {
      const t = part.trim();
      if (!t) continue;
      const imported = t.split(/\s+as\s+/)[0].trim();
      if (!names.has(imported)) {
        problems.push({
          kind: 'import',
          file: f.rel,
          msg: `imports { ${imported} } from '${spec}', which does not export it`,
        });
      }
    }
  }
}

/* ── Check 2: S.<field> reads match a real state object ────────────────────── */

let stateKeys = null;
try {
  const mod = await import(new URL('./core/sim/state.js', import.meta.url).href);
  const factory = mod.createState || mod.default;
  if (typeof factory !== 'function') {
    problems.push({ kind: 'state', file: 'core/sim/state.js', msg: 'no createState/default export to build a state from' });
  } else {
    stateKeys = new Set(Object.keys(factory({ seed: 1 })));
  }
} catch (err) {
  problems.push({ kind: 'state', file: 'core/sim/state.js', msg: `could not import: ${err.message}` });
}

if (stateKeys) {
  /* SCOPED TO render/ AND input/ ON PURPOSE, and the scope is the whole
   * correctness of this check.
   *
   * `S` is a convention, not a type, and it does not mean the same thing
   * everywhere. The sim state flows into exactly two layers — render/ draws it
   * and input/ gates controls on it — so those are the two places a stray
   * S.<field> is a real defect.
   *
   * Elsewhere `S` legitimately means something else: in audio/cues.js it is the
   * audio STAGE (S.spots, S.v, S.setPhase), and inside core/sim/ the state is
   * mid-construction and partial shapes are normal. Scanning those produced 39
   * false positives on the first run, which is precisely how a checker earns
   * being ignored. Narrow and true beats broad and noisy. */
  const SCOPED = ['render/', 'input/'];
  for (const f of files) {
    if (!SCOPED.some((d) => f.rel.startsWith(d))) continue;
    f.code.split('\n').forEach((line, idx) => {
      for (const m of line.matchAll(/\bS\.([A-Za-z_$][\w$]*)/g)) {
        const field = m[1];
        if (!stateKeys.has(field)) {
          problems.push({
            kind: 'state',
            file: f.rel,
            line: idx + 1,
            msg: `reads S.${field}, which a fresh state does not have`,
          });
        }
      }
    });
  }
}

/* ── Result ────────────────────────────────────────────────────────────────── */

if (problems.length === 0) {
  console.log(`contracts: clean across ${files.length} modules` +
              (stateKeys ? ` (${stateKeys.size} state fields)` : '') + '.');
  process.exit(0);
}

console.error(`contracts: ${problems.length} problem(s).\n`);
for (const kind of ['import', 'state']) {
  const list = problems.filter((p) => p.kind === kind);
  if (!list.length) continue;
  console.error(`  ${kind}`);
  for (const p of list) console.error(`    ${p.file}${p.line ? ':' + p.line : ''}  ${p.msg}`);
  console.error('');
}
process.exit(1);
