import { primaryGroup, type Candidate, type PrimaryGroup } from "./decision-view.ts";

type Criterion = Candidate["decision"]["criteria"][number]["criterion"];
const activeGroups = new Set<PrimaryGroup>(["recommended","unverified","known-mismatch","excluded"]);
const groups: PrimaryGroup[] = ["recommended","unverified","known-mismatch","excluded","sold","off-market","pending","unknown-status","other-transaction","proposed-or-land-only"];

/** Counts evaluated property entries, never unique homes or unseen inventory.
 * The canonical opportunity and criterion decisions are the only inputs. */
export function inventoryCoverage(candidates: readonly Candidate[], criteria: readonly Criterion[]) {
  const counts = Object.fromEntries(groups.map(group=>[group,0])) as Record<PrimaryGroup,number>;
  const numeric = criteria.filter(c=>c.importance==="must" && (c.comparison==="at-least" || c.comparison==="at-most"));
  const screen = numeric.length ? {requiredCriteria:numeric.length, supported:0, notMet:0, unresolved:0, promising:0} : null;
  let activeEntries=0;
  for(const candidate of candidates) {
    const group=primaryGroup(candidate);
    counts[group]++;
    if(!activeGroups.has(group)) continue;
    activeEntries++;
    if(!screen) continue;
    const states=numeric.map(c=>candidate.decision.criteria.find(d=>d.criterion.id===c.id)?.status);
    if(states.some(s=>s==="contradicted")) screen.notMet++;
    else if(states.every(s=>s==="verified")) {
      screen.supported++;
      if(group==="recommended"||group==="unverified") screen.promising++;
    } else screen.unresolved++;
  }
  const nonActiveEntries=candidates.length-activeEntries;
  const summary = candidates.length+" evaluated property entries: "+activeEntries+" reported active in the requested transaction; "+
    nonActiveEntries+" other or unavailable (including pending, sold, off-market, unclear, other transaction or proposed/land-only). "+
    counts.recommended+" eligible entries meeting must-haves; "+counts.unverified+" active entries requiring verification."+
    (screen?" Among active entries, "+screen.supported+" support all "+screen.requiredCriteria+" mandatory numeric filters, "+
      screen.notMet+" fail at least one, and "+screen.unresolved+" are unresolved. "+screen.promising+
      " support all numeric filters without a known mandatory mismatch or exclusion.":" No mandatory numeric screen requested.")+
    " These are saved entry counts, not unique homes, verified availability or market coverage.";
  return {entryCount:candidates.length,activeEntries,nonActiveEntries,groups:counts,numericScreen:screen,summary,
    marketCoverage:"unknown" as const};
}
