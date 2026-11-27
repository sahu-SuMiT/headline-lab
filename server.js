import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { getHeadline, trackFreePlanClick, closeFlagsmith, demoMode, FLAG_NAME, METRIC_EVENT } from './src/flags.js';
import { renderPricingPage } from './src/page.js';

const app = express();
app.use(cookieParser());
app.use(express.static('public'));

// Stable visitor id: Flagsmith buckets by identifier, so the same person always
// sees the same headline. The simulator can pass ?visitor=<id> instead of a cookie.
function visitorId(req, res) {
  let id = req.query.visitor || req.cookies.visitor_id;
  if (!id) id = `v_${randomUUID()}`;
  if (req.cookies.visitor_id !== id) {
    res.cookie('visitor_id', id, { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 90 });
  }
  return id;
}

app.get('/', async (req, res) => {
  const id = visitorId(req, res);
  const { headline, variant } = await getHeadline(id);
  res.set('X-Variant', variant);
  res.send(renderPricingPage({ headline, variant, demoMode }));
});

app.post('/api/free-plan-click', (req, res) => {
  trackFreePlanClick(visitorId(req, res));
  res.status(204).end();
});

app.get('/healthz', (_req, res) => res.json({ ok: true, demoMode, flag: FLAG_NAME, metric: METRIC_EVENT }));

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, () => {
  console.log(`Taskloop pricing page on http://localhost:${port} ${demoMode ? '(demo mode, no Flagsmith key)' : '(Flagsmith connected)'}`);
});

// Flush any buffered Flagsmith events before exiting so no conversions are lost.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    server.close();
    await closeFlagsmith();
    process.exit(0);
  });
}
