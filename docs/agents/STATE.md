# HomeLens handoff — 2026-12-16

GitHub issues and PRs are authoritative. Owner reviews and merges; no GitHub Actions/CI.

- Core installed/tested. Enhanced preview and criteria round-trip built, but live ChatGPT MCP connection not yet verified.
- PR #16 property-record adapter / parallel repository / shared Redis budget merged. PR #17 Node strip-only TS class fix merged. User ran `npm run check`: **40 passed, 0 failed**.
- User configured Upstash and RentCast locally and ran **one** budget-gated live RentCast property-record request: 1 record; coords + bedrooms present; garage + historical sale missing; availability unknown. `RENTCAST_MONTHLY_REQUEST_LIMIT=1` consumed for UTC December in HomeLens counter; do not retry or raise limit automatically.
- User compared an anonymous plugin-free ChatGPT session that supplied listings, images, maps, near matches and past sales. The product must outperform **ordinary ChatGPT**, not just conventional real-estate search. Existing ChatGPT capabilities are not HomeLens differentiation.
- **Current decision:** shift P0 to source-backed evidence ledger, editable brief, reproducible decision classification, explicit discovery-to-MCP handoff, comparison/verification workflow and controlled benchmark. RentCast remains optional and should not be called for most development.
- This new branch adds first offline evidence evaluator and product/architecture/test/roadmap realignment; later work must prove host handoff and benchmark claims. Do not fabricate claims, use unstated tool results or commit secrets.
