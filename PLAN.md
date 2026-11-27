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
