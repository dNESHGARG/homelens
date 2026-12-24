import type { PropertyRecord } from "./property-records.ts";

/** Quality is not market accuracy. A successful fetch never verifies availability. */
export type QualityStatus = "usable" | "partial" | "quarantined";
export type AvailabilityConfidence = "verified" | "provider-reported" | "unknown" | "contradictory";
export interface PropertyQuality {
  status: QualityStatus;
  availabilityConfidence: AvailabilityConfidence;
  /** Time this service fetched the provider response, NOT source update or verification. */
  fetchedAt: string;
  /** Only present when the source explicitly provides an update timestamp. */
  providerUpdatedAt?: string;
  /** Never synthesize from fetchedAt; unavailable on property-record-only providers. */
  lastVerifiedActiveAt?: string;
  missingFields: string[];
  invalidFields: string[];
  conflicts: string[];
}

/** Reject non-meaningful numeric observations rather than turning them into matches. */
export function validPropertyNumber(field: string, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (field === "yearBuilt") return Number.isInteger(value) && value >= 1600 && value <= 2200;
  if (field === "bedrooms" || field === "garageSpaces") return Number.isInteger(value) && value >= 0 && value <= 100;
  if (field === "bathrooms") return value >= 0 && value <= 100;
  if (field === "squareFeet" || field === "lotSize") return value > 0 && value <= 1_000_000_000;
  return value >= 0;
}

/** For textual fields only. UI must still render as text, not inject HTML. */
export function normalizeDisplayText(value: string): string {
  return value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
}

/** Conservative, field-specific assessment. Does not invent a factual accuracy score. */
export function evaluatePropertyQuality(record: PropertyRecord, fetchedAt: string): { record: PropertyRecord; quality: PropertyQuality } {
  if (!Number.isFinite(Date.parse(fetchedAt))) throw new Error("Valid fetch timestamp required");
  const sanitized: PropertyRecord = { ...record };
  const invalidFields: string[] = [];
  const missingFields: string[] = [];
  const conflicts: string[] = [];
  for (const key of ["address", "city", "state"] as const) {
    const value = normalizeDisplayText(record[key] ?? "");
    sanitized[key] = value;
    if (!value) invalidFields.push(key);
  }
  if (!record.provider.trim() || !record.sourceId.trim()) invalidFields.push("sourceIdentity");
  if (!/^[A-Z]{2}$/.test(sanitized.state)) invalidFields.push("state");
  if (record.zipCode) {
    if (!/^\d{5}(?:-\d{4})?$/.test(record.zipCode)) invalidFields.push("zipCode");
    else sanitized.zipCode = record.zipCode;
  }
  if (record.coordinates) {
    const { latitude, longitude } = record.coordinates;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      invalidFields.push("coordinates");
      delete sanitized.coordinates;
    }
  }
  for (const field of ["bedrooms", "bathrooms", "squareFeet", "lotSize", "yearBuilt", "garageSpaces"] as const) {
    const evidence = record[field];
    if (evidence && !validPropertyNumber(field, evidence.value)) {
      invalidFields.push(field);
      delete sanitized[field];
    } else if (!evidence) missingFields.push(field);
  }
  if (record.viewDescription) {
    const value = normalizeDisplayText(record.viewDescription.value);
    if (value) sanitized.viewDescription = { ...record.viewDescription, value };
    else { invalidFields.push("viewDescription"); delete sanitized.viewDescription; }
  } else missingFields.push("viewDescription");
  if (record.lastSale) {
    const value = record.lastSale.value;
    if (!Number.isFinite(Date.parse(value.date)) ||
      (value.priceUsd !== undefined && (!Number.isFinite(value.priceUsd) || value.priceUsd <= 0))) {
      invalidFields.push("lastSale");
      delete sanitized.lastSale;
    }
  } else missingFields.push("lastSale");
  if (record.availability !== "unknown") {
    // Property records are not a listing feed; fail closed on invalid implied availability.
    conflicts.push("Property record does not independently establish active availability");
    sanitized.availability = "unknown";
  }
  const critical = ["address", "city", "state", "sourceIdentity"];
  const quarantined = invalidFields.some(field => critical.includes(field));
  const status: QualityStatus = quarantined ? "quarantined" : invalidFields.length || missingFields.length ? "partial" : "usable";
  return {
    record: sanitized,
    quality: { status, availabilityConfidence: "unknown", fetchedAt,
      missingFields, invalidFields, conflicts }
  };
}
