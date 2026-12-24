/**
 * Provider-independent residential property records, including off-market and historical homes.
 * A property record is NEVER proof that a property is currently for sale or rent.
 */
export interface PropertySearch {
  city?: string;
  state?: string;
  zipCode?: string;
  location?: { latitude: number; longitude: number; radiusMiles: number };
  minBedrooms?: number;
  minBathrooms?: number;
  minSquareFeet?: number;
  maxBedrooms?: number;
  limit: number;
}

export type PropertyEvidence<T> = {
  value: T;
  source: { provider: string; recordId: string; observedAt: string };
};

export interface PropertyRecord {
  /** Derived validation state; never use to infer active listing status. */
  quality?: import("./property-quality.ts").PropertyQuality;
  sourceId: string;
  provider: string;
  address: string;
  city: string;
  state: string;
  zipCode?: string;
  coordinates?: { latitude: number; longitude: number };
  parcelId?: PropertyEvidence<string>;
  bedrooms?: PropertyEvidence<number>;
  bathrooms?: PropertyEvidence<number>;
  squareFeet?: PropertyEvidence<number>;
  lotSize?: PropertyEvidence<number>;
  yearBuilt?: PropertyEvidence<number>;
  garageSpaces?: PropertyEvidence<number>;
  viewDescription?: PropertyEvidence<string>;
  /** Explicit source claims: not independently verified feature facts. */
  reportedFeatures?: { key: string; label: string; value: string | number | boolean;
    qualifier: string; source: { provider: string; recordId: string; observedAt: string; url: string };
    sourceText?: string; rawEvidenceId?:string; sameRecordStructured?:boolean; derivedFromObservationId?:string; derivation?:"geographic-reference"|"property-radius" }[];
  lastSale?: PropertyEvidence<{ date: string; priceUsd?: number }>;
  /** No value means unknown, not off-market or active. */
  availability: "unknown";
}

export interface PropertyPage {
  provider: string;
  records: PropertyRecord[];
  observedAt: string;
  warnings: string[];
  nextOffset?: number;
}

export interface PropertyRecordProvider {
  readonly id: string;
  readonly capabilities: Readonly<{ areaSearch: boolean; offMarketRecords: boolean; parcelBoundaries: boolean }>;
  search(query: Readonly<PropertySearch>): Promise<PropertyPage>;
}
export function validatePropertySearch(query: PropertySearch): void {
  const areas = Number(!!(query.city && query.state)) + Number(!!query.zipCode) + Number(!!query.location);
  if (areas !== 1) throw new Error("Specify exactly one city/state, ZIP, or coordinate/radius search");
  if (query.state && !/^[A-Z]{2}$/.test(query.state)) throw new Error("State must be uppercase two-letter abbreviation");
  if (query.zipCode && !/^\d{5}$/.test(query.zipCode)) throw new Error("Invalid five-digit ZIP");
  if (query.city !== undefined && (!query.city.trim() || query.city.length > 100)) throw new Error("Invalid city");
  if (!Number.isInteger(query.limit) || query.limit < 1 || query.limit > 50) throw new Error("Limit must be 1 to 50");
  for (const n of [query.minBedrooms, query.minBathrooms, query.minSquareFeet, query.maxBedrooms]) {
    if (n !== undefined && (!Number.isFinite(n) || n < 0)) throw new Error("Invalid non-negative property filter");
  }
  if (query.minBedrooms !== undefined && query.maxBedrooms !== undefined && query.minBedrooms > query.maxBedrooms) throw new Error("Bedroom range inverted");
  if (query.location) {
    const {latitude,longitude,radiusMiles} = query.location;
    if (!Number.isFinite(latitude) || Math.abs(latitude)>90 ||
        !Number.isFinite(longitude) || Math.abs(longitude)>180 ||
        !Number.isFinite(radiusMiles) || radiusMiles <= 0 || radiusMiles > 100) throw new Error("Invalid geo area");
  }
}
