import { explicitPropertyScope, marketValue } from "./claim-semantics.ts";
import type { RawEvidence, RawEvidenceLedger } from "./raw-evidence.ts";

type Value = string | number | boolean;
type Locator = { kind: "json-path"; path: string } | { kind: "text-span"; start: number; end: number };
type Definition = { key: string; parse: (value: unknown) => Value | undefined; unit?: string; scope?: string };
const numeric = (integer = false) => (value: unknown) => {
  const n = typeof value === "number" ? value : typeof value === "string" && /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value) ? Number(value.replace(/,/g,"")) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER && (!integer || Number.isSafeInteger(n)) ? n : undefined;
};
const token = (v: unknown) => typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(v) ? v : undefined;
const oneOf = (...values: string[]) => (v: unknown) => typeof v === "string" && values.includes(v) ? v : undefined;
const date = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(v)) return;
  const [year, month = 1, day = 1] = v.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  if (day > [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 30, 31, 31, 30, 31][month-1]) return;
  return v;
};
// Explicit vocabulary; no fuzzy keyword matching, inferred currency, or unit conversion.
const fields: Record<string, Definition> = {
  listingBedrooms:{key:"listingBedrooms",parse:numeric(true),unit:"count",scope:"listing-headline"},
  listingBathrooms:{key:"listingBathrooms",parse:numeric(),unit:"count",scope:"listing-headline"},
  listingArea:{key:"listingArea",parse:numeric(),unit:"sqft",scope:"listing-headline"},
  bedrooms: {key:"bedrooms", parse:numeric(true), unit:"count"},
  bathrooms: {key:"statedBathrooms", parse:numeric(), unit:"count"},
  fullBathrooms: {key:"fullBathrooms", parse:numeric(true), unit:"count"},
  halfBathrooms: {key:"halfBathrooms", parse:numeric(true), unit:"count"},
  partialBathrooms: {key:"partialBathrooms", parse:numeric(true), unit:"count"},
  squareFeet: {key:"livingArea", parse:numeric(), unit:"sqft", scope:"unspecified"},
  livingAreaSqFt: {key:"livingArea", parse:numeric(), unit:"sqft", scope:"unspecified"},
  livingAreaSqM: {key:"livingArea", parse:numeric(), unit:"sqm", scope:"unspecified"},
  primaryLivingAreaSqFt: {key:"livingArea", parse:numeric(), unit:"sqft", scope:"primary-dwelling"},
  combinedLivingAreaSqFt: {key:"livingArea", parse:numeric(), unit:"sqft", scope:"combined-buildings"},
  garageSpaces: {key:"garageSpaces", parse:numeric(true), unit:"count"},
  askingPrice: {key:"askingPrice", parse:numeric()},
  currency: {key:"currency", parse: v => typeof v === "string" && /^[A-Z]{3}$/.test(v) ? v : undefined},
  listingStatus: {key:"listingStatus", parse:v=>typeof v==="string"&&marketValue(v)!==null?v:undefined},
  listingEventId: {key:"listingEventId", parse:token},
  mlsNamespace: {key:"mlsNamespace", parse:token},
  mlsId: {key:"mlsId", parse:token},
  effectiveDate: {key:"effectiveDate", parse:date},
  propertyScope: {key:"propertyScope", parse:explicitPropertyScope},
  propertyType: {key:"propertyScope", parse:explicitPropertyScope},
  unitId: {key:"unitId", parse:token},
  parcelNamespace: {key:"parcelNamespace", parse:token},
  parcelId: {key:"parcelId", parse:token},
  dwellingScope: {key:"dwellingScope", parse:oneOf("primary-dwelling","combined-buildings","individual-unit","land","proposed-construction","unspecified")}
};
const labels: Record<string,string> = {
  "Listing bedrooms":"listingBedrooms", "Listing bathrooms":"listingBathrooms", "Listing living area (sq ft)":"listingArea",
  "Bedrooms":"bedrooms", "Beds":"bedrooms", "Bathrooms":"bathrooms", "Baths":"bathrooms", "Full bathrooms":"fullBathrooms", "Half bathrooms":"halfBathrooms", "Partial bathrooms":"partialBathrooms",
  "Living area (sq ft)":"livingAreaSqFt", "Living area (sqft)":"livingAreaSqFt", "Square feet":"livingAreaSqFt", "Sq ft":"livingAreaSqFt", "Sqft":"livingAreaSqFt", "Living area (sq m)":"livingAreaSqM",
  "Primary living area (sq ft)":"primaryLivingAreaSqFt", "Combined living area (sq ft)":"combinedLivingAreaSqFt",
  "Garage spaces":"garageSpaces", "Asking price":"askingPrice", "Currency":"currency",
  "Listing status":"listingStatus", "Status":"listingStatus", "Listing event ID":"listingEventId", "MLS namespace":"mlsNamespace",
  "MLS ID":"mlsId", "MLS number":"mlsId", "MLS #":"mlsId", "Effective date":"effectiveDate", "Dwelling scope":"dwellingScope", "Property scope":"propertyScope", "Property type":"propertyType", "Home type":"propertyType", "Unit ID":"unitId", "Unit":"unitId", "Apartment":"unitId", "Apt":"unitId", "Parcel namespace":"parcelNamespace", "Parcel ID":"parcelId", "APN":"parcelId"
};
export interface ExtractedObservation {
  evidenceId: string;
  source: RawEvidence["source"];
  method: "deterministic";
  version: "2";
  qualifier: "reported";
  key: string; value: Value; unit?: string; scope?: string;
  locator: Locator;
}
type Diagnostic = "omitted" | "unsupported-format-shape" | "duplicate-field" | "unsupported-field" | "invalid-value" | "no-supported-observations" | "observation-limit";
export interface ExtractionResult {
  evidenceId: string;
  observations: ExtractedObservation[];
  diagnostics: Diagnostic[];
}
export interface EvidenceExtractor { extract(entry: RawEvidence): ExtractionResult }
// Flat scalar JSON object only: scan exact tokens to avoid JSON.parse silently
// erasing duplicate keys. Nested/multi-record input is not mapped in v1.
function jsonFields(body: string): {key: string; value: unknown; locator: Locator}[] | Diagnostic {
  const token = /\s*("(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*")\s*:\s*("(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)\s*/y;
  const text = body.trim();
  if (text === "{}" || /^\{\s*\}$/.test(text)) return [];
  if (!text.startsWith("{") || !text.endsWith("}")) return "unsupported-format-shape";
  const rows = []; const seen = new Set<string>(); let index = 1;
  while (index < text.length-1) {
    token.lastIndex = index;
    const match = token.exec(text);
    if (!match) return "unsupported-format-shape";
    const key: string = JSON.parse(match[1]);
    if (seen.has(key)) return "duplicate-field";
    seen.add(key);
    rows.push({key,value:JSON.parse(match[2]),locator:{kind:"json-path" as const,path:"/"+key.replace(/~/g,"~0").replace(/\//g,"~1")}});
    index = token.lastIndex;
    if (index === text.length-1) return rows;
    if (text[index++] !== ",") return "unsupported-format-shape";
  }
  return "unsupported-format-shape";
}
function lineFields(body: string, html: boolean): {key:string;value:unknown;locator:Locator}[] | Diagnostic {
  const lines: {text:string;offset:number}[] = [];
  if (html) {
    // Only complete, attribute-free, non-nested visible label blocks. No
    // scripts, comments, entities, hidden nodes, or DOM/remote resource use.
    const pattern = /\s*<(p|li|div)>([^<>&]+)<\/\1>\s*/gy;
    let cursor = 0;
    while (cursor < body.length) {
      pattern.lastIndex = cursor;
      const match = pattern.exec(body);
      if (!match) return "unsupported-format-shape";
      lines.push({text:match[2],offset:match.index+match[0].indexOf(">")+1});
      cursor = pattern.lastIndex;
    }
  } else {
    for (const match of body.matchAll(/[^\r\n]+/g)) lines.push({text:match[0],offset:match.index!});
  }
  const rows = [];
  for (const line of lines) {
    const colon = line.text.indexOf(":");
    const value = colon >= 0 ? line.text.slice(colon+1).trim() : "";
    // Exact compact listing fact rows, not keyword scans of arbitrary prose.
    // Each separated token must be a recognized standalone fact.
    if(colon<0){
      const parts=[...line.text.matchAll(/[^·|•]+/g)];
      const compact=parts.map(part=>{
        const m=/^\s*((?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?)\s*(beds?|bedrooms?|baths?|bathrooms?|sq\.?\s*ft\.?|sqft|square feet|garage spaces?)\s*$/i.exec(part[0]);
        if(!m)return null;
        const unit=m[2].toLowerCase();
        const headline=lines.length===1&&parts.length>=2;
        const key=unit.startsWith("bed")?(headline?"listingBedrooms":"bedrooms"):unit.startsWith("bath")?(headline?"listingBathrooms":"bathrooms"):unit.startsWith("garage")?"garageSpaces":headline?"listingArea":"livingAreaSqFt";
        return {key,value:m[1],locator:{kind:"text-span" as const,start:line.offset+part.index!,end:line.offset+part.index!+part[0].length}};
      });
      if(compact.length&&compact.every(r=>r!==null)){rows.push(...compact.filter(r=>r!==null));continue;}
    }
    if (colon < 0 || !value) {
      const fragment=line.text.trim();
      const key=marketValue(fragment)!==null?"listingStatus":"";
      if (fragment) rows.push({key,value:fragment,locator:{kind:"text-span" as const,start:line.offset,end:line.offset+line.text.length}});
      continue;
    }
    const label = line.text.slice(0,colon).trim();
    const match=Object.keys(labels).find(l=>l.toLowerCase()===label.toLowerCase());
    const key = match ? labels[match] : "";
    const normalizedValue=key==="livingAreaSqFt"||key==="primaryLivingAreaSqFt"||key==="combinedLivingAreaSqFt"||key==="listingArea"?value.replace(/\s*(?:sq\.?\s*ft\.?|sqft|square feet)$/i,""):value;
    rows.push({key,value:normalizedValue,locator:{kind:"text-span" as const,start:line.offset+colon+1,end:line.offset+line.text.length}});
  }
  return rows;
}
export const deterministicEvidenceExtractor: EvidenceExtractor = {
  extract(entry) {
    const result: ExtractionResult = {evidenceId:entry.evidenceId,observations:[],diagnostics:[]};
    if (entry.contentStatus === "omitted") { result.diagnostics.push("omitted"); return result; }
    const rows = entry.mediaType === "application/json" ? jsonFields(entry.content) : lineFields(entry.content,entry.mediaType==="text/html");
    if (typeof rows === "string") { result.diagnostics.push(rows); return result; }
    const diagnostics = new Set<Diagnostic>();
    for (const row of rows) {
      if (!Object.hasOwn(fields,row.key)) { diagnostics.add("unsupported-field"); continue; }
      const field = fields[row.key]; const value = field.parse(row.value);
      if (value === undefined) { diagnostics.add("invalid-value"); continue; }
      if (result.observations.length === 32) { diagnostics.add("observation-limit"); break; }
      result.observations.push({evidenceId:entry.evidenceId,source:entry.source,method:"deterministic",version:"2",
        qualifier:"reported",key:field.key,value,unit:field.unit,scope:field.scope,locator:row.locator});
    }
    if (!result.observations.length) diagnostics.add("no-supported-observations");
    result.diagnostics = [...diagnostics];
    return result;
  }
};
export function extractEvidence(ledger: RawEvidenceLedger, extractor: EvidenceExtractor = deterministicEvidenceExtractor) {
  const entries = ledger.map(entry => extractor.extract(entry));
  return {status:ledger.some(entry=>entry.contentStatus==="supplied") ? "attempted" as const : "not-supplied" as const,
    observationCount:entries.reduce((sum,e)=>sum+e.observations.length,0),
    suppliedEntryCount:ledger.filter(e=>e.contentStatus==="supplied").length,
    usableEntryCount:entries.filter(e=>e.observations.length>0).length,
    zeroObservationEntryCount:entries.filter(e=>!e.observations.length&&!e.diagnostics.includes("omitted")).length,
    zeroObservationDiagnostics:Object.fromEntries([...new Set(entries.filter(e=>!e.observations.length&&!e.diagnostics.includes("omitted")).flatMap(e=>e.diagnostics))].map(d=>[d,entries.filter(e=>!e.observations.length&&e.diagnostics.includes(d)).length])),
    entries, marketCoverage:"unknown" as const, rankingEffect:"none" as const};
}
