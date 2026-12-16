# HomeLens handoff — 2026-12-16

GitHub issues and PRs are authoritative.

- HomeLens is one plugin: standalone skills-only Core plus optional MCP Enhanced; source-backed evidence and interactive discovery are the product goals.
- PRs #12–15 merged: RentCast listing research, Core package, Enhanced criteria UI foundation and criteria round-trip/local plugin marketplace. HomeLens Core was manually installed and user-tested; Enhanced live-host verification not established.
- **HL-004 ongoing:** add property-record discovery for **all US homes**, regardless of current listing status. The physical property is not equivalent to a listing. New parallel PropertyRecordProvider interface and RentCast /v1/properties adapter plus synthetic tests are on the current feature branch; ATTOM/Regrid can run concurrently once implemented/authorized.
- No real RentCast API request has been performed. The adapter defaults to a denied request budget and requires an injected key and explicit atomic budget grant. No cross-provider auto-merging by address; preserve source-level provenance.
- Next: local validation; key + shared budget, one bounded live probe; ATTOM/Regrid adapters when authorized; presentation integration without assuming a property is for sale.
- Never fabricate homes, views, property status or API tests. No CI, no auto-merge, no secrets committed.
