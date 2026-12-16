# ChatGPT Enhanced widget — HL-006 initial P0 slice

The canonical interactive UI is `clients/chatgpt/index.html` + `src.ts`, compiled into a single-file MCP Apps resource with Vite.

## Implemented in this slice
- Responsive styled search experience for buy/rent and editable city.
- Criteria cards with must/prefer/open importance, editable target, remove, add and reset.
- Summary indicators and clearly differentiated Confirmed, Near and Needs verification result states.
- Honest map empty state: no fictional pins, coordinates or commute times.
- Host MCP Apps SDK lifecycle and an explicit "preview only" result. No RentCast dependency.

## Known limitations — do not claim feature complete
- Existing `preview_home_search` accepts only transaction/city; **additional edited criteria remain widget-local** and are not yet interpreted, persisted or searched by the MCP server. This UI is a visual/interaction slice, not a real listing engine.
- The match tabs are intentionally empty, rather than showing fake homes or live-availability claims.
- Map and listing cards need a sourced ListingRepository and structured search response in a subsequent slice.
- The legacy `widget.html` is an unused older proof-of-concept; `index.html` is the Vite build entry.
- Actual rendering within ChatGPT, accessibility audits, and browser interaction tests have not been executed by the GitHub connector. Validate in a host session before marking HL-006 complete.

## Next acceptance increments
1. Typed criteria update/tool contract and round-trip of all user edits between widget and server.
2. Canonical listing response -> cards, evidence markers, three result buckets and real lat/long map synchronization.
3. Compare/select interactions, refined visual states, keyboard and screen reader validation.
4. Run real ChatGPT-host smoke test (separate HL-002 verification) and benchmark against the same Core prompts.
