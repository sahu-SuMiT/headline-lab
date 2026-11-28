# Headline Lab: when the dashboard says "ship it" and the data says "not yet"

**Toggle Wars, Track 01: Test Something Real** · **[▶ Watch the 3-minute demo](https://youtu.be/VO-wqLOf6mg)**

Headline Lab is a pricing page for a fictional team-task app, **Taskloop**. It runs one A/B test end to end with Flagsmith Experimentation: a written hypothesis, two headlines behind a flag, metrics built from app events, a sample size worked out in advance, and a decision rule fixed before the data came in.

**The short version:** the new headline raised free-plan clicks from 9.6% to 13.2%. Flagsmith reported a >99% chance it was best and suggested rolling it out to everyone. We didn't. Our pre-registered guardrail showed the same headline cut paid-plan interest on desktop from 5.3% to 3.0%. Control stays live, and the next test is the new headline on mobile only.

![Flagsmith results: 7,484 vs 7,516 visitors, 9.6% vs 13.2%](docs/final-results.jpg)

## The experiment

| | |
|---|---|
| **Question** | Does a headline that names the reassurance ("free forever, no card") get more people to start on the free plan? |
| **Hypothesis** | Changing the headline from *"Start free"* to *"Free forever for small teams. No card needed."* will raise `free_plan_click` by at least 3 points (from about 10%). |
| **Risk we were worried about** | A headline that shouts "free forever" might pull people away from the paid **Team** plan. |
| **Flag** | `pricing_headline` (multivariate): control `Start free`, variation `reassurance`. |
| **Split** | 50 / 50, bucketed by a stable visitor id, so each visitor always sees the same headline. |
| **Primary metric** | `free_plan_click`: did the visitor click **Get started free**? Higher is better. |
| **Guardrail metric** | `team_plan_interest` among **desktop** visitors: did they click **Notify me** on the Team plan? It must not fall. |
| **What stays the same** | Everything except the headline: layout, plans, prices and button text. |

### Decision rule, written into the Flagsmith hypothesis before launch

> Fixed sample of 15,000 visitors, judged once at the end (no peeking). **Ship only if `free_plan_click` rises AND desktop `team_plan_interest` does not fall**, each at p < 0.025.

Using p < 0.025 instead of 0.05 is a Bonferroni correction for two decisive tests. Every other comparison is labelled *exploratory*: it can suggest the next test, but it can't decide this one. The A/A check below shows why that matters.

## How Flagsmith is used

Flagsmith assigns the variations, records the events and runs the statistics for the primary metric:

1. **Assignment and exposure.** On each page view the server calls `flagsmith.getExperimentFlag('pricing_headline', visitorId, { device })`. That one call picks the visitor's variation and records an exposure ([src/flags.js](src/flags.js)). `device` (mobile or desktop) is sent as a trait.
2. **Conversions.** The two buttons call `POST /api/free-plan-click` and `POST /api/team-plan-interest`. The server records them with `flagsmith.trackEvent(event, { identifier: visitorId, traits })` ([server.js](server.js)).
3. **Metrics.** Two Flagsmith metrics, *Free plan click* and *Team plan interest*, are both measured as **occurrence** (counted once per visitor).
4. **Analysis.** Flagsmith's Bayesian engine joins exposures and conversions per visitor. It reports chance to be best, relative lift and a 95% credible interval.
5. **Rollout decision.** The experiment was ended with Flagsmith's **"Roll out control"** option, so `pricing_headline` now serves "Start free" to 100% of visitors. No redeploy was needed.
6. **Safety.** If Flagsmith can't be reached, a `defaultFlagHandler` serves the control headline, so the page never breaks. On shutdown, `flagsmith.close()` flushes any buffered events so no conversions are lost.

```
Browser ──GET /──────────▶ Express ──getExperimentFlag(flag, id, {device})──▶ Flagsmith  (variation + exposure)
Browser ──click──────────▶ Express ──trackEvent(event, {id, traits})───────▶ Flagsmith  (conversion)
                              │
                              └─ appends each exposure/click to data/events.jsonl ──▶ scripts/analyze.js
```

### Why there's also a local event log

**A Flagsmith experiment takes exactly one metric.** The wizard shows "Measurement (1 metric)", and picking a second metric replaces the first. So Flagsmith judges the primary metric. The server also writes each exposure and click, with its variation and device, to `data/events.jsonl`, and [`scripts/analyze.js`](scripts/analyze.js) uses that log for the guardrail and the mobile/desktop split. The two sources agree exactly on the shared numbers (see below), so the local log is a cross-check, not a separate truth.

## How we got to 15,000 visitors

### 1. Pilot: 2,000 visitors told us nothing

The first experiment (2,006 visitors) ended at 11.5% vs 11.4%, with a 51/49 chance to be best. The result was a coin flip, because 2,000 visitors is far too few to see a few-point difference. We ended it with control, kept it as the pilot, and sized the real run properly.

![Pilot experiment](docs/pilot-results.jpg)

### 2. Sample size (80% power, 95% confidence)

| Question | Smallest effect we care about | Per version | Total |
|---|---|---|---|
| Free click, all visitors | +3 pts on ~10% | ~1,800 | ~3,600 |
| Free click, mobile only (60% of traffic) | +3 pts | ~1,800 mobile | ~6,000 |
| **Team interest, desktop only (40% of traffic)** | **−1.5 pts on ~4–5%** | **~2,850 desktop** | **~14,200** |

The desktop guardrail is the hardest question, so it sets the size: **15,000 visitors**, fixed in advance.

### 3. A/A check: is the pipeline fair?

Before the real run we ran an A/A test on a separate flag, `pricing_headline_aa`, where both versions show "Start free". We sent 4,000 visitors with identical behaviour in both versions.

- Flagsmith counted 1,988 vs 2,012 visitors and 8.8% vs 8.9% conversion, matching our local log exactly. Exposures and events arrive intact.
- **Flagsmith's banner still said "Winner Probability Confirmed… consider rolling out" at 58% chance to be best**, which is a coin flip. Lesson: don't let a banner decide.
- In our own analysis, 2 of the 12 comparisons looked "significant" at p < 0.05 by pure chance. That's why the final run has exactly two pre-registered decisive tests at p < 0.025. Under that rule the A/A passes, although the guardrail came close (p = 0.028). Full table: [docs/aa-analysis.md](docs/aa-analysis.md).

![A/A check](docs/aa-results.jpg)

## Results (15,000 visitors, 28 Nov 2026)

### What Flagsmith says (primary metric)

| Variation | Visitors | Free plan click | Lift | 95% credible interval | Chance to be best |
|---|---|---|---|---|---|
| Control "Start free" | 7,484 | 9.6% | baseline | | < 1% |
| reassurance | 7,516 | 13.2% | **+38.0%** | [+25.5%, +50.5%] | **> 99%** |

![Flagsmith banner recommending rollout](docs/final-banner.jpg)

### What the pre-registered rule says

From `npm run analyze -- --run abmx03yp2x` ([docs/final-analysis.md](docs/final-analysis.md)):

| Role | Metric | Segment | Control | reassurance | Difference (pts) | 95% CI | p | Verdict |
|---|---|---|---|---|---|---|---|---|
| **Primary** | free_plan_click | all | 9.6% | 13.2% | +3.6 | [+2.6, +4.6] | <0.001 | **PASS** |
| **Guardrail** | team_plan_interest | desktop | 5.3% | 3.0% | **−2.3** | [−3.3, −1.3] | <0.001 | **FAIL** |
| exploratory | free_plan_click | mobile | 7.9% | 12.8% | +4.9 | [+3.7, +6.2] | <0.001 | (yes) |
| exploratory | free_plan_click | desktop | 12.1% | 13.7% | +1.6 | [−0.1, +3.4] | 0.059 | (no) |
| exploratory | team_plan_interest | mobile | 1.7% | 1.6% | −0.1 | [−0.6, +0.5] | 0.846 | (no) |
| exploratory | team_plan_interest | all | 3.1% | 2.2% | −0.9 | [−1.5, −0.4] | <0.001 | (yes) |

### Decision: keep control

The primary metric passed, but the guardrail failed. On desktop, the new headline moved some visitors from "I'm interested in the paid plan" to "I'll take free". That's the trade we said in advance we wouldn't make. So we ended the experiment in Flagsmith with **"Roll out control"**, and every visitor now sees "Start free".

![Experiment completed](docs/final-completed.jpg)

### What we test next

1. **Mobile only.** On mobile the new headline lifted free clicks by about 5 points with no change in Team interest. That's exploratory, so it needs its own test before shipping: a Flagsmith segment on the `device` trait, with the reassurance headline vs control for mobile visitors only.
2. **A desktop headline that reassures without hiding the paid plan**, for example "Free for small teams. Team plan when you grow."

## About the traffic: a behaviour simulator, used openly

**The visitors are simulated**, which the hackathon rules allow. [`scripts/simulate.js`](scripts/simulate.js) is a **behaviour simulator built to test the pipeline end to end**. It sends each visitor through the real running app, so every exposure and click takes exactly the same Flagsmith code path a human visit would.

We wrote down the "true" behaviour before the run. This is a **planted effect** the experiment had to recover without knowing it in advance. Flagsmith and the analysis only see events, not these numbers.

| Segment (share) | Free click, planted | Free click, measured | Team interest, planted | Team interest, measured |
|---|---|---|---|---|
| Mobile (60%) control → reassurance | 8% → 12% | 7.9% → 12.8% | 1.5% → 1.5% | 1.7% → 1.6% |
| Desktop (40%) control → reassurance | 12% → 13% | 12.1% → 13.7% | 5% → 3.5% | 5.3% → 3.0% |

The experiment recovered the planted story: a big lift on mobile, a cost on desktop. It also behaved as statistics predict where it couldn't. The planted +1-point desktop lift came out "not significant" (p = 0.059), because we sized the run for 3-point effects, not 1-point ones. **These numbers show the pipeline and the decision process work. They are not claims about how real people react to this headline.** With real traffic, the same code, flags and analysis apply unchanged.

## Setup

**Requirements:** Node.js 18+ and a free [Flagsmith](https://flagsmith.com) account.

```bash
git clone https://github.com/sahu-SuMiT/headline-lab.git
cd headline-lab
npm install
cp .env.example .env      # paste your Flagsmith server-side environment key
npm start                 # http://localhost:3000
```

Without a key the app runs in **demo mode** with a local 50/50 split, so you can look at it straight away. Add `?device=mobile` or `?device=desktop` to the URL to force a device; otherwise the User-Agent decides.

### Configure Flagsmith (about 10 minutes)

1. **Flag:** create a feature `pricing_headline`, enabled, with the value `Start free`. Add a multivariate option with key `reassurance` and the value `Free forever for small teams. No card needed.`
2. **Metrics:** create *Free plan click* (event `free_plan_click`) and *Team plan interest* (event `team_plan_interest`). Measure both as **Occurrence**, higher is better. Event names must match exactly.
3. **Experiment:** create one on `pricing_headline` with 100% rollout, a 50/50 split and *Free plan click* as the primary metric. Paste the hypothesis and decision rule from above, then launch.
4. Put the environment's SDK key in `.env` as `FLAGSMITH_ENVIRONMENT_KEY` and restart `npm start`.

### Run it

```bash
npm run simulate -- 15000 --minutes 150    # the final run: 15,000 visitors over 2.5 hours
npm run simulate -- 2000                   # a quick run, as fast as possible
npm run analyze -- --run <runId>           # pre-registered tests + per-device table (runId is printed by simulate)
```

**A/A check:** create an identical flag `pricing_headline_aa` (both values `Start free`) with its own experiment. Then run:

```bash
FLAG_NAME=pricing_headline_aa npm start
npm run simulate -- 4000 --aa
```

Events reach Flagsmith in batches of about 10 seconds. Afterwards, press **Refresh** on the experiment page.

## What we learned about Flagsmith Experimentation

- **What worked well:** a single SDK call handles assignment and exposure. Event tracking was reliable: across 19,000 visitors, Flagsmith's counts matched our own log exactly. Ending an experiment with "Roll out control" changes what the flag serves with no redeploy.
- **What we'd like:**
  - **More than one metric per experiment**, so a guardrail can sit next to the primary.
  - **Results split by trait** (we sent `device`, but slicing came from our own log).
  - **A more careful banner.** "Winner Probability Confirmed" appeared at 58% in an A/A test, and at >99% for a change that failed its guardrail. The end dialog also preselects the leading variant.

## Project layout

```
server.js             Express app: visitor id, device detection, page, conversion endpoints, local log
src/flags.js          All Flagsmith code: client, getExperimentFlag, trackEvent, close, demo mode
src/eventlog.js       Append-only local event log (data/events.jsonl)
src/page.js           Server-rendered pricing page (only the headline varies)
public/               CSS and the two button handlers
scripts/simulate.js   Behaviour simulator with planted rates; drives the real app
scripts/analyze.js    Pre-registered tests + per-device breakdown from the local log
docs/                 Screenshots and analysis output for the pilot, A/A and final runs
```
