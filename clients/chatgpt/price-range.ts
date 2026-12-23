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
