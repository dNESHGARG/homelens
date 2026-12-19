// Explicit synthetic host assessment; never interpret wording in test helpers.
export function assessment(source,criterion,polarity,quote,extra={}) {
 return {key:"criterionAssessment",category:"feature",label:criterion.userText,value:quote,sourceText:quote,source,qualifier:"reported",
  assessment:{criterionId:criterion.id,userText:criterion.userText,target:criterion.target,polarity},...extra};
}
