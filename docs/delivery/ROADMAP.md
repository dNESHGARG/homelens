# Roadmap — one plugin, two capabilities

| Priority | Phase | Delivery | Exit criterion |
| --- | --- | --- | --- |
| P0 | Core packaging | Portable `plugin.json`, reusable search skill, evaluation corpus | Installs and runs without MCP or RentCast |
| P0 | Core experience | Natural language -> transparent editable criteria -> source-backed comparisons | Demonstrates buy/rent and follow-up with authorized host tools |
| P0 | Enhanced UI | Polished interactive criteria, cards, map, ranking groups, editing and evidence status | Runs in ChatGPT with MCP Apps tool/resource; meaningful usability |
| P0 | Behavioral parity | Shared evaluation scenarios and traceable Core/Enhanced rules | Same request classification and missing-evidence handling |
| P1 | Optional MCP service | Existing MCP transport as thin Enhanced host integration, server-independent business logic | No dependency on any listing provider |
| P1 | Optional provider | RentCast or equivalent, if helpful for coverage or consistency | Bounded real calls, usage rights and cost controls |
| P1 | Trust/finance | Purchase/rental estimates, coverage gaps and attribution | Source/assumptions clearly shown |
| Later | Enrichment | Commute, schools, local amenities, multi-source aggregation, additional AI hosts | Evidence-backed; independently authorized |

**No hosted CI, no automatic merge.** Keep review in the original PR. Hosting and RentCast are not prerequisites to building or distributing Core.

**Known platform constraint:** Custom iframe/widget UI is provided through MCP Apps, not by a skills-only plugin. Enhanced requires connection + runtime; native ChatGPT presentation is Core's UI.
