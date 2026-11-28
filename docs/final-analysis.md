Source: data/events.jsonl, run abmx03yp2x
Visitors: 15000   Variants: control, reassurance

| role | metric | segment | control | reassurance | diff (pts) | 95% CI (pts) | p-value | significant |
|---|---|---|---|---|---|---|---|---|
| primary | free_plan_click | all | 9.6% (715/7484) | 13.2% (991/7516) | +3.6 | [+2.6, +4.6] | <0.001 | YES |
| exploratory | free_plan_click | mobile | 7.9% (359/4532) | 12.8% (585/4554) | +4.9 | [+3.7, +6.2] | <0.001 | (yes) |
| exploratory | free_plan_click | desktop | 12.1% (356/2952) | 13.7% (406/2962) | +1.6 | [-0.1, +3.4] | 0.059 | (no) |
| exploratory | team_plan_interest | all | 3.1% (234/7484) | 2.2% (164/7516) | -0.9 | [-1.5, -0.4] | <0.001 | (yes) |
| exploratory | team_plan_interest | mobile | 1.7% (77/4532) | 1.6% (75/4554) | -0.1 | [-0.6, +0.5] | 0.846 | (no) |
| guardrail | team_plan_interest | desktop | 5.3% (157/2952) | 3.0% (89/2962) | -2.3 | [-3.3, -1.3] | <0.001 | YES |

Primary and guardrail rows decide the outcome at p < 0.025 (Bonferroni over 2 tests).
Exploratory rows, in brackets, use p < 0.05 and only suggest what to test next.
