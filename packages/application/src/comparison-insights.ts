import type { ResolvedAsk } from "./asking-price.ts";
import type { PropertyCriterionResult } from "./property-decision.ts";

/** Arithmetic only, from the exact price used by the canonical evaluator.
 * Not a financing estimate, and never applied to non-current sale reports. */
export function purchaseBudgetDifference(ask:ResolvedAsk,marketStatus:string,result:PropertyCriterionResult) {
  const c=result.criterion;
  if(c.field!=="askingPrice"||c.comparison!=="at-most"||c.importance==="open"||
    marketStatus!=="sale-reported"||ask.status!=="resolved"||ask.currency!=="USD"||ask.amount===null||!ask.source||
    result.exactValueUnresolved||result.actual!==ask.amount||
    (result.status!=="verified"&&result.status!=="contradicted"))return null;
  const delta=Math.round((c.threshold-ask.amount)*100)/100;
  return {criterionId:c.id,maximum:c.threshold,askingPrice:ask.amount,
    difference:Math.abs(delta),direction:delta>0?"below" as const:delta<0?"above" as const:"at" as const,
    currency:"USD" as const,currencyAssumed:!!ask.currencyAssumed,source:ask.source};
}

type Observation={label:string;value:unknown;units:string|null;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string}};
const clean=(s:unknown)=>String(s).replace(/[\r\n\t]+/g," ").trim();
function display(o:Observation,schoolContext:boolean) {
  const label=schoolContext&&/^distance$/i.test(o.label.trim())?clean(o.label)+" (target unspecified)":schoolContext&&/^(?:grades|rating)$/i.test(o.label.trim())?clean(o.label)+" (school linkage unconfirmed)":clean(o.label);
  return label+": "+clean(o.value)+(o.units?" "+clean(o.units):"")+
    (o.qualifier!=="reported"?" ("+o.qualifier+")":"");
}
/** Keep related descriptions together by exact source snapshot. A rating in
 * the same record is not necessarily for the named school; do not combine
 * separate observations into a new school identity or verified assertion. */
export function groupComparisonEvidence(observations:readonly Observation[],indices:readonly number[],schoolContext=false) {
  const groups=new Map<string,{source:Observation["source"];observationIndices:number[];descriptions:string[]}>();
  for(const i of indices){
    const o=observations[i]!;
    const key=JSON.stringify([o.source.publisher,o.source.recordId,o.source.url,o.source.observedAt]);
    const g=groups.get(key)??{source:o.source,observationIndices:[],descriptions:[]};
    g.observationIndices.push(i);
    const description=display(o,schoolContext);
    if(!g.descriptions.includes(description))g.descriptions.push(description);
    groups.set(key,g);
  }
  return [...groups.values()];
}
export function evidenceGroupPreview(groups:ReturnType<typeof groupComparisonEvidence>) {
  return groups.map((g,i)=> (groups.length>1?clean(g.source.publisher)+" (snapshot "+(i+1)+"): ":"")+g.descriptions.join("; ")).join(" / ");
}
