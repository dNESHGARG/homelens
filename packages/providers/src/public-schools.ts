import {academicEvidence,type CaliforniaAcademics} from "./california-school-academics.ts";
import {createCensusGeocoder} from "./census-geocoder.ts";
import {createNcesSchoolDirectory} from "./nces-school-directory.ts";
import {createSchoolLookup,type SchoolAcademicProvider,type SchoolProvider} from "./school-lookup.ts";
export type {SchoolTask,SchoolResult,SchoolProvider} from "./school-lookup.ts";

/** Existing free-provider composition; new adapters plug into the same ports. */
export function createPublicSchoolProvider(fetcher:typeof fetch=fetch,clock=()=>new Date().toISOString(),academics?:CaliforniaAcademics):SchoolProvider{
  const academicProviders:SchoolAcademicProvider[]=academics?[{id:"cde",async lookup(schools){
    return schools.flatMap(s=>s.identity?.namespace==="nces"?[{key:s.key,academicPerformance:academicEvidence(academics,s.identity.id)}]:[]);
  }}]:[];
  return createSchoolLookup({geocoders:[createCensusGeocoder(fetcher)],directories:[createNcesSchoolDirectory(fetcher)],academicProviders,clock});
}
