import { propertyRadius, type PropertyRadius } from "./property-radius.ts";
import type { ResolvedAsk } from "./asking-price.ts";
import { criterionAssessmentKey } from "./qualitative-assessment.ts";
import type { ThresholdReport } from "./evidence-reconciliation.ts";
import { assessDecision } from "../../domain/src/evidence.ts";
import type { ClaimObservation, DecisionAssessment, DecisionCriterion } from "../../domain/src/evidence.ts";
import type { PropertyRecord, PropertyEvidence } from "../../data/src/property-records.ts";
import { evaluatePropertyQuality, validPropertyNumber } from "../../data/src/property-quality.ts";

/**
 * A property decision may consume a reconciled, source-reported listing opportunity. Independent availability verification remains unknown.
 * A provider's direct structured observation is attributable evidence, not independent verification
 * that the provider's underlying real-world data is correct.
 */
export type NumericField = "bedrooms" | "bathrooms" | "squareFeet" | "lotSize" | "garageSpaces" | "yearBuilt" | "askingPrice";
export type PropertyCriterion =
  | (DecisionCriterion & { field: NumericField; comparison: "at-least" | "at-most"; threshold: number; dwellingScope?: "whole-property" | "main-residence" })
  | (DecisionCriterion & { field: "viewDescription" | "availability" | "qualitative"; comparison: "requires-verification"; radius?:PropertyRadius });

export interface PropertyCriterionResult {
  criterion: PropertyCriterion;
  status: "verified" | "contradicted" | "conflicting" | "unknown";
  actual?: number;
  exactValueUnresolved?: boolean;
  caveat?: string;
  reportStatus?: "source-reported-support" | "source-reported-refutation" | "conflicting-reports" | "descriptive-report";
  featureReports?: NonNullable<PropertyRecord["reportedFeatures"]>;
  explanation: string;
  evidence: ClaimObservation[];
  nextAction?: string;
}

export interface PropertyDecision {
  property: { provider: string; sourceId: string; address: string };
  classification: "confirmed-property-fit" | "known-mismatch" | "needs-verification" | "excluded";
  availability: "unknown";
  assessment: DecisionAssessment;
  criteria: PropertyCriterionResult[];
  dataWarnings: string[];
}

function evidenceFor(
  field: NumericField,
  criterion: PropertyCriterion & { comparison: "at-least" | "at-most"; threshold: number },
  evidence: PropertyEvidence<number>
): ClaimObservation {
  const met = criterion.comparison === "at-least"
    ? evidence.value >= criterion.threshold : evidence.value <= criterion.threshold;
  return {
    criterionId: criterion.id,
    polarity: met ? "supports" : "refutes",
    strength: "direct",
    explanation: field + ": source reports " + evidence.value + " (" +
      criterion.comparison + " " + criterion.threshold + ")",
    source: {
      provider: evidence.source.provider,
      reference: evidence.source.recordId,
      observedAt: evidence.source.observedAt
    }
  };
}

function validCriterion(c: PropertyCriterion): void {
  if (!c.id.trim()) throw new Error("Criterion ID required");
  if (c.comparison === "requires-verification") {
    if (c.field !== "viewDescription" && c.field !== "availability" && c.field !== "qualitative")
      throw new Error("Unsupported verification field");
    if(c.radius && (c.field!=="qualitative"||c.radius.method!=="straight-line"||!c.radius.anchor.trim()||!Number.isFinite(c.radius.distance)||c.radius.distance<=0||!["mi","km"].includes(c.radius.unit)))
      throw new Error("Invalid property radius criterion");
    return;
  }
  if (!["bedrooms", "bathrooms", "squareFeet", "lotSize", "garageSpaces", "yearBuilt", "askingPrice"].includes(c.field))
    throw new Error("Unsupported property field");
  if (!Number.isFinite(c.threshold) || c.threshold < 0)
    throw new Error("Invalid criterion threshold");
}

export type ScopedNumericEvidence = Partial<Record<"bedrooms"|"bathrooms"|"squareFeet", {
  status:"reported"|"unknown"|"conflicting"; value?:number; lowerBound?:number; source?:PropertyEvidence<number>["source"]; caveat:string; mainResidenceFromHeadline?:boolean; reportedHeadline?:number; bathroomLayout?:{full:number;half:number}
}>>;

export type ListingOpportunityEvidence = {
  status:string;
  intent:"buy"|"rent"|"both";
  statusReports:readonly {interpreted:string|null;qualifier:string;source:{publisher:string;recordId:string;observedAt:string}}[];
};
function availabilityIntent(criterion:PropertyCriterion, fallback:ListingOpportunityEvidence["intent"]):ListingOpportunityEvidence["intent"] {
  const text=(criterion.userText+" "+criterion.target).toLowerCase();
  const buy=/\b(?:sale|purchase|buy)\b/.test(text),rent=/\b(?:rent|rental|lease)\b/.test(text);
  return buy&&rent?"both":buy?"buy":rent?"rent":fallback;
}

export function evaluatePropertyDecision(
  input: PropertyRecord,
  criteria: readonly PropertyCriterion[],
  fetchedAt?: string,
  reconciledConflicts: readonly string[] = [],
  thresholdReports: Readonly<Record<string,ThresholdReport[]>> = {},
  askingPrice?: ResolvedAsk,
  scoped: ScopedNumericEvidence = {},
  bathroomCaveat?: string,
  listingOpportunity?: ListingOpportunityEvidence
): PropertyDecision {
  for (const criterion of criteria) validCriterion(criterion);
  const sourceFetchTime = fetchedAt ?? input.quality?.fetchedAt;
  if (!sourceFetchTime) throw new Error("Property must have an explicit fetchedAt timestamp");
  const checked = evaluatePropertyQuality(input, sourceFetchTime);
  const record = checked.record;
  const upstream = input.quality;
  const invalidFields = [...new Set([...(upstream?.invalidFields ?? []), ...checked.quality.invalidFields])];
  const conflicts = [...new Set([...(upstream?.conflicts ?? []), ...checked.quality.conflicts])];
  const quarantined = upstream?.status === "quarantined" || checked.quality.status === "quarantined";
  const evidence: ClaimObservation[] = [];
  const details: PropertyCriterionResult[] = [];

  for (const criterion of criteria) {
    const field = criterion.field;
    if (quarantined) {
      details.push({ criterion, status: "unknown", explanation: "Property identity failed data validation",
        evidence: [], nextAction: "Verify property identity" });
      continue;
    }
    // Explicit combined counts describe the whole property, not the main home.
    // Main-residence criteria accept a headline only with explicit single-home scope and no contrary evidence.
    if(criterion.comparison!=="requires-verification" &&
      (field==="bedrooms"||field==="bathrooms"||field==="squareFeet") && scoped[field] &&
      (criterion.dwellingScope!=="main-residence"||scoped[field]?.mainResidenceFromHeadline)){
      const total=scoped[field]!;
      if(total.lowerBound!==undefined){
        if(reconciledConflicts.includes(field)||reconciledConflicts.includes("listingBathrooms")||invalidFields.includes(field)){
          details.push({criterion,status:"conflicting",explanation:"Conflicting bathroom observations",evidence:[]});
        }else if(total.source&&(criterion.comparison==="at-least"&&total.lowerBound>=criterion.threshold||
          criterion.comparison==="at-most"&&total.lowerBound>criterion.threshold)){
          const observation=evidenceFor(field,criterion,{value:total.lowerBound,source:total.source});
          observation.explanation=total.caveat;
          evidence.push(observation);
          details.push({criterion,status:observation.polarity==="supports"?"verified":"contradicted",
            exactValueUnresolved:true,evidence:[observation],explanation:total.caveat});
        }else details.push({criterion,status:"unknown",explanation:total.caveat,evidence:[],nextAction:"Confirm total bathroom count"});
        continue;
      }

      const combinedKey=field==="bedrooms"?"combinedBedrooms":field==="bathrooms"?"combinedBathrooms":"combinedArea";
      const listingKey=field==="bedrooms"?"listingBedrooms":field==="bathrooms"?"listingBathrooms":"listingArea";
      if(total.status!=="reported"||reconciledConflicts.includes(combinedKey)||reconciledConflicts.includes(listingKey)||total.value===undefined||!validPropertyNumber(field,total.value)||!total.source){
        details.push({criterion,status:total.status==="conflicting"||reconciledConflicts.includes(combinedKey)||reconciledConflicts.includes(listingKey)?"conflicting":"unknown",
          explanation:"Combined property "+field+" unresolved",evidence:[],nextAction:"Reconcile whole-property source counts"});
      }else{
        const observation=evidenceFor(field,criterion,{value:total.value,source:total.source});
        evidence.push(observation);
        details.push({criterion,status:observation.polarity==="supports"?"verified":"contradicted",actual:total.value,
          evidence:[observation],explanation:(criterion.dwellingScope==="main-residence"?"Single-home listing total: ":"Whole-property total: ")+observation.explanation,caveat:criterion.dwellingScope==="main-residence"?"Source reports a single home; headline count attributed to that residence. Confirm layout if additional dwellings are present.":total.caveat});
      }
      continue;
    }
    if(criterion.comparison!=="requires-verification" && reconciledConflicts.includes(field) && !invalidFields.includes(field)){
      const reports=thresholdReports[field]??[];
      const observations=reports.map(r=>evidenceFor(criterion.field,criterion,{value:r.value,source:{provider:r.source.publisher,recordId:r.source.recordId,observedAt:r.source.observedAt}}));
      if(observations.length&&observations.every(o=>o.polarity===observations[0].polarity)){
        evidence.push(...observations);
        details.push({criterion,status:observations[0].polarity==="supports"?"verified":"contradicted",exactValueUnresolved:true,
          explanation:"Reported values differ ("+[...new Set(reports.map(r=>r.value))].sort((a,b)=>a-b).join(", ")+"); all "+(observations[0].polarity==="supports"?"meet":"fall outside")+" the requirement. Exact value unresolved.",evidence:observations});
        continue;
      }
    }
    if(criterion.comparison!=="requires-verification"&&reconciledConflicts.includes(field)){
      details.push({criterion,status:"conflicting",explanation:"Conflicting or incompatible attributed observations in the resolved property group",
        evidence:[],nextAction:"Reconcile cross-source observations"});
      continue;
    }
    if (criterion.comparison === "requires-verification" && propertyRadius(criterion)) {
      const reports=(record.reportedFeatures??[]).filter(r=>r.key===criterionAssessmentKey(criterion)&&r.derivation==="property-radius");
      const observations:ClaimObservation[]=reports.map(r=>({criterionId:criterion.id,polarity:r.value===true?"supports":"refutes",strength:"direct",
        explanation:r.sourceText!,source:{provider:r.source.provider,reference:r.source.recordId,observedAt:r.source.observedAt}}));
      const conflict=reports.some(r=>r.qualifier==="conflicting")||observations.some(o=>o.polarity==="supports")&&observations.some(o=>o.polarity==="refutes");
      if(!conflict)evidence.push(...observations);
      const status=conflict?"conflicting":!observations.length?"unknown":observations[0]!.polarity==="supports"?"verified":"contradicted";
      details.push({criterion,status,featureReports:reports,evidence:observations,
        explanation:conflict?"Saved property coordinates or threshold outcomes conflict":reports[0]?.sourceText??"No attributable property coordinates and unambiguous place reference establish the radius",
        caveat:"Approximate straight-line distance to an offline city reference point; not driving distance, commute time or independent address verification.",
        ...(status==="unknown"||status==="conflicting"?{nextAction:"Confirm the property coordinates and the intended reference point"}:{})});
      continue;
    }
    if (criterion.comparison === "requires-verification") {
      if(field==="availability"&&listingOpportunity){
        const status=listingOpportunity.status;
        const intent=availabilityIntent(criterion,listingOpportunity.intent);
        const matches=status==="both-reported"||status==="sale-reported"&&intent!=="rent"||status==="rental-reported"&&intent!=="buy";
        const mismatch=["pending","sold","off-market"].includes(status)||status==="sale-reported"&&intent==="rent"||status==="rental-reported"&&intent==="buy";
        const observations:ClaimObservation[]=listingOpportunity.statusReports
          .filter(r=>r.qualifier==="reported"&&r.interpreted===status&&(matches||mismatch))
          .map(r=>({criterionId:criterion.id,polarity:matches?"supports":"refutes",strength:"direct",
            explanation:"Reconciled source-reported listing status: "+status,
            source:{provider:r.source.publisher,reference:r.source.recordId,observedAt:r.source.observedAt}}));
        if(observations.length){
          evidence.push(...observations);
          details.push({criterion,status:matches?"verified":"contradicted",
            reportStatus:matches?"source-reported-support":"source-reported-refutation",
            evidence:observations,explanation:matches?"Current listing source reports the requested transaction; availability is not independently verified.":"Current listing source reports a different transaction or non-active status."});
        }else details.push({criterion,status:status==="conflicting"?"conflicting":"unknown",
          ...(status==="conflicting"?{reportStatus:"conflicting-reports" as const}:{}),
          evidence:[],explanation:status==="conflicting"?"Conflicting attributed listing-status reports":"Current listing status or transaction is not established",nextAction:"Check an authorized, current listing source"});
        continue;
      }
      if(field==="qualitative"||field==="viewDescription"){
        const binding=criterionAssessmentKey(criterion);
        const reports=(record.reportedFeatures??[]).filter(r=>r.key===binding&&r.sameRecordStructured&&r.sourceText);
        const current=reports.filter(r=>r.qualifier==="reported"||r.qualifier==="conflicting");
        // An explicit unresolved part of the same criterion in the same source snapshot
        // prevents partial positive evidence from verifying the whole requirement.
        const unresolved=reports.filter(r=>r.value==="unknown"&&r.qualifier!=="historical");
        const completePositive=(r:typeof reports[number])=>r.value===true&&!unresolved.some(u=>
          u.source.provider===r.source.provider&&u.source.recordId===r.source.recordId&&
          u.source.url===r.source.url&&u.source.observedAt===r.source.observedAt);
        const positive=current.some(completePositive),negative=current.some(r=>r.value===false);
        const groupConflict=reconciledConflicts.includes("feature:"+binding);
        if(reports.length||groupConflict){
          const conflict=groupConflict||current.some(r=>r.qualifier==="conflicting")||current.some(r=>r.value===true)&&negative;
          const observations:ClaimObservation[]=current.filter(r=>r.qualifier==="reported"&&(r.value===false||completePositive(r))).map(r=>({
            criterionId:criterion.id,polarity:r.value===true?"supports":"refutes",strength:"direct",
            explanation:(r.derivation==="geographic-reference"?"Geographic reference: ":"Listing-reported evidence: ")+r.sourceText,
            source:{provider:r.source.provider,reference:r.source.recordId,observedAt:r.source.observedAt}
          }));
          if(!conflict)evidence.push(...observations);
          details.push({criterion,status:conflict?"conflicting":positive?"verified":negative?"contradicted":"unknown",
            reportStatus:conflict?"conflicting-reports":positive?"source-reported-support":negative?"source-reported-refutation":"descriptive-report",
            featureReports:reports,evidence:observations,explanation:conflict?"Conflicting attributed criterion assessments":positive?
              (current.some(r=>r.derivation==="geographic-reference")?"Regional membership derived from reported locality; property address not independently verified":"Listing reports this requirement; confirm during an on-site visit"):negative?"Listing evidence contradicts this requirement":"Source evidence does not establish the entire requirement",
            ...(conflict||!positive&&!negative?{nextAction:conflict?"Reconcile attributed evidence":"Collect evidence for the complete requirement"}:{})});
          continue;
        }
      }
      details.push({ criterion, status: "unknown",
        explanation: field === "availability"
          ? "A property record does not establish active sale or rental availability"
          : "No source assessment establishes the complete requirement",
        evidence: [], nextAction: field === "availability"
          ? "Check an authorized, current listing source" : "Collect explicitly attributed evidence for " + criterion.userText });
      continue;
    }
    // The comparison discriminator narrows the union to quantitative criteria.
    // Retain the narrowed object rather than accessing the pre-narrowing field alias.
    const numericCriterion = criterion as Extract<PropertyCriterion, { comparison: "at-least" | "at-most" }>;
    const numericField = numericCriterion.field;
    const relatedConflicts = conflicts.filter(message => message.toLowerCase().includes(numericField.toLowerCase()));
    if (relatedConflicts.length) {
      details.push({ criterion, status: "conflicting", explanation: relatedConflicts.join("; "),
        evidence: [], nextAction: "Reconcile conflicting source observations" });
      continue;
    }
    if (invalidFields.includes(numericField)) {
      details.push({ criterion, status: "unknown", explanation: numericField + " failed validation",
        evidence: [], nextAction: "Verify " + numericField + " from another source" });
      continue;
    }
    if(numericField==="askingPrice"){
      if(askingPrice?.status!=="resolved"||askingPrice.currency!=="USD"||askingPrice.amount===null||!askingPrice.source){
        details.push({criterion,status:askingPrice?.status==="conflicting"?"conflicting":"unknown",
          explanation:askingPrice?.reason??"No comparable source-reported USD purchase price",
          evidence:[],nextAction:"Confirm current asking price and currency"});
        continue;
      }
      const observation=evidenceFor(numericField,numericCriterion,{value:askingPrice.amount,source:{provider:askingPrice.source.publisher,recordId:askingPrice.source.recordId,observedAt:askingPrice.source.observedAt}});
      evidence.push(observation);
      details.push({criterion,status:observation.polarity==="supports"?"verified":"contradicted",actual:askingPrice.amount,
        evidence:[observation],explanation:"Reported asking price $"+askingPrice.amount.toLocaleString("en-US")+" "+(observation.polarity==="supports"?"meets":"falls outside")+" the purchase-price requirement"+(askingPrice.currencyAssumed?" (USD assumed for US listing)":"")});
      continue;
    }
    const fieldEvidence = record[numericField];
    if (!fieldEvidence) {
      details.push({ criterion, status: "unknown", explanation: numericField + " is not reported",
        evidence: [], nextAction: "Verify " + numericField + " from a suitable source" });
      continue;
    }
    // Without a source reference and observation time, the value is not admissible evidence.
    if (!fieldEvidence.source.provider.trim() || !fieldEvidence.source.recordId.trim() ||
        !Number.isFinite(Date.parse(fieldEvidence.source.observedAt))) {
      details.push({ criterion, status: "unknown", explanation: numericField + " has invalid provenance",
        evidence: [], nextAction: "Find attributable evidence for " + numericField });
      continue;
    }
    const observation = evidenceFor(numericField, numericCriterion, fieldEvidence);
    evidence.push(observation);
    details.push({ criterion, status: observation.polarity === "supports" ? "verified" : "contradicted",
      actual: fieldEvidence.value, explanation: observation.explanation, evidence: [observation],
      ...(numericField==="bathrooms"&&bathroomCaveat?{caveat:bathroomCaveat}:{}) });
  }

  const assessed = assessDecision(criteria, evidence);
  const disputedMusts = details.filter(result => result.criterion.importance === "must" &&
    result.status === "conflicting").map(result => result.criterion.id);
  const unknownMusts = [...new Set([...assessed.unknownMusts,
    ...details.filter(result => result.criterion.importance === "must" &&
      result.status === "unknown").map(result => result.criterion.id)])];
  const knownMismatch = assessed.knownMismatch;
  const assessment: DecisionAssessment = {
    ...assessed,
    confirmed: !quarantined && assessed.confirmed && disputedMusts.length === 0,
    disputedMusts,
    unknownMusts
  };
  const classification: PropertyDecision["classification"] = quarantined ? "excluded" :
    knownMismatch ? "known-mismatch" :
    disputedMusts.length || unknownMusts.length ? "needs-verification" : "confirmed-property-fit";
  return {
    property: { provider: record.provider, sourceId: record.sourceId, address: record.address },
    classification, availability: "unknown", assessment, criteria: details,
    dataWarnings: [...invalidFields.map(field => field + " failed validation"),
      ...conflicts, ...reconciledConflicts.map(field=>field+" has conflicting cross-source observations"), ...(upstream?.missingFields ?? [] ).map(field => field + " not reported")]
  };
}
