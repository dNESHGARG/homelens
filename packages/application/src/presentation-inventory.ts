/** Presentation scope only. Saved records and canonical decisions are untouched. */
export type TransactionMode="buy"|"rent"|"both";
type TransactionRecord={opportunity?:{transactionKind?:string;status?:string}};
export function transactionKind(result:TransactionRecord){
  const kind=result.opportunity?.transactionKind;
  if(kind==="sale"||kind==="rental"||kind==="both"||kind==="unknown")return kind;
  return (result.opportunity?.status==="sale-reported"?"sale":result.opportunity?.status==="rental-reported"?"rental":result.opportunity?.status==="both-reported"?"both":"unknown");
}
export function matchesTransaction(result:TransactionRecord,mode:TransactionMode="buy"){
  const kind=transactionKind(result);
  return mode==="both"||kind==="both"||kind==="unknown"||(mode==="buy"?kind==="sale":kind==="rental");
}
/** Stable across presentation-only sort/filter and missing map coordinates. */
export function propertyNumbers(orderedIds:readonly string[]){
  return new Map([...new Set(orderedIds)].map((id,index)=>[id,index+1]));
}
