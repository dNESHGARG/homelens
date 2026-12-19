/** An exact pair of reported full and half counts supports a bathroom
 * equivalent, not a silently rewritten stated total. Generic partial is
 * unspecified; never assume a partial bath equals a half bath. */
export function bathroomBreakdown(full:readonly unknown[],half:readonly unknown[],partial:readonly unknown[],stated:readonly unknown[]){
  const uniqueCount=(values:readonly unknown[])=>{
    const distinct=[...new Set(values)];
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
