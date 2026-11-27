// Behaviour simulator, built to test the experimentation pipeline end to end.
//
// It sends simulated visitors through the REAL running app, so every exposure and
// every conversion takes the same Flagsmith code path a real visitor would.
// The hackathon rules allow simulated traffic.
//
// The click rates below are a KNOWN, PLANTED effect, written down before the run.
// The experiment's job is to recover them: if Flagsmith's measured rates match the
// planted ones, the pipeline (bucketing, exposures, events, analysis) works.
// Results from this simulator are never presented as real user behaviour.
//
// Usage:
//   node scripts/simulate.js <visitors> [--minutes N] [--aa] [--url http://localhost:3000]
//     --minutes N  spread the visits evenly over N minutes (default 0 = as fast as possible)
//     --aa         A/A mode: every variant behaves exactly like control (expect no winner)

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const visitors = Number(args.find((a) => /^\d+$/.test(a))) || 1000;
const minutes = Number(opt('minutes', 0));
const aaMode = args.includes('--aa');
const baseUrl = opt('url', process.env.BASE_URL || 'http://localhost:3000');

const MOBILE_SHARE = 0.6;

// Planted true rates: P(click) per device and variant.
const PLANTED = {
  mobile: {
    control: { free: 0.08, team: 0.015 },
    reassurance: { free: 0.12, team: 0.015 }, // big lift on mobile, no guardrail harm
  },
  desktop: {
    control: { free: 0.12, team: 0.05 },
    reassurance: { free: 0.13, team: 0.035 }, // tiny lift on desktop, pulls people off the paid plan
  },
};

const USER_AGENTS = {
  mobile: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 HeadlineLabSim',
  desktop: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) HeadlineLabSim',
};

function ratesFor(device, variant) {
  if (aaMode || !PLANTED[device][variant]) return PLANTED[device].control;
  return PLANTED[device][variant];
}

const runId = `${aaMode ? 'aa' : 'ab'}${Date.now().toString(36)}`;
const tally = {}; // `${variant}|${device}` -> { visitors, free, team }

async function visit(i) {
  const id = `sim_${runId}_${i}`;
  const device = Math.random() < MOBILE_SHARE ? 'mobile' : 'desktop';
  const q = `visitor=${encodeURIComponent(id)}&device=${device}`;
  const headers = { 'user-agent': USER_AGENTS[device] };

  const page = await fetch(`${baseUrl}/?${q}`, { headers });
  await page.text();
  const variant = page.headers.get('x-variant') || 'unknown';
  const t = (tally[`${variant}|${device}`] ??= { visitors: 0, free: 0, team: 0 });
  t.visitors++;

  const r = ratesFor(device, variant);
  if (Math.random() < r.free) {
    await fetch(`${baseUrl}/api/free-plan-click?${q}`, { method: 'POST', headers });
    t.free++;
  }
  if (Math.random() < r.team) {
    await fetch(`${baseUrl}/api/team-plan-interest?${q}`, { method: 'POST', headers });
    t.team++;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + '%' : '-');

async function main() {
  console.log(`Run ${runId}: ${visitors} visitors against ${baseUrl}${minutes ? ` over ${minutes} min` : ''}`);
  console.log(aaMode ? 'A/A MODE: all variants use control rates (expect no difference).' : 'Planted true rates (free / team):');
  for (const [device, byVariant] of Object.entries(PLANTED)) {
    for (const [variant, r] of Object.entries(byVariant)) {
      if (aaMode && variant !== 'control') continue;
      console.log(`  ${device.padEnd(8)} ${variant.padEnd(12)} free ${r.free}  team ${r.team}`);
    }
  }
  console.log(`Device mix: ${MOBILE_SHARE * 100}% mobile\n`);

  const gap = minutes ? (minutes * 60_000) / visitors : 0;
  const start = Date.now();
  const inFlight = new Set();
  let done = 0;
  let failed = 0;

  for (let i = 0; i < visitors; i++) {
    if (gap) {
      const wait = start + i * gap - Date.now();
      if (wait > 0) await sleep(wait);
    }
    while (inFlight.size >= 20) await Promise.race(inFlight);
    const p = visit(i)
      .catch((err) => {
        failed++;
        console.error(`visitor ${i} failed: ${err.message}`);
      })
      .finally(() => {
        inFlight.delete(p);
        if (++done % 250 === 0) console.log(`  ${done}/${visitors}`);
      });
    inFlight.add(p);
  }
  await Promise.all(inFlight);

  console.log(`\nLocal tally for run ${runId} (Flagsmith's experiment page is the source of truth):`);
  console.log('  variant       device    visitors  free click   team interest');
  for (const key of Object.keys(tally).sort()) {
    const [variant, device] = key.split('|');
    const t = tally[key];
    console.log(
      `  ${variant.padEnd(13)} ${device.padEnd(9)} ${String(t.visitors).padStart(8)}  ${pct(t.free, t.visitors).padStart(10)}   ${pct(t.team, t.visitors).padStart(13)}`,
    );
  }
  if (failed) console.log(`\n${failed} visitors failed.`);
  console.log(`\nPer-device analysis: npm run analyze -- --run ${runId}`);
  console.log('Events reach Flagsmith in ~10 s batches; then press "Refresh" on the experiment page.');
}

main();
