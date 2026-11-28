// Per-device breakdown of the experiment from the local event log (data/events.jsonl).
//
// Flagsmith's experiment page is the source of truth for the overall result. It shows
// totals only, so this script adds the mobile vs desktop split. Both read the same
// exposures and conversions, so the "all" rows should match Flagsmith closely.
//
// Usage: node scripts/analyze.js [--run <runId>] [--flag <flagName>] [--log data/events.jsonl]
//   --run filters to visitors from one simulator run (ids look like sim_<runId>_<n>).

import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const logPath = opt('log', process.env.EVENT_LOG || 'data/events.jsonl');
const run = opt('run');
const flag = opt('flag');

const EVENTS = ['free_plan_click', 'team_plan_interest'];

// --- read the log: first exposure decides a visitor's variant and device ---
const visitors = new Map(); // id -> { variant, device, free_plan_click, team_plan_interest }
for (const line of readFileSync(logPath, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const e = JSON.parse(line);
  if (run && !e.visitor.startsWith(`sim_${run}_`)) continue;
  if (flag && e.flag !== flag) continue;
  if (e.type === 'exposure') {
    if (!visitors.has(e.visitor)) visitors.set(e.visitor, { variant: e.variant, device: e.device });
  } else if (EVENTS.includes(e.type) && visitors.has(e.visitor)) {
    visitors.get(e.visitor)[e.type] = true; // occurrence: counted once per visitor
  }
}
if (!visitors.size) {
  console.error('No matching exposures found. Check --run / --flag.');
  process.exit(1);
}

// --- stats helpers ---
// Normal CDF (Abramowitz & Stegun 7.1.26 approximation of erf).
function phi(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

// Difference of two proportions: 95% CI (Wald) and two-sided p-value (pooled z-test).
function compare(c, t) {
  const p1 = c.k / c.n;
  const p2 = t.k / t.n;
  const diff = p2 - p1;
  const se = Math.sqrt((p1 * (1 - p1)) / c.n + (p2 * (1 - p2)) / t.n);
  const pool = (c.k + t.k) / (c.n + t.n);
  const sePool = Math.sqrt(pool * (1 - pool) * (1 / c.n + 1 / t.n));
  const z = sePool ? diff / sePool : 0;
  return { p1, p2, diff, lo: diff - 1.96 * se, hi: diff + 1.96 * se, p: 2 * (1 - phi(Math.abs(z))) };
}

const fmtPct = (x) => (100 * x).toFixed(1) + '%';
const fmtPts = (x) => (x >= 0 ? '+' : '') + (100 * x).toFixed(1);
const fmtP = (p) => (p < 0.001 ? '<0.001' : p.toFixed(3));

// --- build the table ---
const variants = [...new Set([...visitors.values()].map((v) => v.variant))].sort((a, b) =>
  a === 'control' ? -1 : b === 'control' ? 1 : a.localeCompare(b),
);
const treatment = variants.find((v) => v !== 'control');

function counts(segment, variant, event) {
  let n = 0;
  let k = 0;
  for (const v of visitors.values()) {
    if (v.variant !== variant || (segment !== 'all' && v.device !== segment)) continue;
    n++;
    if (v[event]) k++;
  }
  return { n, k };
}

console.log(`Source: ${logPath}${run ? `, run ${run}` : ''}${flag ? `, flag ${flag}` : ''}`);
console.log(`Visitors: ${visitors.size}   Variants: ${variants.join(', ')}\n`);

if (!treatment) {
  console.log('Only one variant found; nothing to compare.');
  process.exit(0);
}

// Pre-registered decision questions, fixed before the final run. Only these two decide
// the outcome, each at alpha = 0.05 / 2 = 0.025 (Bonferroni). Every other row is
// exploratory: our A/A check showed that with 12 comparisons, ~1 looks "significant"
// by chance alone.
const PREREGISTERED = {
  'free_plan_click|all': 'primary',
  'team_plan_interest|desktop': 'guardrail',
};
const ALPHA = 0.025;

const rows = [];
for (const event of EVENTS) {
  for (const segment of ['all', 'mobile', 'desktop']) {
    const c = counts(segment, 'control', event);
    const t = counts(segment, treatment, event);
    if (!c.n || !t.n) continue;
    const r = compare(c, t);
    const role = PREREGISTERED[`${event}|${segment}`] || 'exploratory';
    rows.push({
      role,
      metric: event,
      segment,
      control: `${fmtPct(r.p1)} (${c.k}/${c.n})`,
      [treatment]: `${fmtPct(r.p2)} (${t.k}/${t.n})`,
      'diff (pts)': fmtPts(r.diff),
      '95% CI (pts)': `[${fmtPts(r.lo)}, ${fmtPts(r.hi)}]`,
      'p-value': fmtP(r.p),
      significant: role === 'exploratory' ? (r.p < 0.05 ? '(yes)' : '(no)') : r.p < ALPHA ? 'YES' : 'no',
    });
  }
}

// Markdown table, so it can be pasted straight into the README.
const cols = Object.keys(rows[0]);
console.log(`| ${cols.join(' | ')} |`);
console.log(`|${cols.map(() => '---').join('|')}|`);
for (const row of rows) console.log(`| ${cols.map((c) => row[c]).join(' | ')} |`);
console.log(
  `\nPrimary and guardrail rows decide the outcome at p < ${ALPHA} (Bonferroni over 2 tests).` +
    '\nExploratory rows, in brackets, use p < 0.05 and only suggest what to test next.',
);
