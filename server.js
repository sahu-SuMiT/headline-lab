import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import { getHeadline, trackEvent, closeFlagsmith, demoMode, FLAG_NAME, EVENTS } from './src/flags.js';
import { logEvent, LOG_PATH } from './src/eventlog.js';
import { renderPricingPage } from './src/page.js';

const app = express();
app.use(cookieParser());
app.use(express.static('public'));

const COOKIE = { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 90 };

// Stable visitor id: Flagsmith buckets by identifier, so the same person always
// sees the same headline. The simulator can pass ?visitor=<id> instead of a cookie.
function visitorId(req, res) {
  let id = req.query.visitor || req.cookies.visitor_id;
  if (!id) id = `v_${randomUUID()}`;
  if (req.cookies.visitor_id !== id) res.cookie('visitor_id', id, COOKIE);
  return id;
}

// Device type from the User-Agent (?device= lets the simulator state it explicitly).
function deviceOf(req) {
  const d = req.query.device;
  if (d === 'mobile' || d === 'desktop') return d;
  return /Mobi|Android|iPhone|iPad/i.test(req.get('user-agent') || '') ? 'mobile' : 'desktop';
}

// Remember each visitor's variant and device so conversions can be logged with them
// without evaluating the flag again (which would record a second exposure).
const seen = new Map();

app.get('/', async (req, res) => {
  const id = visitorId(req, res);
  const device = deviceOf(req);
  const { headline, variant, inExperiment } = await getHeadline(id, { device });
  seen.set(id, { variant, device });
  res.cookie('hl_variant', variant, COOKIE).cookie('hl_device', device, COOKIE);
  logEvent({ type: 'exposure', flag: FLAG_NAME, visitor: id, variant, device, inExperiment });
  res.set('X-Variant', variant);
  res.send(renderPricingPage({ headline, variant, demoMode }));
});

function conversionRoute(eventName) {
  return (req, res) => {
    const id = visitorId(req, res);
    const ctx = seen.get(id) || {
      variant: req.cookies.hl_variant || 'unknown',
      device: req.cookies.hl_device || deviceOf(req),
    };
    trackEvent(eventName, id, { device: ctx.device });
    logEvent({ type: eventName, flag: FLAG_NAME, visitor: id, ...ctx });
    res.status(204).end();
  };
}

app.post('/api/free-plan-click', conversionRoute(EVENTS.freePlanClick));
app.post('/api/team-plan-interest', conversionRoute(EVENTS.teamPlanInterest));

app.get('/healthz', (_req, res) => res.json({ ok: true, demoMode, flag: FLAG_NAME, events: EVENTS, log: LOG_PATH }));

const port = Number(process.env.PORT) || 3000;
const server = app.listen(port, () => {
  console.log(
    `Taskloop pricing page on http://localhost:${port} (flag ${FLAG_NAME}) ${demoMode ? '(demo mode, no Flagsmith key)' : '(Flagsmith connected)'}`,
  );
});

// Flush any buffered Flagsmith events before exiting so no conversions are lost.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    server.close();
    await closeFlagsmith();
    process.exit(0);
  });
}
