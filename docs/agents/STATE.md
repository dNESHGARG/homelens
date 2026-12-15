# HomeLens handoff — 2026-12-15

GitHub issues/PRs are authoritative; this is a project-direction note.

**Current product decision:** one installable HomeLens plugin, standalone Core + optional Enhanced. Enhanced extends Core semantics and can use MCP-powered custom UI. Core uses authorized ChatGPT tools and needs neither HomeLens server nor RentCast. Rich custom UI is **P0**, not deferred. RentCast remains optional and should not block Core.

The existing MCP source is an optional Enhanced adapter, not the primary product. No real ChatGPT installation / UI session has been validated.

The Core package lives in `plugins/homelens` with a portable manifest, home-search skill and evidence-reference file. Test cases under `tests/evals` establish a baseline against ordinary ChatGPT, but benchmark results are not claimed.

A single package with optional MCP connectivity is the design target. Do not put an invented endpoint or registered app ID in the manifest; current package is Core-only and can be extended once the service exists.

No CI, no auto-merge, no hiring-related descriptions in source/docs.
