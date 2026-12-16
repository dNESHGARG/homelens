import { validatePropertySearch } from "./property-records.ts";
import { evaluatePropertyQuality } from "./property-quality.ts";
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
      let quarantined = 0;
      for (const entry of page.records) {
        const checked = evaluatePropertyQuality(entry, entry.quality?.fetchedAt ?? page.observedAt);
        if (checked.quality.status === "quarantined") { quarantined++; continue; }
        // Retain upstream quality warnings; never promote unknown status to verified.
        const quality = entry.quality ? {
          ...checked.quality,
          invalidFields: [...new Set([...entry.quality.invalidFields, ...checked.quality.invalidFields])],
          conflicts: [...new Set([...entry.quality.conflicts, ...checked.quality.conflicts])]
        } : checked.quality;
        quality.status = quality.invalidFields.length || quality.missingFields.length ? "partial" : "usable";
        records.push({ ...checked.record, quality });
      }
      sources.push({ provider: providerId, count: page.records.length - quarantined,
        warnings: [...page.warnings, ...(quarantined ? [quarantined + " invalid records quarantined."] : [])] });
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
    // Only treat conflicting attributes as comparable when parcel IDs AND address match.
    // Address alone is ambiguous, especially for multi-unit buildings.
    const byParcel = new Map<string, PropertyRecord[]>();
    for (const record of records) {
      const parcel = record.parcelId?.value.trim();
      if (!parcel) continue;
      const key = [record.state, record.city, record.address, parcel].join("|").toLowerCase();
      byParcel.set(key, [...(byParcel.get(key) ?? []), record]);
    }
    for (const group of byParcel.values()) {
      if (group.length < 2) continue;
      for (const field of ["bedrooms", "bathrooms", "squareFeet", "garageSpaces"] as const) {
        const values = group.flatMap(record => record[field] ? [record[field].value] : []);
        if (new Set(values).size < 2) continue;
        const note = "Conflicting " + field + " observations for same parcel; manual verification required.";
        for (const record of group) {
          if (record.quality && !record.quality.conflicts.includes(note))
            record.quality.conflicts.push(note);
        }
      }
    }
    return { records, sources, failures, possibleDuplicates };
  }
}
