/** View of reported transaction labels only; no eligibility or ranking inference. */
export type TransactionMode="buy"|"rent"|"both";
type TransactionRecord={opportunity?:{transactionKind?:"sale"|"rental"|"both"|"unknown";status?:string}};
export function transactionKind(result:TransactionRecord){
  return result.opportunity?.transactionKind??(result.opportunity?.status==="sale-reported"?"sale":result.opportunity?.status==="rental-reported"?"rental":result.opportunity?.status==="both-reported"?"both":"unknown");
}
export function matchesTransaction(result:TransactionRecord,mode:TransactionMode){
  const kind=transactionKind(result);
  return mode==="both"||kind==="both"||kind==="unknown"||(mode==="buy"?kind==="sale":kind==="rental");
}
/** Persist one mode at a time and re-read the latest requested mode after each acknowledgement. */
export async function drainTransactionChoices(options:{
  requested:()=>TransactionMode|undefined;
  acknowledged:()=>TransactionMode;
  isCurrent:()=>boolean;
  persist:(target:TransactionMode)=>Promise<void>;
}){
  while(options.isCurrent()){
    const target=options.requested();
    if(!target||target===options.acknowledged())break;
    await options.persist(target);
  }
}
