// Flagsmith wrapper: one place that decides which headline a visitor sees
// and records the events the experiment is measured on.
import { Flagsmith, DefaultFlag } from '@flagsmith/nodejs';

// FLAG_NAME can be overridden so the same app can run the A/A check on a separate,
// identical flag (pricing_headline_aa) without touching the real experiment.
export const FLAG_NAME = process.env.FLAG_NAME || 'pricing_headline';

// Event names must match the metrics' event names in Flagsmith.
export const EVENTS = {
  freePlanClick: 'free_plan_click', // primary metric: did the headline get more free signups?
  teamPlanInterest: 'team_plan_interest', // guardrail: did it pull people away from the paid plan?
};

// Shown if Flagsmith is unreachable or the flag is missing, so the page never breaks.
export const CONTROL_HEADLINE = 'Start free';

const environmentKey = process.env.FLAGSMITH_ENVIRONMENT_KEY;

// Without a key we run in "demo mode": the page still works with a local 50/50
// split, so anyone can clone the repo and see it before connecting Flagsmith.
export const demoMode = !environmentKey;

const DEMO_VARIANTS = {
  control: CONTROL_HEADLINE,
  reassurance: 'Free forever for small teams. No card needed.',
};

const flagsmith = demoMode
  ? null
  : new Flagsmith({
      environmentKey,
      enableEvents: true,
      ...(process.env.FLAGSMITH_API_URL ? { apiUrl: process.env.FLAGSMITH_API_URL } : {}),
      defaultFlagHandler: () => new DefaultFlag(CONTROL_HEADLINE, true),
    });

// Stable hash so a demo-mode visitor always lands in the same bucket.
function demoBucket(visitorId) {
  let h = 0;
  for (const c of visitorId) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2 === 0 ? 'control' : 'reassurance';
}

/**
 * Returns { headline, variant, inExperiment } for this visitor.
 * getExperimentFlag evaluates the flag AND records the exposure in one call.
 * Traits (e.g. { device: 'mobile' }) are stored on the identity and sent with the exposure.
 */
export async function getHeadline(visitorId, traits = {}) {
  if (demoMode) {
    const variant = demoBucket(visitorId);
    return { headline: DEMO_VARIANTS[variant], variant, inExperiment: false };
  }
  try {
    const flag = await flagsmith.getExperimentFlag(FLAG_NAME, visitorId, traits);
    return {
      headline: (flag.enabled && flag.value) || CONTROL_HEADLINE,
      variant: flag.variant ?? 'control',
      inExperiment: !!flag.experiment?.inExperiment,
    };
  } catch (err) {
    console.error('[flagsmith] evaluation failed, serving control:', err.message);
    return { headline: CONTROL_HEADLINE, variant: 'control', inExperiment: false };
  }
}

/** Records a metric event for this visitor. */
export function trackEvent(eventName, visitorId, traits = {}) {
  if (demoMode) return;
  flagsmith.trackEvent(eventName, { identifier: visitorId, traits });
}

/** Flush buffered events (sent in batches every ~10 s) before the process exits. */
export async function closeFlagsmith() {
  if (flagsmith) await flagsmith.close();
}
