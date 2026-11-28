Source: data/events.jsonl, run aamx03u9hn
Visitors: 4000   Variants: control, control_copy

| role | metric | segment | control | control_copy | diff (pts) | 95% CI (pts) | p-value | significant |
|---|---|---|---|---|---|---|---|---|
| primary | free_plan_click | all | 8.8% (174/1988) | 8.9% (180/2012) | +0.2 | [-1.6, +2.0] | 0.829 | no |
| exploratory | free_plan_click | mobile | 7.1% (84/1181) | 6.5% (79/1215) | -0.6 | [-2.6, +1.4] | 0.553 | (no) |
| exploratory | free_plan_click | desktop | 11.2% (90/807) | 12.7% (101/797) | +1.5 | [-1.7, +4.7] | 0.347 | (no) |
| exploratory | team_plan_interest | all | 2.0% (40/1988) | 3.0% (61/2012) | +1.0 | [+0.0, +2.0] | 0.040 | (yes) |
| exploratory | team_plan_interest | mobile | 1.0% (12/1181) | 1.2% (15/1215) | +0.2 | [-0.6, +1.1] | 0.612 | (no) |
| guardrail | team_plan_interest | desktop | 3.5% (28/807) | 5.8% (46/797) | +2.3 | [+0.2, +4.4] | 0.028 | no |

Primary and guardrail rows decide the outcome at p < 0.025 (Bonferroni over 2 tests).
Exploratory rows, in brackets, use p < 0.05 and only suggest what to test next.
