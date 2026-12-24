import { reportedPropertyClassification } from "./claim-semantics.ts";
/** The host interprets source language. HomeLens binds that assessment to the
 * exact user criterion and listing record; it does not infer semantics from keywords. */
export type CriterionBinding = {criterionId:string;userText:string;target:string};
export type QualitativeAssessment = CriterionBinding & {polarity:"supports"|"refutes"|"unknown"};
export const assessmentKey = (a:CriterionBinding) =>
  "criterion-assessment:"+JSON.stringify([a.criterionId,a.userText,a.target]);
export const criterionAssessmentKey = (c:{id:string;userText:string;target:string}) =>
  assessmentKey({criterionId:c.id,userText:c.userText,target:c.target});
type Source = {publisher:string;recordId:string;url:string;observedAt:string};
export const sameAssessmentRecord = (claim:Source,record:Source) =>
  claim.publisher===record.publisher && claim.recordId===record.recordId && claim.url===record.url;

/** Assessments of saved descriptions bind to an existing observation, not a
 * fabricated quotation. Recheck the binding wherever polarity is consumed. */
type BasisClaim={key?:string;label?:string;observationId?:string;assessment?:QualitativeAssessment;assessmentBasis?:string;source:Source;sourceText?:string;value:unknown;qualifier:string;category:string;effectiveDate?:string;listingEventId?:string};
export const reviewableObservation=(c:BasisClaim)=>!c.assessment&&!!c.observationId&&
  typeof c.value==="string"&&c.qualifier==="reported"&&(["other","feature","location","neighborhood","condition"].includes(c.category)||
    (c.category==="physical"&&reportedPropertyClassification({key:c.key,category:c.category,label:c.label??"",value:c.value})!==undefined));
export function assessmentEvidenceText(claim:BasisClaim,claims:readonly BasisClaim[]):string|undefined {
  if(!claim.assessment)return;
  if(!claim.assessmentBasis)return claim.sourceText;
  const basis=claims.find(c=>c.observationId===claim.assessmentBasis&&reviewableObservation(c));
  if(!basis||!sameAssessmentRecord(basis.source,claim.source)||basis.source.observedAt!==claim.source.observedAt||
    basis.qualifier!==claim.qualifier||basis.effectiveDate!==claim.effectiveDate||basis.listingEventId!==claim.listingEventId||
    basis.value!==claim.value||claim.sourceText!==basis.sourceText)return;
  return basis.sourceText??"Retained source-reported summary (not a quotation): "+basis.value;
}
