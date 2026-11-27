// Traffic simulator. It sends simulated visitors through the REAL running app,
// so every exposure and every conversion goes through the same Flagsmith code path
// a real visitor would use. The hackathon rules allow simulated traffic.
//
// The click rates below are ASSUMPTIONS that stand in for human behaviour. They are
// printed at the start of each run and stated in the README, so the results are
// never presented as real user data.
//
// Usage: node scripts/simulate.js [visitors] [baseUrl]
//   CONTROL_RATE=0.10 VARIANT_RATE=0.13 node scripts/simulate.js 2000

const visitors = Number(process.argv[2]) || 1000;
const baseUrl = process.argv[3] || process.env.BASE_URL || 'http://localhost:3000';
const rates = {
  control: Number(process.env.CONTROL_RATE ?? 0.1),
  default: Number(process.env.VARIANT_RATE ?? 0.13), // any non-control variant
};
const CONCURRENCY = 20;
const runId = Date.now().toString(36);

const tally = {}; // variant -> { visitors, clicks }

async function visit(i) {
  const id = `sim_${runId}_${i}`;
  const page = await fetch(`${baseUrl}/?visitor=${encodeURIComponent(id)}`);
  await page.text();
  const variant = page.headers.get('x-variant') || 'unknown';
  const t = (tally[variant] ??= { visitors: 0, clicks: 0 });
  t.visitors++;

  const rate = variant === 'control' ? rates.control : rates.default;
  if (Math.random() < rate) {
    await fetch(`${baseUrl}/api/free-plan-click?visitor=${encodeURIComponent(id)}`, { method: 'POST' });
    t.clicks++;
  }
}

async function main() {
  console.log(`Simulating ${visitors} visitors against ${baseUrl}`);
  console.log(`Assumed click rates: control ${rates.control}, other variants ${rates.default}\n`);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < visitors) {
      const i = next++;
      try {
        await visit(i);
      } catch (err) {
        console.error(`visitor ${i} failed: ${err.message}`);
      }
      if (++done % 100 === 0) process.stdout.write(`  ${done}/${visitors}\r`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  console.log('\nLocal tally (the source of truth is the Flagsmith experiment page):');
  for (const [variant, t] of Object.entries(tally)) {
    const pct = t.visitors ? ((100 * t.clicks) / t.visitors).toFixed(1) : '0.0';
    console.log(`  ${variant.padEnd(14)} visitors ${String(t.visitors).padStart(5)}  clicks ${String(t.clicks).padStart(4)}  rate ${pct}%`);
  }
  console.log('\nEvents are batched by the server every ~10 s. Wait a moment, then press "Refresh results" in Flagsmith.');
}

main();
