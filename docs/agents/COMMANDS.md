# HomeLens command router

Commands are conversational conventions: agents should infer the same intent from ordinary language. Repository-local SKILL.md files provide portable instructions, but host discovery of those files is not guaranteed.

| Command | Behavior |
| --- | --- |
| `$work [HL-###]` | Select highest-priority ready unblocked GitHub issue (or named one), execute appropriate workflow, run local tests where feasible, open PR for owner review |
| `$tickets [filter]` | List **live** open issues grouped by type, priority, milestone and blocker |
| `$P0` | Show highest-priority open issues, ordering blockers before downstream work |
| `$brainstorm [topic]` | Explore user needs, alternatives, hypotheses and trade-offs without coding by default |
| `$research [question]` | Investigate with evidence, source URLs and unknowns; do not confuse simulated personas and actual interviews |
| `$spec [feature]` | Incorporate approved decisions into product spec, journeys and acceptance criteria |
| `$architect [area]` | Define minimal contracts, trade-offs, boundaries and test seams |
| `$test [scope]` | Run applicable checks locally, diagnose defects and report exact evidence |
| `$review [PR]` | Review spec, architecture, correctness, data rights and tests |
| `$status` | Summarize live GitHub state, milestone exit criteria, blockers and next ready issue |

## Natural language routing
- “What if”, “explore”, “idea” -> brainstorm.
- “Check”, “investigate”, “market research” -> research.
- “Implement”, “fix”, “continue”, “execute next” -> work.
- “What's left?” -> tickets; “what's P0?” -> P0.
- For combined requests, research only as needed to fulfill the requested action.

## Priority
Named issue > ready unblocked P0 blocker/bug > P0 milestone dependency > P1 current milestone > P2. Prefer the smallest verified vertical slice. Issue state from **GitHub**, not a static file. Never fake completion or run work requiring missing secrets.