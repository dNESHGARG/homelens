import { criterionAssessmentKey } from "./qualitative-assessment.ts";
import type { ThresholdReport } from "./evidence-reconciliation.ts";
import { featureKey, isOrdinaryFeature, simpleFeatureCriterion, explicitPatio, reportedPatio, simpleViewCriterion } from "./claim-semantics.ts";
import { assessDecision } from "../../domain/src/evidence.ts";
import type { ClaimObservation, DecisionAssessment, DecisionCriterion } from "../../domain/src/evidence.ts";
import type { PropertyRecord, PropertyEvidence } from "../../data/src/property-records.ts";
import { evaluatePropertyQuality } from "../../data/src/property-quality.ts";

/**
 * A property decision is NOT a listing-availability decision.
 * A provider's direct structured observation is attributable evidence, not independent verification
 * that the provider's underlying real-world data is correct.
 */
export type NumericField = "bedrooms" | "bathrooms" | "squareFeet" | "lotSize" | "garageSpaces" | "yearBuilt";
export type PropertyCriterion =
  | (DecisionCriterion & { field: NumericField; comparison: "at-least" | "at-most"; threshold: number })
  | (DecisionCriterion & { field: "viewDescription" | "availability" | "qualitative"; comparison: "requires-verification" });

/** The host's enum is a routing hint, not the request's meaning. Repair only
 * unambiguous ordinary presence criteria; never infer compound features. */
export function normalizePropertyCriterion<T extends PropertyCriterion>(criterion:T):T {
  if(criterion.comparison!=="requires-verification")return criterion;
  if(criterion.field!=="qualitative"&&simpleFeatureCriterion(criterion))return {...criterion,field:"qualitative"};
  if(criterion.field==="qualitative"&&simpleViewCriterion(criterion))return {...criterion,field:"viewDescription"};
  return criterion;
}

export interface PropertyCriterionResult {
  criterion: PropertyCriterion;
  status: "verified" | "contradicted" | "conflicting" | "unknown";
  actual?: number;
  exactValueUnresolved?: boolean;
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
    return;
  }
  if (!["bedrooms", "bathrooms", "squareFeet", "lotSize", "garageSpaces", "yearBuilt"].includes(c.field))
    throw new Error("Unsupported property field");
  if (!Number.isFinite(c.threshold) || c.threshold < 0)
    throw new Error("Invalid criterion threshold");
}

export function evaluatePropertyDecision(
  input: PropertyRecord,
  criteria: readonly PropertyCriterion[],
  fetchedAt?: string,
  reconciledConflicts: readonly string[] = [],
  thresholdReports: Readonly<Record<string,ThresholdReport[]>> = {}
): PropertyDecision {
  criteria=criteria.map(normalizePropertyCriterion);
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
    const exactFeature=field==="qualitative"?simpleFeatureCriterion(criterion):undefined;
    const conflictKey=field==="qualitative"?"feature:"+(exactFeature??featureKey(criterion.id)):field;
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
    if(reconciledConflicts.includes(conflictKey)&&field!=="qualitative"){
      details.push({criterion,status:"conflicting",explanation:"Conflicting or incompatible attributed observations in the resolved property group",
        evidence:[],nextAction:"Reconcile cross-source observations"});
      continue;
    }
    if (criterion.comparison === "requires-verification") {
      const view=field==="viewDescription"?simpleViewCriterion(criterion):undefined;
      if(field==="qualitative"||field==="viewDescription"){
        const binding=criterionAssessmentKey(criterion);
        const reports=(record.reportedFeatures??[]).filter(r=>r.key===binding&&r.sameRecordStructured&&r.sourceText);
        const current=reports.filter(r=>r.qualifier==="reported"||r.qualifier==="conflicting");
        const positive=current.some(r=>r.value===true),negative=current.some(r=>r.value===false);
        const groupConflict=reconciledConflicts.includes("feature:"+binding);
        if(reports.length||groupConflict){
          // Compatibility evidence can veto, but never override an explicit
          // assessment of the complete criterion (e.g. a patio WITH a view).
          const legacyKey=view?"view:"+view:exactFeature;
          const legacy=legacyKey?evaluatePropertyDecision({...record,reportedFeatures:(record.reportedFeatures??[]).filter(r=>!r.key.startsWith("criterion-assessment:"))},[criterion],sourceFetchTime,reconciledConflicts.filter(k=>k!=="feature:"+binding),thresholdReports).criteria[0]:undefined;
          const conflict=groupConflict||current.some(r=>r.qualifier==="conflicting")||positive&&negative||
            legacy?.status==="conflicting"||positive&&legacy?.status==="contradicted"||negative&&legacy?.status==="verified";
          const observations:ClaimObservation[]=current.filter(r=>r.qualifier==="reported"&&typeof r.value==="boolean").map(r=>({
            criterionId:criterion.id,polarity:r.value===true?"supports":"refutes",strength:"direct",
            explanation:"Listing-reported evidence: "+r.sourceText,
            source:{provider:r.source.provider,reference:r.source.recordId,observedAt:r.source.observedAt}
          }));
          if(!conflict)evidence.push(...observations);
          details.push({criterion,status:conflict?"conflicting":positive?"verified":negative?"contradicted":"unknown",
            reportStatus:conflict?"conflicting-reports":positive?"source-reported-support":negative?"source-reported-refutation":"descriptive-report",
            featureReports:reports,evidence:observations,explanation:conflict?"Conflicting attributed criterion assessments":positive?
              "Listing reports this requirement; confirm during an on-site visit":negative?"Listing evidence contradicts this requirement":"Source evidence does not establish the entire requirement",
            ...(conflict||!positive&&!negative?{nextAction:conflict?"Reconcile attributed evidence":"Collect evidence for the complete requirement"}:{})});
          continue;
        }
      }
      if(view){
        const reports=(record.reportedFeatures??[]).filter(r=>r.key==="view:"+view && r.sameRecordStructured===true &&
          r.source.provider.trim() && r.source.recordId.trim() && Number.isFinite(Date.parse(r.source.observedAt)) && /^https:\/\//i.test(r.source.url));
        const current=reports.filter(r=>r.qualifier==="reported"||r.qualifier==="conflicting");
        const positive=current.some(r=>r.value===true),negative=current.some(r=>r.value===false);
        const conflict=reconciledConflicts.includes("feature:view:"+view)||current.some(r=>r.qualifier==="conflicting")||positive&&negative;
        if(conflict||positive||negative){
          const observations:ClaimObservation[]=current.filter(r=>r.qualifier==="reported"&&typeof r.value==="boolean").map(r=>({
            criterionId:criterion.id,polarity:r.value===true?"supports":"refutes",strength:"direct",
            explanation:"Listing-reported view; confirm actual sightlines during an on-site visit",
            source:{provider:r.source.provider,reference:r.source.recordId,observedAt:r.source.observedAt}
          }));
          if(!conflict)evidence.push(...observations);
          details.push({criterion,status:conflict?"conflicting":positive?"verified":"contradicted",
            reportStatus:conflict?"conflicting-reports":positive?"source-reported-support":"source-reported-refutation",
            featureReports:reports,evidence:observations,explanation:conflict?"Conflicting listing-reported views; confirm actual sightlines":positive?
              "Listing reports this view; confirm actual sightlines during an on-site visit":"Listing reports this view is absent",
            ...(conflict?{nextAction:"Reconcile attributed view reports"}:{})});
          continue;
        }
      }
      // Match exact normalized source claim keys, never a deck substring or an
      // unrelated view/availability report. Boolean values are source reports,
      // not physical inspection; text is retained without inventing polarity.
      const key = exactFeature??featureKey(criterion.id);
      const reports = field === "qualitative" ? (record.reportedFeatures ?? []).filter(r =>
        featureKey(r.key) === key && r.source.provider.trim() &&
        r.source.recordId.trim() && Number.isFinite(Date.parse(r.source.observedAt)) &&
        /^https:\/\//i.test(r.source.url)) : [];
      // A generic "patio" Boolean is not an assertion of a compound request
      // such as "covered patio with a garden". Preserve that report as context.
      const exactPresence = !!exactFeature;
      const current = reports.filter(r=>r.qualifier === "reported" || r.qualifier === "conflicting");
      const polarity=(r:typeof current[number])=>typeof r.value==="boolean"?r.value:
        key==="patio"&&(r.sourceText?.trim()||r.sameRecordStructured)?reportedPatio(r.value):undefined;
      const supports = exactPresence && current.some(r=>polarity(r) === true && r.qualifier === "reported");
      const refutes = exactPresence && current.some(r=>polarity(r) === false && r.qualifier === "reported");
      const wordingConflict=key==="patio"&&exactPresence&&current.some(r=>{const wording=typeof r.value==="boolean"?explicitPatio(r.sourceText):reportedPatio(r.sourceText);const value=polarity(r);return wording!==undefined&&value!==undefined&&wording!==value;});
      const conflicting = wordingConflict || reconciledConflicts.includes(conflictKey) || (supports && refutes) || (exactPresence && current.some(r=>r.qualifier === "conflicting"));
      const reportStatus = conflicting ? "conflicting-reports" as const :
        supports ? "source-reported-support" as const : refutes ? "source-reported-refutation" as const :
        reports.length ? "descriptive-report" as const : undefined;
      // Only explicit, attributable presence of ordinary physical features can
      // establish discovery fit. Subjective, compound and availability checks cannot.
      const directReport=(r:typeof current[number])=>!!r.sourceText?.trim()||(r.sameRecordStructured===true&&(typeof r.value==="boolean"||key==="patio"&&reportedPatio(r.value)!==undefined));
      const direct = !conflicting && isOrdinaryFeature(key)
        && exactPresence && current.some(r=>polarity(r)!==undefined && r.qualifier==="reported" && directReport(r));
      const observations: ClaimObservation[] = current
        .filter(r=>exactPresence && polarity(r)!==undefined && r.qualifier === "reported")
        .map(r=>({criterionId:criterion.id, polarity:polarity(r) === true ? "supports" : "refutes",
          strength:direct && directReport(r) ? "direct" : "inferred", source:{provider:r.source.provider, reference:r.source.recordId, observedAt:r.source.observedAt},
          explanation:r.label + ": source reports " + String(r.value) + "; independent verification outstanding"}));
      evidence.push(...observations);
      if (reports.length||conflicting) {
        details.push({criterion, status:conflicting ? "conflicting" : direct && supports ? "verified" : direct && refutes ? "contradicted" : "unknown", reportStatus, featureReports:reports,
          evidence:observations, explanation:conflicting ? "Conflicting attributed feature reports; independent verification outstanding" :
            reportStatus === "source-reported-support" ? (current.some(r=>polarity(r)===true&&r.qualifier==="reported"&&r.sourceText?.trim())?"Source reports this feature; confirm during an on-site visit":"Source reports this feature; confirm during an on-site visit (original wording not supplied)") :
            reportStatus === "source-reported-refutation" ? "Source reports feature absent; independent verification outstanding" :
            "Attributed descriptive evidence retained; independent verification outstanding",
          ...(direct ? {} : {nextAction:"Reconcile attributed evidence for " + criterion.userText})});
        continue;
      }
      details.push({ criterion, status: "unknown",
        explanation: field === "availability"
          ? "A property record does not establish active sale or rental availability"
          : field === "viewDescription" ? "No attributable listing report establishes this specific view" : "No supported source observation establishes this qualitative requirement",
        evidence: [], nextAction: field === "availability"
          ? "Check an authorized, current listing source" : field === "viewDescription" ? "Verify view with attributed listing evidence or an inspection" : "Collect explicitly attributed evidence for " + criterion.userText });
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
      actual: fieldEvidence.value, explanation: observation.explanation, evidence: [observation] });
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
