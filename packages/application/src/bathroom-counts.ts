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
  // A portal may report number of bathroom rooms OR full-bath equivalents.
  // Accept the stated total if it agrees with either explicit convention.
  // Do not infer a total from an unspecified partial count alone.
  const roomCount=fullCount!==null&&(halfCount!==null||partialCount!==null)?fullCount+(halfCount??0)+(partialCount??0):null;
  const conflict=stated.some(v=>typeof v==="number"&&(
    fullCount!==null&&v<fullCount ||
    equivalent!==null&&v!==equivalent&&v!==roomCount ||
    partialCount!==null&&partialCount>0&&fullCount!==null&&v>fullCount&&v!==roomCount));
  return {fullCount,halfCount,partialCount,equivalent,conflict};
}

/** An exact source-stated full/half layout describes a bathroom equivalent.
 * Only use with a same-record listing headline, never infer dwelling scope
 * from arbitrary narrative or an unspecified partial bathroom count. */
export function listingBathLayout(claims:readonly {key:string;label:string;category:string;value:unknown;units?:string;qualifier:string}[],headline:number) {
 const current=claims.filter(c=>c.qualifier==="reported"||c.qualifier==="conflicting");
 const layouts=current.filter(c=>["bathroomlayout","bathlayout","bathroombreakdown"].includes(c.label.toLowerCase().replace(/[^a-z]/g,"")));
 const counts=current.filter(c=>bathroomCountKey(c)!==undefined);
 if(!layouts.length){
   // Typed full/half counts are enough when the source also reports a generic
   // listing headline and there is no additional unspecified partial count.
   const vals=(field:string)=>counts.filter(c=>bathroomCountKey(c)===field).map(c=>c.value);
   const b=bathroomBreakdown(vals("fullBathrooms"),vals("halfBathrooms"),vals("partialBathrooms"),[headline]);
   if(!vals("fullBathrooms").length||!vals("halfBathrooms").length)return null;
   if(counts.some(c=>c.qualifier==="conflicting")||b.conflict||b.fullCount===null||b.halfCount===null)return {status:"conflicting" as const};
   if(b.equivalent===null)return null;
   return {status:"reported" as const,full:b.fullCount,half:b.halfCount,equivalent:b.equivalent,headline};
 }
 const pairs=layouts.map(c=>typeof c.value==="string"&&!c.units&&c.qualifier==="reported"?/^(\d+)\s+full(?:\s+(?:baths?|bathrooms?))?\s*(?:and|\+|,)\s*(\d+)\s+half(?:\s+(?:baths?|bathrooms?))?$/i.exec(c.value.trim()):null);
 // Unrecognized narrative is preserved but cannot establish a numeric layout.
 if(pairs.every(p=>p===null)&&!layouts.some(c=>c.qualifier==="conflicting"))return null;
 if(pairs.some(p=>p===null))return {status:"conflicting" as const};
 const distinct=new Set(pairs.map(p=>p![1]+":"+p![2]));
 if(distinct.size!==1)return {status:"conflicting" as const};
 const full=Number(pairs[0]![1]),half=Number(pairs[0]![2]),equivalent=full+half/2;
 if(!Number.isSafeInteger(full)||!Number.isSafeInteger(half)||!Number.isSafeInteger(full+half))return null;
 // A generic partial count can be the portal's count of the same half baths.
 // It is never converted on its own. Explicit inconsistent reports block fit.
 if(counts.some(c=>c.qualifier==="conflicting"||bathroomCountValue(c.value)!==(bathroomCountKey(c)==="fullBathrooms"?full:half))||
    (headline!==equivalent&&headline!==full+half))return {status:"conflicting" as const};
 return {status:"reported" as const,full,half,equivalent,headline};
}
