import { z } from "zod";
import { validatePropertySearch } from "../../data/src/property-records.ts";
import { evaluatePropertyQuality } from "../../data/src/property-quality.ts";
import type { PropertyPage, PropertyRecord, PropertyRecordProvider, PropertySearch, PropertyEvidence } from "../../data/src/property-records.ts";

/**
 * Consumes a REQUEST token before any billable call.
 * The default runtime has no grant. A production grant MUST be atomically
 * enforced in shared storage across all instances (not an in-memory counter).
 */
export interface RequestBudget {
  reserve(provider: string): Promise<boolean>;
}

export class DenyAllBudget implements RequestBudget {
  async reserve(): Promise<boolean> { return false; }
}

const nullableNumber = z.number().finite().nullable().optional();
const rawRecord = z.object({
  id: z.string().min(1),
  formattedAddress: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  zipCode: z.string().nullable().optional(),
  latitude: nullableNumber,
  longitude: nullableNumber,
  bedrooms: nullableNumber,
  bathrooms: nullableNumber,
  squareFootage: nullableNumber,
  lotSize: nullableNumber,
  yearBuilt: nullableNumber,
  assessorID: z.string().nullable().optional(),
  lastSaleDate: z.string().nullable().optional(),
  lastSalePrice: nullableNumber,
  features: z.object({
    garageSpaces: nullableNumber,
    viewType: z.string().nullable().optional()
  }).nullable().optional()
}).passthrough();

type Raw = z.infer<typeof rawRecord>;

const observation = <T>(value: T | null | undefined, provider: string, recordId: string, observedAt: string): PropertyEvidence<T> | undefined =>
  value === null || value === undefined ? undefined : { value, source: { provider, recordId, observedAt } };

export function normalizeRentCastProperty(raw: Raw, observedAt: string): PropertyRecord {
  const provider = "rentcast", recordId = raw.id;
  const coordinates = raw.latitude != null && raw.longitude != null &&
    Math.abs(raw.latitude) <= 90 && Math.abs(raw.longitude) <= 180 ?
    { latitude: raw.latitude, longitude: raw.longitude } : undefined;
  const lastSale = raw.lastSaleDate && /^\d{4}-\d{2}-\d{2}/.test(raw.lastSaleDate) ?
    observation({ date: raw.lastSaleDate, ...(raw.lastSalePrice != null ? { priceUsd: raw.lastSalePrice } : {}) }, provider, recordId, observedAt) : undefined;
  return {
    provider, sourceId: recordId, address: raw.formattedAddress, city: raw.city, state: raw.state,
    ...(raw.zipCode ? { zipCode: raw.zipCode } : {}),
    ...(coordinates ? { coordinates } : {}),
    ...(observation(raw.assessorID,provider,recordId,observedAt) ? {parcelId: observation(raw.assessorID,provider,recordId,observedAt)} : {}),
    ...(observation(raw.bedrooms,provider,recordId,observedAt) ? {bedrooms: observation(raw.bedrooms,provider,recordId,observedAt)} : {}),
    ...(observation(raw.bathrooms,provider,recordId,observedAt) ? {bathrooms: observation(raw.bathrooms,provider,recordId,observedAt)} : {}),
    ...(observation(raw.squareFootage,provider,recordId,observedAt) ? {squareFeet: observation(raw.squareFootage,provider,recordId,observedAt)} : {}),
    ...(observation(raw.lotSize,provider,recordId,observedAt) ? {lotSize: observation(raw.lotSize,provider,recordId,observedAt)} : {}),
    ...(observation(raw.yearBuilt,provider,recordId,observedAt) ? {yearBuilt: observation(raw.yearBuilt,provider,recordId,observedAt)} : {}),
    ...(observation(raw.features?.garageSpaces,provider,recordId,observedAt) ? {garageSpaces: observation(raw.features?.garageSpaces,provider,recordId,observedAt)} : {}),
    ...(observation(raw.features?.viewType,provider,recordId,observedAt) ? {viewDescription: observation(raw.features?.viewType,provider,recordId,observedAt)} : {}),
    ...(lastSale ? { lastSale } : {}),
    availability: "unknown"
  };
}

export interface RentCastConfig {
  apiKey: string;
  budget: RequestBudget;
  fetcher?: typeof fetch;
  clock?: () => Date;
}

/** Opt-in only: no network calls until caller supplies a key and explicit budget. */
export class RentCastPropertyProvider implements PropertyRecordProvider {
  readonly id = "rentcast";
  readonly capabilities = { areaSearch: true, offMarketRecords: true, parcelBoundaries: false };
  private readonly fetcher: typeof fetch;
  private readonly clock: () => Date;
  private readonly config: RentCastConfig;
  constructor(config: RentCastConfig) {
    this.config = config;
    if (!config.apiKey.trim()) throw new Error("RentCast API key must be injected server-side");
    this.fetcher = config.fetcher ?? fetch;
    this.clock = config.clock ?? (() => new Date());
  }
  async search(query: Readonly<PropertySearch>): Promise<PropertyPage> {
    validatePropertySearch(query);
    // Bound to one page and one API call, no hidden retries or cost multiplication.
    const url = new URL("https://api.rentcast.io/v1/properties");
    if (query.city && query.state) { url.searchParams.set("city", query.city); url.searchParams.set("state", query.state); }
    if (query.zipCode) url.searchParams.set("zipCode", query.zipCode);
    if (query.location) {
      url.searchParams.set("latitude", String(query.location.latitude));
      url.searchParams.set("longitude", String(query.location.longitude));
      url.searchParams.set("radius", String(query.location.radiusMiles));
    }
    if (query.minBedrooms !== undefined || query.maxBedrooms !== undefined)
      url.searchParams.set("bedrooms", String(query.minBedrooms ?? 0) + ":" + String(query.maxBedrooms ?? ""));
    if (query.minBathrooms !== undefined) url.searchParams.set("bathrooms", String(query.minBathrooms) + ":");
    if (query.minSquareFeet !== undefined) url.searchParams.set("squareFootage", String(query.minSquareFeet) + ":");
    url.searchParams.set("limit", String(query.limit));
    url.searchParams.set("offset", "0");
    if (!(await this.config.budget.reserve(this.id))) throw new Error("RentCast API request denied: no remaining authorized budget");
    const response = await this.fetcher(url, {
      method: "GET",
      headers: { "X-Api-Key": this.config.apiKey, "Accept": "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("RentCast request failed (HTTP " + response.status + ")");
    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length > 500) throw new Error("Invalid provider response envelope");
    const fetchedAt = this.clock().toISOString();
    let rejected = 0;
    let quarantined = 0;
    const records: PropertyRecord[] = [];
    for (const candidate of payload) {
      const parsed = rawRecord.safeParse(candidate);
      if (!parsed.success) { rejected++; continue; }
      const mapped = normalizeRentCastProperty(parsed.data, fetchedAt);
      const { record, quality } = evaluatePropertyQuality(mapped, fetchedAt);
      if (quality.status === "quarantined") { quarantined++; continue; }
      records.push({ ...record, quality });
    }
    const warnings: string[] = [];
    if (payload.length === query.limit) warnings.push("Results may be incomplete: only the first page was requested.");
    if (rejected) warnings.push(rejected + " malformed provider records rejected.");
    if (quarantined) warnings.push(quarantined + " records quarantined due to invalid critical identity.");
    if (records.length) warnings.push("Property records do not independently verify current sale or rental availability.");
    return {
      provider: this.id,
      observedAt: fetchedAt,
      records,
      warnings,
      ...(payload.length === query.limit ? { nextOffset: payload.length } : {})
    };
  }
}
