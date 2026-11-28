# Demo video script (target 2:30, hard max 3:00)

About 380 words of voiceover, at a normal speaking pace. Record your screen with your voice over it; your face isn't needed. Each scene lists **what to show** and **what to say**. Keep it simple: a smooth screen and a clear voice beat fancy editing.

## Before you record

- Start the app with `npm start`, then open these tabs in this order:
  1. `localhost:3000/?visitor=demo_a`
  2. Flagsmith → Experiments → **Pricing headline reassurance (final, 15k)**
  3. The GitHub README
  4. VS Code with `src/flags.js` open
- **Problem:** control is now rolled out, so every visitor sees "Start free". To show both headlines in scene 2, use demo mode for that shot: rename `.env` to `.env.off` and restart. `localhost:3000/?visitor=demo_b` shows **"Start free"** and `localhost:3000/?visitor=demo_a` shows the **reassurance** headline (both checked). Then rename the file back and restart.
  - The demo-mode banner shows on the page. That's fine; say "this is the local preview of both versions."
- Zoom your browser to 125% so text is readable. Close other tabs and notifications.

---

## 1. Hook (0:00–0:15)

**Show:** the Flagsmith banner "> 99% Winner Probability Confirmed… Consider rolling out reassurance to all users." (or `docs/final-banner.jpg`).

**Say:**
> "Flagsmith told me to roll this headline out to everyone, with over 99% confidence. I didn't. This is Headline Lab, and here's why saying no was the right call."

## 2. The test (0:15–0:40)

**Show:** the pricing page with control "Start free", then the reassurance headline. Point at the Free button and the Team "Notify me" button.

**Say:**
> "Taskloop is a pricing page for a team-task app. I tested one change: the headline 'Start free' against 'Free forever for small teams. No card needed.' The main metric is clicks on the free plan. But I had a worry: shouting 'free forever' might pull people off the paid Team plan. So I added a guardrail: Team plan interest on desktop must not drop."

## 3. Where Flagsmith fits (0:40–1:05)

**Show:** `src/flags.js`, highlighting `getExperimentFlag(FLAG_NAME, visitorId, traits)` and `trackEvent`. Then the flag `pricing_headline` with its two values in Flagsmith.

**Say:**
> "Flagsmith runs the experiment. One call, getExperimentFlag, picks each visitor's headline and records the exposure, with their device as a trait. Every click goes back as a trackEvent. Flagsmith joins them per visitor and does the statistics. And if Flagsmith is unreachable, the page falls back to the control headline."

## 4. Doing it properly (1:05–1:35)

**Show:** the README section "How we got to 15,000 visitors": the pilot screenshot, the sample-size table, then the A/A screenshot.

**Say:**
> "My first try, 2,000 visitors, was a coin flip: 51 to 49. So I worked out the size properly. The hardest question, the desktop guardrail, needed about 14,000 visitors, so I fixed 15,000 in advance. Then I ran an A/A test, with the same headline on both sides. The counts matched my own log exactly, so the pipeline is fair. But Flagsmith still showed 'winner confirmed' at 58%, which is a coin flip. So I wrote the decision rule into the hypothesis before the real run: ship only if free clicks rise and desktop Team interest doesn't fall."

## 5. Results (1:35–2:10)

**Show:** the Flagsmith results (7,484 vs 7,516, 9.6% vs 13.2%, +38%). Then scroll the README to the pre-registered table, highlighting the PASS and FAIL rows.

**Say:**
> "Fifteen thousand visitors later: free clicks went from 9.6 to 13.2 percent. That's a 38 percent lift, and Flagsmith says roll it out. But Flagsmith allows one metric per experiment, so the guardrail comes from my own event log. On desktop, Team plan interest fell from 5.3 to 3 percent. The primary passed and the guardrail failed. So I ended the experiment in Flagsmith with 'Roll out control'. No redeploy needed."

**Show:** the experiment marked "Completed".

## 6. Honesty and next step (2:10–2:30)

**Show:** the README planted-vs-measured table.

**Say:**
> "To be upfront: the traffic is simulated. I planted a known behaviour, a big lift on mobile and a cost on desktop, and the experiment recovered it without knowing it in advance. That's the evidence the pipeline works. The next test is the new headline on mobile only, using a Flagsmith segment on the device trait. Code and full write-up are on GitHub. Thanks for watching."

**Show:** the GitHub repo URL on screen: `github.com/sahu-SuMiT/headline-lab`.

---

## Recording tips

- Do one full practice run without recording, timing it. If it runs over 2:45, shorten scene 4 first.
- It's fine to record each scene separately and join them. The free Clipchamp app on Windows works well.
- Upload to YouTube as **Unlisted** (or Loom), check the link opens in a private window, then paste it into the submission.
