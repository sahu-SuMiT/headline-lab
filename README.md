# Headline Lab: a real A/B test with Flagsmith Experimentation

**Toggle Wars, Track 01: Test Something Real**

A pricing page for a fictional team-task app, **Taskloop**, running one experiment end to end with Flagsmith: a hypothesis, two versions behind a flag, a metric built from real app events, and a result we can explain.

## The experiment

| | |
|---|---|
| **Question** | Does naming the reassurance in the headline get more people to click into the free plan? |
| **Hypothesis** | Changing the pricing headline from *"Start free"* to *"Free forever for small teams. No card needed."* will increase the share of visitors who click **Get started free**, because it removes the two biggest worries (a trial that expires, and a card being charged). |
| **Flag** | `pricing_headline` (multivariate). Control = `Start free`, variation `reassurance` = `Free forever for small teams. No card needed.` |
| **Split** | 50 / 50, bucketed by a stable visitor id, so a visitor always sees the same version |
| **Primary metric** | `free_plan_click`, measured as **Occurrence** (did the visitor click at least once). Higher is better. |
| **What stays the same** | Everything except the headline: same layout, plans, prices and button text |

## How Flagsmith is used

Flagsmith is the whole experiment engine:

1. **Assignment and exposure.** On every page view the server calls `flagsmith.getExperimentFlag('pricing_headline', visitorId)`. That one call picks the visitor's variation and records an exposure event ([src/flags.js](src/flags.js)).
2. **Conversion.** When the free-plan button is clicked, the browser calls `POST /api/free-plan-click` and the server records `flagsmith.trackEvent('free_plan_click', { identifier: visitorId })`.
3. **Analysis.** Flagsmith's Bayesian stats engine joins exposures and conversions per visitor and reports *chance to be best*, *lift vs control* and a 95% credible interval on the experiment page.
4. **Safety.** If Flagsmith can't be reached, a `defaultFlagHandler` serves the control headline, so the page never breaks. Events are flushed with `flagsmith.close()` on shutdown so no conversions are lost.

```
Browser ──GET /──▶ Express ──getExperimentFlag()──▶ Flagsmith   (variation + exposure)
Browser ──click──▶ Express ──trackEvent('free_plan_click')──▶ Flagsmith   (conversion)
                                    Flagsmith Experiments page ◀── results
```

## Results

> _To be filled in after the run: users enrolled, conversion rate per variation, lift, chance to be best, credible interval, and a screenshot of the Flagsmith experiment page._

### About the traffic

The traffic is **simulated**, which the hackathon rules allow. `scripts/simulate.js` sends visitors through the real running app, so every exposure and click goes through exactly the same Flagsmith code as a human visit. The click probabilities per variation (by default 10% for control and 13% for the variation) are **assumptions** standing in for human behaviour, not measured user data. Flagsmith does not know which variation is "supposed" to win. It only sees events, so the experiment shows the full pipeline working and how to read a Bayesian result honestly.

## Setup

**Requirements:** Node.js 18+ and a free [Flagsmith](https://flagsmith.com) account (Cloud or self-hosted).

```bash
git clone <this repo>
cd <repo>
npm install
cp .env.example .env      # then paste your Flagsmith environment key
npm start                 # http://localhost:3000
```

Without a key the app runs in **demo mode** with a local 50/50 split, so you can look at it straight away.

### Configure Flagsmith (about 5 minutes)

1. **Flag:** create a feature `pricing_headline`, enabled, with value `Start free`. Add a multivariate option with key `reassurance` and value `Free forever for small teams. No card needed.`
2. **Metric:** go to Metrics, then Create Metric. Name it *Free plan click*, measure **Occurrence**, set direction to **higher is better**, and set event name to `free_plan_click`. The event name must match exactly.
3. **Experiment:** go to Experiments, then Create Experiment. Name it *Pricing headline reassurance* and paste the hypothesis above. Use flag `pricing_headline`, 100% rollout and an even split, with *Free plan click* as the primary metric. Then launch.
4. Copy the environment's SDK key into `.env` as `FLAGSMITH_ENVIRONMENT_KEY` and restart `npm start`.

### Run the experiment

```bash
npm run simulate -- 2000                                   # 2,000 simulated visitors
CONTROL_RATE=0.10 VARIANT_RATE=0.10 npm run simulate -- 2000  # A/A sanity check: no real difference
```

Wait about 10 seconds for the event batch to send, then press **Refresh results** on the experiment page. Results can be refreshed at most every 5 minutes.

## Project layout

```
server.js            Express app: visitor id cookie, page, click endpoint
src/flags.js         All Flagsmith code: client, getExperimentFlag, trackEvent, close
src/page.js          Server-rendered pricing page (only the headline varies)
public/              CSS and the click handler
scripts/simulate.js  Traffic simulator that drives the real app
```
