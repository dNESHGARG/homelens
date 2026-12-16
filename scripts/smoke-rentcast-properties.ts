/**
 * One bounded RentCast query. Prints aggregates ONLY; never raw addresses,
 * names, API keys or full provider payloads.
 *
 * Example: node --env-file=.env --import tsx scripts/smoke-rentcast-properties.ts
 */
import { createRentCastRuntime } from "../packages/application/src/rentcast-runtime.ts";

async function main() {
  const { provider, monthlyRequestLimit } = createRentCastRuntime();
  const page = await provider.search({ city:"Oakland",state:"CA",minBedrooms:3,limit:1 });
  const counts = {
    recordsReturned: page.records.length,
    coordinatesAvailable: page.records.filter(record => !!record.coordinates).length,
    bedroomsKnown: page.records.filter(record => !!record.bedrooms).length,
    garageKnown: page.records.filter(record => !!record.garageSpaces).length,
    historicalSaleKnown: page.records.filter(record => !!record.lastSale).length,
    availabilityUnknown: page.records.every(record => record.availability === "unknown"),
    resultMayBeTruncated: page.nextOffset !== undefined
  };
  console.log(JSON.stringify({provider:provider.id,mode:"one-request-smoke",monthlyLimit:monthlyRequestLimit,...counts},null,2));
}
main().catch(() => {
  console.error("Live smoke test failed. Check credentials, shared request budget, endpoint reachability and API access; no sensitive response was printed.");
  process.exitCode = 1;
});
