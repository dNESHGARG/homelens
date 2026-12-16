import { validatePropertySearch } from "./property-records.ts";
import type { PropertyPage, PropertyRecord, PropertyRecordProvider, PropertySearch } from "./property-records.ts";

/** A provider may fail without erasing results from other independent providers. */
export interface AggregatedPropertySearch {
  records: PropertyRecord[];
  sources: { provider: string; count: number; warnings: string[] }[];
  failures: { provider: string; reason: string }[];
  /** More than one provider may describe the same home; do not collapse unproven identities. */
  possibleDuplicates: { sources: string[]; reason: string }[];
}
export class ParallelPropertyRepository {
  private readonly providers: readonly PropertyRecordProvider[];
  constructor(providers: readonly PropertyRecordProvider[]) {
    this.providers = providers;
    if (new Set(providers.map(provider => provider.id)).size !== providers.length) throw new Error("Duplicate provider ID");
  }
  async search(query: Readonly<PropertySearch>): Promise<AggregatedPropertySearch> {
    validatePropertySearch(query);
    const settled = await Promise.allSettled(this.providers.map(provider => provider.search(query)));
    const records: PropertyRecord[] = [];
    const sources: AggregatedPropertySearch["sources"] = [];
    const failures: AggregatedPropertySearch["failures"] = [];
    settled.forEach((outcome,index) => {
      const providerId = this.providers[index].id;
      if (outcome.status === "rejected") {
        failures.push({ provider: providerId, reason: "Provider unavailable or query failed" }); // No secret leakage
        return;
      }
      const page: PropertyPage = outcome.value;
      if (page.provider !== providerId || page.records.some(record => record.provider !== providerId))
        throw new Error("Provider identity mismatch: " + providerId);
      records.push(...page.records);
      sources.push({ provider: providerId, count: page.records.length, warnings: page.warnings });
    });
    // Keep provenance and all records. Only identify possible duplicates by same normalized
    // physical street address + unit + city + state; never merge fields across sources automatically.
    const addresses = new Map<string,string[]>();
    for (const record of records) {
      const key = [record.address,record.city,record.state].join("|").toLowerCase().replace(/\s+/g," ").trim();
      addresses.set(key,[...(addresses.get(key) ?? []),record.provider+":"+record.sourceId]);
    }
    const possibleDuplicates = [...addresses.values()].filter(ids => ids.length > 1)
      .map(sources => ({ sources,reason:"Same normalized address; distinct units and observations must be verified." }));
    return { records, sources, failures, possibleDuplicates };
  }
}
