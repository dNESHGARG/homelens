/** Purchase price is USD only. Empty bounds are explicitly unbounded. */
export type PriceBounds={minimum:number|null;maximum:number|null};
export function parsePriceBounds(minimum:string,maximum:string):PriceBounds|null{
  const parse=(s:string):number|null|undefined=>{
    const value=s.trim().replace(/^\$/,"");
    if(!s.trim())return null;
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value))return undefined;
    const amount=Number(value.replaceAll(",",""));
    return Number.isSafeInteger(Math.round(amount*100))?amount:undefined;
  };
  const min=parse(minimum),max=parse(maximum);
  if(min===undefined||max===undefined||(min!==null&&max!==null&&min>max))return null;
  return {minimum:min,maximum:max};
}
export function priceBounds(criteria:{field:string;importance:string;comparison:string;threshold?:number}[]):PriceBounds{
  const prices=criteria.filter(c=>c.field==="askingPrice"&&c.importance==="must"&&c.threshold!==undefined);
  const mins=prices.filter(c=>c.comparison==="at-least").map(c=>c.threshold!);
  const maxes=prices.filter(c=>c.comparison==="at-most").map(c=>c.threshold!);
  return {minimum:mins.length?Math.max(...mins):null,maximum:maxes.length?Math.min(...maxes):null};
}

export type PriceThumb="minimum"|"maximum";
/** Shared-track selection. At coincident thumbs, movement to either side
 * selects the corresponding bound rather than trapping one under the other. */
export function closestPriceThumb(value:number,minimum:number,maximum:number):PriceThumb{
  if(minimum===maximum)return value<minimum?"minimum":"maximum";
  return Math.abs(value-minimum)<Math.abs(value-maximum)?"minimum":"maximum";
}
export function movePriceThumb(thumb:PriceThumb,value:number,minimum:number,maximum:number,ceiling:number):number{
  const clamped=Math.min(ceiling,Math.max(0,value));
  return thumb==="minimum"?Math.min(clamped,maximum):Math.max(clamped,minimum);
}
export function priceTrackValue(fraction:number,ceiling:number):number{
  const normalized=Math.min(1,Math.max(0,fraction));
  if(normalized===0)return 0;
  if(normalized===1)return ceiling;
  const step=ceiling>=100000?1000:100;
  return Math.min(ceiling,Math.round(normalized*ceiling/step)*step);
}

type RangeSnapshot={kind:string;workspace?:{sessionId:string;revision:number};transactionIntent?:string;criteria?:Parameters<typeof priceBounds>[0]};
type RangeResponse={isError?:boolean;structuredContent?:unknown};
export function confirmedPriceSnapshot(result:RangeResponse,sessionId:string,minimumRevision:number):RangeSnapshot|undefined{
  const s=result.structuredContent as RangeSnapshot|undefined;
  if(result.isError||s?.kind!=="ranked-sourced-properties"||s.workspace?.sessionId!==sessionId||
    !Number.isInteger(s.workspace.revision)||s.workspace.revision<minimumRevision||s.transactionIntent!=="buy"||!Array.isArray(s.criteria))return;
  return s;
}
export function samePriceBounds(a:PriceBounds,b:PriceBounds):boolean{
  return a.minimum===b.minimum&&a.maximum===b.maximum;
}
/** A lost mutation response does not prove that the write failed. Re-read once,
 * never blindly replay an uncertain mutation or overwrite a concurrent edit. */
export async function persistPriceRange<T extends RangeResponse>(
  sessionId:string,revision:number,bounds:PriceBounds,
  write:()=>Promise<T>,read:()=>Promise<T>
):Promise<{result?:T;saved:boolean;message:string}>{
  let code="";
  try{
    const result=await write();
    const snapshot=confirmedPriceSnapshot(result,sessionId,revision+1);
    if(snapshot&&samePriceBounds(priceBounds(snapshot.criteria!),bounds))return {result,saved:true,message:"Price range applied. Saved homes updated."};
    const error=result.structuredContent as {kind?:string;code?:string}|undefined;
    if(error?.kind==="workspace-operation-error")code=error.code??"";
  }catch{/* A successful save may have lost its response. */}
  try{
    const result=await read(),snapshot=confirmedPriceSnapshot(result,sessionId,revision);
    if(snapshot){
      if(snapshot.workspace!.revision>revision&&samePriceBounds(priceBounds(snapshot.criteria!),bounds))
        return {result,saved:true,message:"Price range saved. Results recovered and updated."};
      return {result,saved:false,message:code==="STALE_WORKSPACE_REVISION"||snapshot.workspace!.revision>revision?
        "Saved results changed. Review the updated range and apply your changes again.":
        "Range was not confirmed. Your inputs are retained; try applying again."};
    }
  }catch{/* No proof of the latest server state. */}
  return {saved:false,message:code==="WORKSPACE_UNAVAILABLE"?"Saved workspace is unavailable. Reopen it before retrying.":"Could not confirm the save. Refresh saved results before retrying."};
}
