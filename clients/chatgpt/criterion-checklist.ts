/** Presentation-only projection of the authoritative criterion evaluations. */
type ChecklistStatus = "verified" | "unknown" | "conflicting" | "contradicted";
export function checklistStatus(status: ChecklistStatus): {
  kind: "supported" | "unknown" | "conflicting" | "contradicted";
  label: string;
  icon: string;
} {
  switch (status) {
    case "verified": return {kind:"supported", label:"Source-supported", icon:"✓"};
    case "unknown": return {kind:"unknown", label:"To verify", icon:"?"};
    case "conflicting": return {kind:"conflicting", label:"Conflicting", icon:"!"};
    case "contradicted": return {kind:"contradicted", label:"Not met", icon:"×"};
  }
}

/** Preserve criterion order across homes for easy comparison; open items are not checks. */
export function checklistGroups<T extends {criterion:{importance:"must"|"prefer"|"open"}}>(items: readonly T[]) {
  return [
    {label:"Must-haves", items:items.filter(item => item.criterion.importance === "must")},
    {label:"Preferences", items:items.filter(item => item.criterion.importance === "prefer")}
  ].filter(group => group.items.length > 0);
}
