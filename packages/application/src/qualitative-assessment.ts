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
