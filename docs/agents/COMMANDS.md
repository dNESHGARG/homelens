# HomeLens command router

Agent commands are conversational shortcuts; natural language can invoke the same behaviors. Repository-local skills live in `.agents/skills/`.

| Command | Behavior |
| --- | --- |
| `$work [HL-###]` | Pick and implement the next ready, unblocked issue, open a PR |
| `$tickets` | Read actual open GitHub issues grouped by status and priority |
| `$P0` | Identify the highest-priority unblocked work and dependencies |
| `$brainstorm` | Explore hypotheses and trade-offs without implementing by default |
| `$research` | Investigate and document evidence, sources and uncertainty |
| `$spec` | Update approved product requirements and acceptance criteria |
| `$architect` | Define minimal architecture, interfaces and tests |
| `$test` | Run applicable local checks and report evidence |
| `$review [PR]` | Inspect a PR or **apply live review feedback on the same PR branch**; leave it for owner approval |
| `$status` | Read live issues/PRs and report current state |

## Routing
"Address comments on PR" invokes the PR review skill in feedback mode: fetch inline threads, implement fixes, run local tests, update the **existing** PR. "Review PR" invokes inspection mode. Both prohibit CI gates, automatic merge, or automatically resolving someone else's review thread.

Named issue > ready P0 bug/blocker > current milestone dependency > P1 > P2. Read GitHub for live state; static markdown is not the ticket database.
