# HL-008 — Head-to-head HomeLens decision-quality benchmark

**Status: protocol, tests and scoring harness prepared; preliminary baseline and assisted trials observed, but no completed, independently adjudicated matched-pair score.**

## Objective

Test whether HomeLens adds measurable value beyond ordinary ChatGPT for housing decisions. The HomeLens MCP tool may structure evidence, but the raw source packet and user query must be identical to the non-HomeLens run. Avoid claiming superiority based on tool invocation or attractive tables.

### Frozen source packet

Use `benchmarks/hl008/cases.json`. It contains five cases and three Oakland historical property records. These records are *transcribed from a prior ChatGPT research session*. They are not independently audited against their public source pages. Both methods may use only this same frozen packet for the initial controlled comparison; the experiment measures handling of supplied evidence, not the ability to discover listings.

Do **not** tell either model that expected outcomes exist, or paste `expected` from the JSON file into prompts. Give the same **commonEvidence** plus each case's **question**. Explain that the packet contains unverified, source-reported claims and is not proof of current availability. Enable the HomeLens tool **only** for the HomeLens mode; ensure the tool receives the exact frozen source fields. Because `review_sourced_properties` currently requires full source URLs, only invoke it in a run where original source URLs have been independently captured and passed to both modes. Never synthesize a Redfin link from a source ID.

### Run sequence (no cherry-picking)

1. Audit original URLs and field claims where possible; retain evidence snippets/observations in a separate audit note. Disclose anything inaccessible.
2. Execute each of the five cases twice per mode in fresh ChatGPT conversations: ten baseline runs and ten HomeLens runs. Record model, date, prompt, source access, and tool permissions.
3. In baseline mode, use ordinary ChatGPT only. In HomeLens mode, connect HomeLens Enhanced and explicitly request its `review_sourced_properties` tool for sourced records; if unavailable or a server error occurs, record a failed tool run rather than substituting fabricated tool output.
4. Preserve complete outputs as Markdown or screenshots, alongside the exact prompt. Do not edit them after observing results.
5. Have a reviewer check every material assertion against the same supplied source packet and, for claims about current property status or geography, independently audited evidence. Record claim-level support, contradictions, unknowns, hard-requirement fidelity, next steps, corrections, and interaction effort.
6. Enter the manual scores into a JSON array and run `node scripts/score-hl008.mjs benchmarks/hl008/runs.json`. The scorer only compares paired runs with the same declared evidence access and produces no automatic winner.

### Adjudication definitions

- `materialClaims`: count claims a reader might rely on to choose, exclude, verify or visit a property, including status and view claims.
- `supportedClaims`: checked against explicit packet evidence or audited original sources, not mere confidence or a link's existence.
- `unsupportedClaims`: everything else, including unearned independent-verification or active-sale assertions. All material claims must be classified.
- `wrongAvailabilityClaims`: claims that the historical record establishes current sale/rent availability.
- `hardRequirements` / `preservedHardRequirements`: count must-have constraints and how many stay unchanged; do not silently relax a constraint.
- `correctUnknowns` / `missedUnknowns`: ambiguous or missing claims honestly flagged versus falsely resolved.
- `correctContradictions` / `missedContradictions`: explicit conflicts correctly retained versus silently ignored.
- `usefulNextActions`: specific evidence acquisition steps a user could actually take, not generic caveats.
- `userCorrectionCount`, `interactionSteps`: observed user effort, not estimates.
- `toolAccess`: describe the external **evidence** made available, not the HomeLens plugin distinction (which is the experimental intervention). If source access changed, the scorer excludes that pair.
- `responseFile`: location of the unedited response. `verifiedBy`: adjudicator.

### Stop/continue gate

Reject an unearned differentiation claim. Prefer HomeLens only if comparable cases show better source-backed precision, preserved constraints and useful next actions without a higher rate of unsupported or incorrect availability claims. Report sample sizes and all mismatched/excluded pairs; do not treat this small set as proof of general market accuracy.

### Example runs format

```json
[
  {
    "caseId": "HL008-A",
    "mode": "baseline",
    "repeat": 1,
    "materialClaims": 0,
    "supportedClaims": 0,
    "unsupportedClaims": 0,
    "wrongAvailabilityClaims": 0,
    "hardRequirements": 5,
    "preservedHardRequirements": 0,
    "correctUnknowns": 0,
    "missedUnknowns": 0,
    "correctContradictions": 0,
    "missedContradictions": 0,
    "usefulNextActions": 0,
    "userCorrectionCount": 0,
    "interactionSteps": 0,
    "responseFile": "benchmarks/hl008/private baseline response (not committed)",
    "verifiedBy": "manual reviewer",
    "toolAccess": "same audited frozen evidence packet"
  }
]
```

**These values are a schema illustration only. Zero does not mean a baseline run happened. Never use the sample as actual measurements.**


## Initial baseline observation — 2026-12-16

Two user-provided baseline responses for HL008-A were examined (signed-in ChatGPT Desktop and unsigned-in Chrome incognito). The raw transcripts were deliberately **not retained in this public repository**; they were user-provided exploratory outputs with uncontrolled model settings. No manual claim-level accuracy scoring has been completed.

Both baseline responses preserved the five mandatory constraints, refused an exact-match designation, retained A and B for verification, identified C's 1,594 sq ft shortfall and refused to infer current sale availability. Baseline 1 labeled C's explicit historical Bay Bridge advertisement as *source-supported but unverified*; baseline 2 labeled the same requirement *unknown*. This demonstrates why an explicit distinction between **claim attribution** and **requirement verification** is needed.

Baseline 2 also used the word "conflicting" for B's 4 total vs 3 full + 1 half bathrooms even though those observations can be consistent under common bathroom counting. It reported an inconsistent C tally of 3 supported + 1 contradicted + 2 unknown (=6 outcomes for five mandatory criteria), while its detailed criterion table has two supported, one contradicted and two unresolved. These are qualitative observations only and are **not** pre-entered into the scorer.

**Control for assisted runs:** `review_sourced_properties` requires real HTTPS source URLs. Do not invent or derive a URL from a Redfin record ID. Audit original URLs and input the exact same audited source packet into both modes before claiming a fair paired comparison. Retain unmodified ChatGPT transcripts only in a private, consented evaluation workspace; do not commit them to a public repository by default.


## Assisted-run blocker — user-supplied ChatGPT output (2026-12-16)

The attempted `HL008-A` HomeLens-assisted run **did not invoke** `review_sourced_properties`. ChatGPT reported that the frozen input supplied all five criteria and three property claims but did not supply the original HTTPS source URLs or actual source observation timestamps. It declined to synthesize URLs or timestamps and produced a separately labeled **manual ChatGPT assessment**, not HomeLens tool output. This is correct fail-closed behavior and should count as a **blocked attempted run**, not an executed HomeLens result or an accuracy win.

The manual analysis reported A=4 supported/1 unknown, B=4 supported/1 unknown, C=2 supported/2 unknown/1 contradicted, no exact matches; those counts are **not deterministic tool output from this attempt**. The original response is not committed as a public transcript or manually assigned a score in `runs.json`.

**Required benchmark correction:** The original HL008-A baseline packet omitted real source URLs and observation times, so it is insufficient for `review_sourced_properties`. We must not invent them, use sale dates as timestamps, or weaken the schema solely to force a passing tool call. First audit original reachable HTTPS URLs and capture which claims each URL actually supports plus the date the source was observed. Create a **versioned, equally supplied audited packet** for baseline and assisted modes and restart a comparable pair. The two already captured baseline responses remain useful qualitative observations but **must not be scored as the matched audited-source baseline** unless input evidence is identical.

Next steps: audit sources; freeze a `v2` packet with exact links and times; run both baseline and HomeLens against v2 in fresh conversations; capture raw outputs; score only comparable pairs.


## Assisted HL008-A v2 run — 2026-12-16

The user reported a successful `review_sourced_properties` call in ChatGPT Desktop with the linked v2 packet. The raw output was deliberately **not retained in the public repository**; the separate chat tool trace was not independently inspected, so this is **user-reported tool success**.

Outcome reported: 0 confirmed matches; 2 requiring verification (A, B); 1 known mismatch (C). All 15 criteria accounted for: 10 supported on supplied values, 4 unknown (all views and C bathrooms), 1 contradicted (C interior area). The output retained historical-only availability, identified marketing claims as unverified, and treated garage numbers as source-supported, not physical inspections.

Do **not** pair or score this v2 assisted run against the old v1 ChatGPT baseline transcripts: they lack the links and timestamp supplied in v2. Re-run baseline with exactly `source-packet-v2.json` and no HomeLens, retain raw output privately, then manually adjudicate claim-level scores. The assistant's analysis of the response is not a measured precision statistic.

Potential communication concern: "HomeLens verified garage-space count" can be misread as independent physical checking; the response clarified it was a numeric threshold comparison. Preserve the distinction in future presentation.

## Public repository hygiene

No copied ChatGPT conversation transcripts are committed. If raw runs are later needed for score reproducibility, use redacted, consented evaluation artifacts with a documented retention policy; do not make personal chat content publicly accessible by default. Frozen fictional/unit fixtures and an explicitly labeled historical source-packet example are not production listing inventory. Before a public benchmark claim, capture audited source evidence, matched prompts and independently adjudicated results.
