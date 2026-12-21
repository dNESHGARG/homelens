import type { z } from "zod";
import type { sourceSchema } from "../../application/src/sourced-evidence.ts";

/** Reusable address lookup contract, independent of schools or map vendors. */
export type Coordinate={latitude:number;longitude:number};
export type EvidenceSource=z.infer<typeof sourceSchema>;
export type GeocodeQuery={address:string;streetAddress:string;city:string;state:string};
export type ExactGeocode=Coordinate & {match:"exact";source:EvidenceSource};
export interface Geocoder {
  id:string;
  geocode(query:GeocodeQuery,checkedAt:string):Promise<ExactGeocode|null>;
}
export function validCoordinate(p:Coordinate){
  return Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180;
}
