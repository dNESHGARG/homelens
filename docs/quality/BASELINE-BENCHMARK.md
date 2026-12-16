# HomeLens vs ordinary ChatGPT — baseline protocol

Status: **designed, not executed as a controlled benchmark**. The user's incognito ChatGPT trial demonstrates capabilities but not reliability or accuracy.

## Experimental control

Use 20 frozen tasks spanning buy/rent, North Bay view, Oakland patio, historic sales, off-market uncertainty, geographic ambiguity, no live tools, stale source, conflicting attributes, rental price units, and repeated refinements. For each task, run ordinary ChatGPT and HomeLens Core; add Enhanced only when actually connected. Record date, model/client, login state, tools available, prompt, source URLs, response and elapsed interaction steps. Same prompt and comparable source permissions are mandatory; otherwise label non-comparable.

## Scoring rubric (per run)

- **Source-backed claim precision:** number of material claims supported / material claims presented. Track unsupported claims and wrong status as separate critical defects.
- **Hard-requirement fidelity:** correct interpretation, explicit unknowns, no silent relaxation, correct buying/renting.
- **Decision progress:** verification questions answered, high-impact unknowns recognized, concrete next action per candidate.
- **Reproducibility:** repeat ranking with identical fixed evidence and criteria; note inconsistent output or weights.
- **Effort:** user corrections, steps to shortlist and time if available; report missing measures rather than estimating.
- **Experience:** ability to edit criteria, view evidence and compare without burying caveats.

Use a spreadsheet/report with item-level raw observations, not a fabricated winner score. Test same scenarios at least twice for qualitative stability; synthetic tests demonstrate internal logic, not benchmark superiority.

## Gate

Do not claim HomeLens is better until measured. Candidate improvement is a hypothesis and should be rejected if evidence does not justify complexity or recurring provider costs.
