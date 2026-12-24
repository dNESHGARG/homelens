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


## Live UI observation and next controlled run — 2026-12-16

- Plain ChatGPT can generate editable requirements and detailed housing research without the HomeLens MCP widget; custom generated controls are not a differentiator by themselves.
- HomeLens Enhanced successfully connected to ChatGPT Desktop and invoked search-preview, evidence-evaluation and comparison MCP tools on fictional inputs.
- The live search-preview showed five mandatory criteria accurately, but appeared as a large light-themed embedded page in ChatGPT dark mode, unlike ChatGPT's native generated controls.
- Earlier comparison runs showed only Property A inside the narrow widget; both houses appeared in ordinary ChatGPT narrative below it. A committed responsive-widget change remains **unverified by live screenshots of a comparison**.
- These observations are qualitative and cannot establish comparative claim accuracy or product superiority.

**Next experiment:** Choose 2–3 real properties with permitted source links and identical source evidence available to both approaches. Run baseline ChatGPT versus ChatGPT + HomeLens with the same five constraints and compare (1) wrong/missing hard requirements, (2) unsupported Bay Bridge view and garage claims, (3) source provenance and freshness, (4) appropriate unknowns, (5) actionable next verification steps, and (6) number of interactions needed for a usable decision. Explicitly separate user-provided facts from verified original sources and score both methods with the same rubric.


## HL-007 source-backed review evaluation case

Run the same 2–3 actual public property records through plain ChatGPT and `review_sourced_properties`. In the HomeLens path, require each input property's HTTPS URL, source publisher, original record ID, observed time and only fields explicitly observed by the calling host. Save the exact inputs and output. Do not count URL presence as verification of the contents. Score omitted/contradicted attributes, stale/unknown listing status, view claim uncertainty, repeatability and verification next actions.

The first tool version does not inspect pages itself. A claimed source may still be erroneous; the benchmark must verify the supplied source facts independently when scoring.


## HL-007 live ChatGPT Desktop evidence handoff — passed (2026-12-16)

- `review_sourced_properties` was successfully invoked on three **real, publicly sourced Oakland property records** (5866 Harbord Drive, 6137 Girvin Drive, 4326 Terrabella Way). The connected MCP tool provided 15 structured property/requirement findings for five mandatory constraints, with a source ledger and native ChatGPT comparison rendering. No custom HomeLens widget or paid provider was called.
- Reported criterion outcomes: Harbord 4 supported/1 unknown; Girvin 4 supported/1 unknown; Terrabella 2 supported/2 unknown/1 contradicted. In particular, a specific Bay Bridge view stayed unknown for all homes despite promotional descriptions; Terrabella's 1,594 sq ft figure contradicted the user's 2,000 sq ft minimum, and the conflicting bathroom information remained unresolved.
- Important qualification: URLs, source claims, publisher record IDs and observation timestamps were **supplied by ChatGPT**. HomeLens did not itself fetch, authenticate, independently verify or inspect listing pages or photos; source provenance is not proof of source accuracy or current sale availability. The three records were reported off-market in the host research.
- This is successful **host integration**, not proof of superiority over ordinary ChatGPT. Controlled same-evidence baseline scoring is still pending; avoid a claim of ranking accuracy without auditing original sources. The host's recommendation to investigate Harbord first is its own synthesis, not an endorsed `best home` assertion by the deterministic engine.
- Earlier tool-discovery failure was resolved by updating the MCP registration/refresh; compile errors were corrected on PR #25 and the user confirmed `npm run check` (85 passing tests) and `npm run build:widget` passed.


## HL-017 historical product feedback
See [anonymized Dec 18 case, frozen baseline and matched experiment protocol](cases/HL017-OAKLAND-2026-12-18.md). Discovery and fixed-evidence evaluation are separate experiments; the pasted comparator is not a controlled result.
