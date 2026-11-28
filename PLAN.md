# Toggle Wars: final plan (Track 01, Test Something Real)

**Deadline:** Sunday 29 Nov 2026, 8:00 PM IST. **Target submit:** 2:00 PM IST Sunday.
**Submission needs:** public GitHub repo, README (setup + how Flagsmith is used), short demo video.
**Judged on (in order):** use of Flagsmith, impact, creativity, demo video.

## Where things stand (Fri 27 Nov, ~11:45 PM IST)

- App works and is connected to Flagsmith (key in `.env`, which git ignores).
- Flagsmith project "My first project", Development environment:
  - Flag `pricing_headline`: control "Start free", variant `reassurance` "Free forever for small teams. No card needed."
  - Metric "Free plan click" (event `free_plan_click`, occurrence, higher is better)
  - **Pilot experiment, ID 1472**, still running: 2,006 visitors, 11.5% vs 11.4%, chance to be best 51/49. That's underpowered, and it is the pilot's lesson.
- Simulator verified offline: 20,000 visitors gave 10.3% vs 13.0% (assumed 10% vs 13%).
- Local git: 1 commit. No GitHub repo yet. `gh` CLI is not installed, so create the repo in the browser.
- **Approvals given:** end experiment 1472, create a public GitHub repo.

## Progress log

**Fri night (done):** pilot 1472 ended (control rolled out), screenshot in `docs/pilot-results.jpg`. Team "Notify me" + `team_plan_interest`, device trait + local log (`data/events.jsonl`), planted-effect simulator, `analyze.js`. Repo: https://github.com/sahu-SuMiT/headline-lab

**Sat morning (done):**
- Metric "Team plan interest" created in Flagsmith.
- **Flagsmith limitation found:** an experiment takes exactly ONE metric (the wizard shows "Measurement (1 metric)"). So Flagsmith judges the primary metric; the guardrail and the per-device split come from `analyze.js` on the app's own log. Say this openly in the README (it's also useful product feedback).
- **A/A check, experiment 1607** (flag `pricing_headline_aa`, both "Start free"), run `aamx03u9hn`, 4,000 visitors. Flagsmith: 1,988 vs 2,012, 8.8% vs 8.9%, 58% "chance to be best", which matches our log exactly. Flagsmith's banner still said "Winner Probability Confirmed… consider rolling out" at 58%, which is a coin flip, so don't trust banners; use a pre-registered rule. In our analysis, 2 of 12 comparisons were "significant" by chance, so we **pre-registered 2 decisive tests at p < 0.025 (Bonferroni)**: free click (all) and team interest (desktop). Under that rule the A/A passes (guardrail p = 0.028, close). Saved: `docs/aa-results.jpg`, `docs/aa-analysis.md`. Experiment completed, flag turned off.
- **Final experiment created and running:** "Pricing headline reassurance (final, 15k)" on `pricing_headline`, 50/50, primary metric Free plan click; hypothesis contains the stopping rule and the decision rule.
- **Final run started:** run `abmx03yp2x`, 15,000 visitors over 150 min (started 1:18 PM IST Sat → ends ~3:50 PM IST). Output in `data/final-run.log`.

**Decision rule (pre-registered):** ship to everyone only if free_plan_click rises AND desktop team_plan_interest does not fall (each p < 0.025). Expected given the planted effect: the guardrail fails, so **don't ship globally**. The mobile lift is exploratory, which makes it the candidate for the next test (mobile-only rollout / confirmation), and desktop needs a different headline.

**Sat afternoon (done): final results, experiment 1608, run `abmx03yp2x`.**
- Flagsmith: 7,484 vs 7,516 visitors, 9.6% vs 13.2% free click, +38.0% relative lift, >99% chance to be best. This matches our log exactly. Banner: "Consider rolling out reassurance to all users." Screenshots: `docs/final-banner.jpg`, `docs/final-results.jpg`.
- `docs/final-analysis.md` (pre-registered tests):
  - Primary, free click (all): +3.6 pts [+2.6, +4.6], p < 0.001. **PASS**
  - Guardrail, desktop team interest: 5.3% → 3.0%, −2.3 pts [−3.3, −1.3], p < 0.001. **FAIL**
  - Exploratory: mobile free click +4.9 pts; desktop free click +1.6 pts (p = 0.059); mobile team interest flat.
- Planted vs measured: mobile free 8→12% vs 7.9→12.8%; desktop free 12→13% vs 12.1→13.7%; desktop team 5→3.5% vs 5.3→3.0%. The pipeline recovered the planted effect.
- **Decision under the pre-registered rule: do NOT ship globally**, even though Flagsmith's banner recommends it. Experiment 1608 completed with **"Roll out control"**: everyone sees "Start free". Checked: 6 new visitors all got control. Screenshot `docs/final-completed.jpg`. Next test: reassurance headline for mobile only.

**README rewritten (done):** story-first headline, decision rule, Flagsmith usage, single-metric limitation, pilot → sample size → A/A → results → decision, planted vs measured, setup, product feedback.

**Video script (done):** `docs/video-script.md`, about 2:30.

**Video built (done):** `video/headline-lab-demo.mp4`, 2:53, 1080p, ElevenLabs voice "Eric" (rebuild: `node video/tts.mjs && node video/slides.mjs && node video/build.mjs`).

**Tour video built (done):** `video/headline-lab-tour.mp4`, 2:53, real navigation of the app, Flagsmith and GitHub with a moving cursor (`node video/login.mjs` once, then `node video/tour.mjs`). Preferred over the slide version.

**Video uploaded (done):** https://youtu.be/VO-wqLOf6mg (unlisted, plays signed out), linked at the top of the README.

**Next (user):** submit by 2 PM IST Sun, star Flagsmith on GitHub.

## Steps

### Fri night
1. Screenshot the pilot results into `docs/`, then **end experiment 1472** (keep it as the pilot).
2. Turn the Team plan button into **"Notify me"** and track event `team_plan_interest`.
3. Server logs each exposure and click with variant and device to a local JSONL file, and sends `device` as a Flagsmith trait.
4. Create the public GitHub repo and push.

### Sat morning
5. Simulator upgrade: 60% mobile / 40% desktop, visits spread over a few hours, planted true rates:

   | | Free click (control → reassurance) | Team interest (control → reassurance) |
   |---|---|---|
   | Mobile (60%) | 8% → 12% | 1.5% → 1.5% |
   | Desktop (40%) | 12% → 13% | 5% → 3.5% |

6. **A/A check** on a separate flag (identical versions). Expect no winner, which proves the pipeline is fair.
7. Create the **final experiment**: primary = free-plan click, secondary = team-plan interest. Put the **15,000-visitor fixed stopping rule** in the hypothesis.
8. Start the 15,000-visitor run.

### Sat afternoon
9. Analysis script: per-device rates from the local log (Flagsmith shows totals; per-trait slicing is unconfirmed).
10. README: pilot → sample-size table → planted vs measured rates → screenshots → decision.
    - Expected decision: ship the reassurance headline to **mobile only**, keep control on desktop. Next test: a desktop headline that reassures without hurting the Team plan.
    - Describe the simulator openly as a **behaviour simulator built to test the pipeline end to end**. Recovering a planted, known effect is the evidence that the pipeline works.

### Sat evening
11. Demo video script (2–3 min: problem → what we built → where Flagsmith fits → results → decision). The user records it.

### Sun morning
12. Polish, final check, **submit by 2 PM IST**. Star Flagsmith on GitHub (AirPods draw).

## Sample-size justification (80% power, 95% confidence)

| Question | Smallest effect we care about | Per version | Total |
|---|---|---|---|
| Free click, all visitors | +3 pts on ~10% | ~1,800 | ~3,600 |
| Free click, mobile only (60%) | +3 pts | ~1,800 mobile | ~6,000 |
| **Team interest, desktop only (40%)** | **−1.5 pts on ~4–5%** | **~2,850 desktop** | **~14,200** |

The desktop guardrail is the hardest question, so it sets the target: **15,000 visitors**, fixed in advance, judged once at the end.

## Out of scope
Track 02 agent, Track 03/04, extra features. Depth on one experiment wins.
