/** Provider- and host-independent canonical types. */
export type TransactionType = "buy" | "rent";
export type ListingStatus = "active" | "pending" | "sold" | "rented" | "inactive" | "unknown";
export type EvidenceState = "met" | "unmet" | "unknown";

export interface Property {
  id: string;
  address: string;
  city: string;
  state: string;
  latitude?: number;
  longitude?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFeet?: number;
}

export interface Listing {
  id: string;
  property: Property;
  transaction: TransactionType;
  status: ListingStatus;
  priceUsd: number;
  pricePeriod: "one-time" | "month";
  source: { provider: string; externalId: string; observedAt: string };
}

export type Criterion =
  | { key: "minBedrooms"; minimum: number }
  | { key: "maxPrice"; maximumUsd: number }
  | { key: "minSquareFeet"; minimum: number };

export interface SearchCriteria {
  transaction: TransactionType;
  required: Criterion[];
}

export interface CriterionEvaluation {
  criterion: Criterion;
  state: EvidenceState;
  explanation: string;
}
