import type { TransactionMode } from "../../packages/application/src/presentation-inventory.ts";
export {transactionKind,matchesTransaction,type TransactionMode} from "../../packages/application/src/presentation-inventory.ts";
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
