# Synthetic fixtures

Only fictional, rights-safe test data. No live licensed property snapshots or private interview records.

`nearby-school-search.json` and `nearby-school-results.json` are intentionally
synthetic listing and school evidence, with example.org URLs. Never interpret
them as real listings. To inspect the revisioned school findings in the actual
offline widget (without MCP HTTP, a tunnel, a provider or ChatGPT), run:

```sh
npm run preview:offline -- tests/fixtures/nearby-school-search.json --school-results=tests/fixtures/nearby-school-results.json
```

Expected: seven saved properties, 25 original facts, four initial lookup
outcomes, one high-rating skip, two remaining candidates, revision 2. The
preview opens the widget directly; add `--qa` for the developer comparison dashboard. The simulated host is read-only; the actual expansion button requires
live host integration or another captured operation.
