---
name: review
description: Review HomeLens PRs and apply requested review fixes directly to an existing PR.
---

# $review — PR inspection and feedback resolution

Invoke for "review PR", "review the code", "address review comments", "fix feedback" and `$review [PR]`.

## Review mode
Read live PR metadata, diff, linked issue, actual inline review threads, general comments, specs and recent commits. Inspect correctness, architecture, tests, provider rights, secrets, buy/rent invariants and reliability. Report actionable findings with locations, severity and reproduction. Do not rubber-stamp.

## Address-feedback mode
1. Fetch **current actual review threads** and review submissions; do not guess what the reviewer wrote.
2. Identify all actionable unresolved comments. Link each to files and verification steps. If feedback conflicts, describe the ambiguity.
3. Check current PR head and base before editing; modify the **same head branch**, never open a duplicate PR by default.
4. Implement scoped changes, add tests where behavior changed, run applicable **local** checks, record limitations and avoid CI.
5. Reply to individual threads where supported, or update the existing PR summary with the fix and relevant commit.
6. Do not mark review threads resolved on the reviewer's behalf, approve the PR, or merge it. The owner decides.

Keep remote GitHub operations batched, and do not repeat permission-triggering retries. Separate what was implemented, locally tested, and still awaiting runtime/host validation.
