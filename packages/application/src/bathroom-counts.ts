/** Exact typed bathroom subcounts, including caller category "other" and digit strings. */
export function bathroomCountKey(claim:{key:string;category:string;units?:string}):"fullBathrooms"|"halfBathrooms"|"partialBathrooms"|undefined {
 if(!["physical","other"].includes(claim.category)||claim.units&&!/^(count|baths|bathrooms)$/i.test(claim.units))return;
 const key=claim.key.toLowerCase().replace(/[^a-z]/g,"");
 return ({fullbathrooms:"fullBathrooms",halfbathrooms:"halfBathrooms",partialbathrooms:"partialBathrooms"} as const)[key as "fullbathrooms"|"halfbathrooms"|"partialbathrooms"];
}
export function bathroomCountValue(value:unknown):number|undefined {
 const n=typeof value==="string"&&/^\d+$/.test(value.trim())?Number(value):value;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?n:undefined;
}
/** An exact pair of reported full and half counts supports a bathroom
 * equivalent, not a silently rewritten stated total. Generic partial is
 * unspecified; never assume a partial bath equals a half bath. */
export function bathroomBreakdown(full:readonly unknown[],half:readonly unknown[],partial:readonly unknown[],stated:readonly unknown[]){
  const uniqueCount=(values:readonly unknown[])=>{
    const distinct=[...new Set(values.map(bathroomCountValue))];
    return distinct.length===1&&typeof distinct[0]==="number"&&Number.isSafeInteger(distinct[0])&&distinct[0]>=0?distinct[0]:null;
  };
  const fullCount=uniqueCount(full),halfCount=uniqueCount(half),partialCount=uniqueCount(partial);
  const equivalent=fullCount!==null&&halfCount!==null&&(!partial.length||partialCount===0)?fullCount+halfCount/2:null;
  // An explicit lower stated headline does not establish an exact total if
  // breakdown disagrees. Partial-only counts cannot justify the extra baths.
  const conflict=(equivalent!==null&&stated.some(v=>typeof v==="number"&&v!==equivalent))||
    (fullCount!==null&&partialCount!==null&&partialCount>0&&equivalent===null&&stated.some(v=>typeof v==="number"&&v>fullCount))||
    (fullCount!==null&&stated.some(v=>typeof v==="number"&&v<fullCount));
  return {fullCount,halfCount,partialCount,equivalent,conflict};
}
