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
