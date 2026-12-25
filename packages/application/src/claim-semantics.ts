/** Category-scoped interpretation of immutable source claims. A semantic alias
 * is not a new observation, inferred unit, or assertion of current truth. */
type ClaimKey = {key:string; category:string; label?:string};
export const semanticKey = (value:string) => value.toLowerCase().replace(/[^a-z0-9]/g,"");
export function claimSemantic(claim:ClaimKey):string|null {
  const key=semanticKey(claim.key);
  if (claim.category==="market" || claim.category==="other") {
    if (["listingstatus","marketstatus"].includes(key) || (claim.category==="market" && key==="status")) return "listingStatus";
    if (["statusconflict","listingstatusconflict","marketstatusconflict"].includes(key)) return "statusConflict";
    if (key==="transactiontype" || (key==="sourcefact" && semanticKey(claim.label??"")==="transactiontype")) return "transactionType";
  }
  // The host may use an explicit price label with a generic key or different
  // non-rental category. An exact label is evidence of semantics, not an
  // inferred value; do not override a contradictory historical/cost key.
  const askingKeys=["askingprice","listprice","listedprice","listingprice","currentaskingprice","currentlistprice"];
  const label=semanticKey(claim.label??"");
  const nonAsk=/(sold|saleprice|previous|prior|original|historic|estimate|valuation|tax|fee|rent|deposit|cost|hoa|assessment|reduction|per|persqft)/;
  if (["price","other","market"].includes(claim.category) &&
      !nonAsk.test(key) && !nonAsk.test(label) &&
      (askingKeys.includes(key)||askingKeys.includes(label))) return "askingPrice";
  if (["price","rental"].includes(claim.category) && ["monthlyrent","advertisedrent","baserent"].includes(key)) return "monthlyRent";
  if (claim.category==="physical") {
    const fields:Record<string,string>={bedrooms:"bedrooms",bathrooms:"bathrooms",squarefeet:"squareFeet",livingarea:"squareFeet",sqft:"squareFeet",
      garagespaces:"garageSpaces",garagecapacity:"garageSpaces",listingbedrooms:"listingBedrooms",listingbathrooms:"listingBathrooms",listingarea:"listingArea",combinedbedrooms:"combinedBedrooms",combinedbathrooms:"combinedBathrooms",combinedarea:"combinedArea"};
    return Object.hasOwn(fields,key)?fields[key]:null;
  }
  return null;
}
export const isMarketStatusClaim=(claim:ClaimKey)=>["listingStatus","statusConflict"].includes(claimSemantic(claim)??"");
export const isUnknownMarketStatusKey=(claim:ClaimKey)=>claim.category==="market" && semanticKey(claim.key).includes("status") && !isMarketStatusClaim(claim);
export type MarketValue="sale-reported"|"rental-reported"|"both-reported"|"active-reported"|"pending"|"sold"|"off-market"|"unknown";
/** Positive statuses are anchored; e.g. "not for sale" must never become sale-reported. */
export function marketValue(value:unknown):MarketValue|null {
  if(typeof value!=="string") return null;
  const v=value.trim().toLowerCase().replace(/[–—-]/g," ").replace(/\s+/g," ");
  // A compound status badge may explicitly combine Active with the transaction.
  // Accept only complete, compatible tokens; never split terminal or negated prose into a positive status.
  const parts=v.split(/\s*[;·|]\s*/);
  if(parts.length===2){
    const statuses=parts.map(marketValue);
    if(statuses.includes("active-reported")&&statuses.includes("sale-reported"))return "sale-reported";
    if(statuses.includes("active-reported")&&statuses.includes("rental-reported"))return "rental-reported";
    if(statuses.includes("active-reported")&&statuses.includes("both-reported"))return "both-reported";
  }
  if(/^(for sale (?:or|and) rent|for rent (?:or|and) sale)$/.test(v))return "both-reported";
  // Explicit current listing banners may include the dwelling type and days on market.
  if(/^(?:(?:house|home|condo|condominium|townhouse|property|land|lot) )?for sale(?: (?:for )?\d+ days?(?: on (?:the )?market)?)?$/.test(v))return "sale-reported";
  if(/^(?:(?:house|home|apartment|condo|condominium|townhouse|property) )?for (?:rent|lease)(?: (?:for )?\d+ days?(?: on (?:the )?market)?)?$/.test(v))return "rental-reported";
  if(/^(for sale|active sale|listed for sale|active for sale|active \(for sale\)|for sale \(active\)|for sale active|active listing for sale)$/.test(v))return "sale-reported";
  if(/^(for rent|house for rent|home for rent|apartment for rent|listed for rent|available for rent|for lease|active rental|active for rent|active \(for rent\)|for rent \(active\)|for rent active|active listing for rent)$/.test(v))return "rental-reported";
  if(/^(active|active listing|currently listed|available)$/.test(v))return "active-reported";
  if(/^(pending|pending sale|sale pending|contingent|under contract|pending rental)$/.test(v))return "pending";
  // The exact source label "Sold for" denotes a reported completed sale, not an asking price.
  if(v==="sold for"||/^sold for\s+\$(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v))return "sold";
  // Recognize only complete, terminal status badges, not incidental sale history prose.
  // A date or amount in a badge does not become an effective date or asking price.
  const month="(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
  const date=String.raw`(?:\d{4} \d{2} \d{2}|${month} (?:\d{1,2},? )?\d{4})`;
  // An explicit current sale badge plus a strictly historical relisting sequence
  // is a current sale report, not an inference from a past event alone.
  if(new RegExp(String.raw`^(?:for sale|active for sale|listed for sale); relisted (?:on )?${date} after (?:contingent|pending|under contract)(?: status)? on ${date}$`).test(v))return "sale-reported";
  const amount=String.raw`\$(?:\d+(?:\.\d+)?[km]|(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?)`;
  if(new RegExp(String.raw`^(?:sold|closed)(?: (?:on )?${date})?(?: for ${amount})?$`).test(v))return "sold";
  if(new RegExp(String.raw`^off market(?: (?:on )?${date})?(?: for ${amount})?$`).test(v))return "off-market";
  if(/^(off market|not listed|removed|listing removed|withdrawn|expired)$/.test(v))return "off-market";
  if(/^(unknown|unconfirmed|not verified|not reported|unavailable|not for sale|coming soon)$/.test(v))return "unknown";
  return null;
}
/** Generic active is less specific than an explicit active transaction.
 * Never collapse sale vs rent, active vs terminal, or explicit conflicts. */
export function compatibleMarketStatuses(values:readonly (MarketValue|null)[]):MarketValue[]{
  const unique=[...new Set(values.filter((v):v is MarketValue=>v!==null&&v!=="unknown"))];
  return unique.some(v=>v==="sale-reported"||v==="rental-reported"||v==="both-reported")
    ?unique.filter(v=>v!=="active-reported"):unique;
}
export function transactionValue(value:unknown):"sale"|"rental"|"both"|null {
  if(typeof value!=="string")return null;
  const v=value.trim().toLowerCase().replace(/\s+/g," ");
  if(/^(sale|buy|purchase|for sale)$/.test(v))return "sale";
  if(/^(rent|rental|lease|for rent|for lease)$/.test(v))return "rental";
  if(/^(both|sale and rent|sale or rent|sale and rental|sale or rental)$/.test(v))return "both";
  return null;
}
type MarketObservation=ClaimKey&{value:unknown;units?:string;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string};effectiveDate?:string;listingEventId?:string};
/** Explicit transaction type, or an active status corroborated by a current
 * purchase asking price, must refer to the same source snapshot/event. A bare
 * price or user intent never confers availability. Preserve original claims. */
export function interpretMarketObservation(claim:MarketObservation,claims:readonly MarketObservation[]):{value:MarketValue|null;conflict:boolean}{
  const value=marketValue(claim.value);
  if(!["active-reported","sale-reported","rental-reported","both-reported"].includes(value??""))return {value,conflict:false};
  const snapshot=claims.filter(c=>["reported","conflicting"].includes(c.qualifier)&&
    c.source.publisher===claim.source.publisher&&c.source.recordId===claim.source.recordId&&c.source.url===claim.source.url&&c.source.observedAt===claim.source.observedAt&&
    c.listingEventId===claim.listingEventId&&c.effectiveDate===claim.effectiveDate);
  const related=snapshot.filter(c=>claimSemantic(c)==="transactionType");
  const tx=[...new Set(related.map(c=>transactionValue(c.value)).filter(v=>v!==null))];
  if(related.some(c=>c.qualifier==="conflicting")||tx.length>1)return {value,conflict:true};
  if(!related.length&&value==="active-reported"){
    const asks=snapshot.filter(c=>claimSemantic(c)==="askingPrice");
    const rent=snapshot.some(c=>claimSemantic(c)==="monthlyRent");
    // Only explicit asking-price semantics qualify, not bare Price, mortgage,
    // valuation, previous sale, fees or a monthly payment. No assumption that
    // an active rental with a purchase asking price is an active sale.
    if(asks.length){
      if(rent||asks.some(c=>c.qualifier==="conflicting"))return {value,conflict:true};
      const amounts=asks.map(c=>{
        if(c.units&&!/^(?:[A-Z]{3}|\$)$/i.test(c.units.trim()))return NaN;
        if(typeof c.value==="number")return c.value;
        const v=typeof c.value==="string"?c.value.trim().replace(/^\$\s*/,""):"";
        return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(v)?Number(v.replaceAll(",","")):NaN;
      });
      if(amounts.every(n=>Number.isFinite(n)&&n>0)&&new Set(amounts).size===1&&
        new Set(asks.map(c=>c.units?.trim().toUpperCase()).filter(u=>u&&u!=="$")).size<=1&&
        (!claim.effectiveDate||claim.effectiveDate<=claim.source.observedAt.slice(0,10)))return {value:"sale-reported",conflict:false};
    }
  }
  if(tx.length!==1||related.some(c=>transactionValue(c.value)===null))return {value,conflict:false};
  const typed=tx[0]==="sale"?"sale-reported":tx[0]==="rental"?"rental-reported":"both-reported";
  return value==="active-reported"?{value:typed,conflict:false}:{value,conflict:value!==typed};
}
export const MARKET_STATUS_RESEARCH_ID="__homelens_market_status__";

export function explicitPropertyScope(value:unknown):string|undefined {
  if(typeof value!=="string")return;
  const v=value.trim().toLowerCase().replace(/\s+/g," ");
  if(["single-home","individual-unit","multi-unit","land","proposed-construction","unknown"].includes(v))return v;
  if(/^(single[- ]family(?: (?:home|residence|house|detached))?|detached single[- ]family (?:home|residence))$/.test(v))return "single-home";
  if(/^(condominium|condo|apartment|individual unit)$/.test(v))return "individual-unit"; // still requires an actual unit identifier
  if(/^(multi[- ]family|duplex|triplex|fourplex|multi[- ]unit)$/.test(v))return "multi-unit";
  if(/^(vacant land|vacant lot|land only)$/.test(v))return "land";
}

/** An explicit property classification in an original generic detail row.
 * Recognize field/value wrappers, not incidental prose about another home,
 * neighborhood, planned construction or a feature. Retain the original claim. */
export function reportedPropertyClassification(claim:{key?:string;category?:string;label:string;value:unknown}):string|undefined {
  if(typeof claim.value!=="string")return;
  const value=claim.value.trim().replace(/^\s*[*•-]\s+/,"").trim();
  const label=semanticKey(claim.label);
  const typed=["propertytype","propertyscope","hometype"].includes(semanticKey(claim.key??""))||["propertytype","propertyscope","hometype"].includes(label);
  const wrapped=/^(?:property type|home type)\s*:\s*(.+)$/i.exec(value)?.[1]??/^(.+?)\s+(?:property type|home type)$/i.exec(value)?.[1];
  if(typed){
    const classification=wrapped??value;
    // A provider may concatenate a broad residential category and a specific
    // subtype, or repeat the same subtype. Keep the submitted claim untouched.
    const parts=classification.split(/\s*;\s*/).map(p=>p.replace(/\s+listing category$/i,"").trim());
    const specific=parts.filter(p=>!/^residential$/i.test(p));
    if(parts.length>1&&specific.length&&specific.every(p=>explicitPropertyScope(p)==="single-home"))return "Single Family Residence";
    return classification;
  }
  // Bare "Type" is ambiguous. Only exact recognized dwelling classifications
  // in generic rows qualify; never use this heuristic for property identity.
  if(label==="type"&&["sourcefact",""].includes(semanticKey(claim.key??""))){
    const candidate=wrapped??value;
    const scope=explicitPropertyScope(candidate);
    if(scope&&scope!=="unknown")return candidate;
  }
  // Generic rows with a full explicit type marker can carry negative or
  // conflicting classifications too; only the evaluator decides fit.
  if(["sourcefact",""].includes(semanticKey(claim.key??""))&&["propertydetail","propertydetails","detail","details","feature","features"].includes(label)){
    if(wrapped)return wrapped;
    if(/^(?:(?:single|multi|multiple)[- ]?family (?:residence|home|house|dwelling|property)|condominium|condo|townhouse|duplex|triplex|fourplex|vacant land)$/i.test(value))return value;
  }
}

export function houseCriterionClass(value:string):"single"|"multi"|"either"|null {
  const v=value.trim().replace(/\s+/g," ").replace(/^(?:property type|home type)(?:\s*[:=]\s*|\s+is\s+)/i,"");
  // Synonymous compound criteria are still one type, not separate amenities.
  const parts=v.split(/\s*[/;|]\s*/);
  if(parts.length>1){
    const classes=parts.map(houseCriterionClass);
    return classes[0]!==null&&classes.every(c=>c===classes[0])?classes[0]:null;
  }
  if(/^single[- ]?family(?: (?:homes?|houses?|residences?|dwellings?|properties))?(?: (?:rather than|not|instead of) (?:a )?(?:condos?|condominiums?))?$/i.test(v))return "single";
  if(/^(?:multi|multiple)[- ]?family(?: (?:homes?|houses?|residences?|dwellings?|properties))?$/i.test(v))return "multi";
  return /^houses?$/i.test(v)?"either":null;
}
