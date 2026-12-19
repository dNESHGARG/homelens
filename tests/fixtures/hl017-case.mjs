import {assessment} from "./assessments.mjs";
// Anonymized frozen reproduction of user-reported historical evaluation.
// Source identities/URLs and effective-date test values are synthetic, not live inventory.
const observedAt="2026-12-18T18:00:00.000Z";
const source=(id,publisher="Fixture listings",date=observedAt)=>({
  publisher,recordId:id,url:"https://example.org/fixture/"+encodeURIComponent(publisher)+"/"+id,observedAt:date
});
const rows=[
  ["A",4,3,3006,"for sale","stone patio",2],
  ["B",5,4,3126,"for sale","direct patio access",2],
  ["C",3,3,2509,"off market","backyard patio",2],
  ["D",4,3,2152,"off market","covered patio",2],
  ["E",4,3,2192,"sold",null,2],
  ["F",4,3.5,3556,"sold","patio deck",2],
  ["G",4,3,2003,"sold","caption: covered pavers",2],
  ["H",5,3,2460,"sold","patio deck",2],
  ["I",4,3,2509,"off market",null,undefined],
  ["J",3,3,2176,"off market",null,undefined],
  ["K",3,3,1551,"for sale","front patio",2],
  ["L",3,3,1957,"off market",null,2]
];
const claim=(id,key,category,value,extra={})=>({key,label:key,category,value,source:source(id),qualifier:"reported",...extra});
export const priceUpdate=()=>claim("B","askingPrice","price",1199000,{
  units:"USD",listingEventId:"fixture-listing-B",effectiveDate:"2026-11-15",
  source:source("B","Fixture listings","2026-12-17T18:00:00.000Z")
});
const properties=()=>rows.map(([id,bedrooms,bathrooms,squareFeet,market,patio,garageSpaces])=>{
  const claims=[claim(id,"listingStatus","market",market)];
  if(patio) claims.push(assessment(source(id),{id:"patio",userText:"Patio",target:"Patio required"},["A","B","C","D","F","H","K"].includes(id)?"supports":"unknown",patio));
  if(id==="A"||id==="B"){
    claims.push(claim(id,"patio","feature",patio,{source:source(id,"Fixture syndicated publisher")}));
    claims.push(claim(id,"askingPrice","price",id==="A"?1725000:1249000,{
      units:"USD",listingEventId:"fixture-listing-"+id,effectiveDate:"2026-10-07"}));
  }
  return {address:"Fixture home "+id,city:"Oakland",state:"CA",source:source(id),bedrooms,bathrooms,squareFeet,
    ...(garageSpaces!==undefined?{garageSpaces}:{}),dossier:{claims}};
});
const numeric=(id,field,threshold,importance="must")=>({id,userText:id,target:String(threshold),field,threshold,comparison:"at-least",importance});
export function reviewFixture(includeB=true){
  return {properties:properties().filter(p=>includeB||p.source.recordId!=="B"),reviewedAt:observedAt,
    criteria:[numeric("beds","bedrooms",3),numeric("baths","bathrooms",3),numeric("area","squareFeet",2000),
      {id:"patio",userText:"Patio",target:"Patio required",field:"qualitative",comparison:"requires-verification",importance:"must"},
      numeric("garage","garageSpaces",2,"prefer")]};
}
