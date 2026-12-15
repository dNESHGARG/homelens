import type { Criterion, CriterionEvaluation, Listing, SearchCriteria } from "../../domain/src/index.ts";

export type MatchGroup = "exact" | "near" | "needs-verification" | "excluded";
export interface MatchResult {
  listing: Listing;
  group: MatchGroup;
  evaluations: CriterionEvaluation[];
}

export function evaluateCriterion(listing: Listing, criterion: Criterion): CriterionEvaluation {
  switch (criterion.key) {
    case "minBedrooms": {
      const actual = listing.property.bedrooms;
      return actual === undefined
        ? { criterion, state: "unknown", explanation: "Bedroom count unavailable" }
        : { criterion, state: actual >= criterion.minimum ? "met" : "unmet", explanation: `${actual} bedrooms vs minimum ${criterion.minimum}` };
    }
    case "maxPrice": {
      return { criterion, state: listing.priceUsd <= criterion.maximumUsd ? "met" : "unmet",
        explanation: `Price $${listing.priceUsd} vs maximum $${criterion.maximumUsd}` };
    }
    case "minSquareFeet": {
      const actual = listing.property.squareFeet;
      return actual === undefined
        ? { criterion, state: "unknown", explanation: "Square footage unavailable" }
        : { criterion, state: actual >= criterion.minimum ? "met" : "unmet", explanation: `${actual} square feet vs minimum ${criterion.minimum}` };
    }
  }
}

export function classifyListing(listing: Listing, criteria: SearchCriteria): MatchResult {
  if (listing.transaction !== criteria.transaction || listing.status !== "active" ||
      (criteria.transaction === "rent" && listing.pricePeriod !== "month") ||
      (criteria.transaction === "buy" && listing.pricePeriod !== "one-time") ||
      !Number.isFinite(listing.priceUsd) || listing.priceUsd < 0) {
    return { listing, group: "excluded", evaluations: [] };
  }
  const evaluations = criteria.required.map(c => evaluateCriterion(listing, c));
  const group: MatchGroup = evaluations.some(e => e.state === "unmet") ? "near" :
    evaluations.some(e => e.state === "unknown") ? "needs-verification" : "exact";
  return { listing, group, evaluations };
}
