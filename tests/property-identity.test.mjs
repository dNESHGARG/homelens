import test from "node:test";
import assert from "node:assert/strict";
import {resolvePropertyIdentity} from "../packages/application/src/property-identity.ts";
import {extractEvidence} from "../packages/application/src/evidence-extractor.ts";
import {appendRawEvidence} from "../packages/application/src/raw-evidence.ts";
import {submitHomeSearch,refineHomeWorkspace,getHomeWorkspace} from "../packages/application/src/home-workspace.ts";
const time="2026-12-18T19:00:00Z";
const property=(i,address="12 Synthetic Road",identity={propertyScope:"single-home"})=>({address,city:"Test City",state:"CA",source:{publisher:"Synthetic "+i,recordId:"record-"+i,observedAt:time,url:"https://example.org/"+i},bedrooms:3,identity});
const raw=(p,id,content)=>({evidenceId:id,source:p.source,mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true,contentStatus:"supplied",content});
const resolve=(p,e=[])=>resolvePropertyIdentity(p,extractEvidence(appendRawEvidence([],e)).entries);
const group=(r,p)=>r.records.find(x=>x.sourceRecordId===JSON.stringify([p.source.publisher,p.source.recordId])).propertyId;
test("nine compatible explicitly scoped records become one reported property, with distinct source identities and listing events",()=>{
 const p=Array.from({length:9},(_,i)=>property(i,i%2?"12 Synthetic Rd":"12 Synthetic Road"));
 const e=p.map((v,i)=>raw(v,"e"+i,"MLS namespace: TEST\nMLS ID: "+(i===0?"historical":"current")+"\nListing status: "+(i===0?"Sold":"For sale")+"\nEffective date: "+(i===0?"2020":"2026")));
 const r=resolve(p,e);
 assert.equal(r.sourceRecordCount,9);assert.equal(r.resolvedGroupCount,1);assert.equal(r.groups[0].sourceRecordIds.length,9);
 assert.equal(r.listingEvents.length,2);assert.equal(r.uniqueHomeCount,null);
 assert.equal(r.listingEvents.reduce((n,l)=>n+l.references.length,0),9);
 assert.deepEqual(r.listingEvents.flatMap(l=>l.references.flatMap(x=>x.effectiveDates)).sort(),["2020",...Array(8).fill("2026")]);
 assert.equal(group(resolve(p.slice(0,2),e.slice(0,2)),p[0]),group(r,p[0]));
});
test("unit suffix normalization preserves unit labels and never merges unknown or distinct units",()=>{
 const p=[property(0,"12 Synthetic Rd Apt 1",{}),property(1,"12 Synthetic Road #1",{}),property(2,"12 Synthetic Road Unit 01",{}),property(3,"12 Synthetic Road",{}),property(4,"12 Synthetic Road Unit 2",{})];
 const r=resolve(p);
 assert.equal(group(r,p[0]),group(r,p[1]));
 for(const v of p.slice(2))assert.notEqual(group(r,v),group(r,p[0]));
 assert.equal(r.unresolvedRecordCount,1);assert.equal(r.resolvedGroupCount,3);
 assert.equal(r.possibleLinks.length,4);
 assert.ok(r.possibleLinks.every(link=>link.sourceRecordIds.includes(JSON.stringify([p[3].source.publisher,p[3].source.recordId]))));
});
test("conflicting parcel, location or scope prevents joining otherwise compatible records",()=>{
 const p=[property(0,"12 Synthetic Rd",{propertyScope:"single-home",parcel:{namespace:"COUNTY",id:"A"}}),property(1,"12 Synthetic Rd",{propertyScope:"single-home",parcel:{namespace:"COUNTY",id:"B"}}),property(2)];
 assert.equal(resolve(p).unresolvedRecordCount,3);
 const q=[property(0),property(1)];
 q[0].dossier={claims:[],coordinates:{latitude:37,longitude:-122,source:q[0].source}};
 q[1].dossier={claims:[],coordinates:{latitude:38,longitude:-122,source:q[1].source}};
 assert.equal(resolve(q).unresolvedRecordCount,2);
 const mixed=[property(0,"12 Synthetic Rd Apt A",{propertyScope:"single-home"}),property(1,"12 Synthetic Rd",{propertyScope:"proposed-construction"})];
 assert.equal(resolve(mixed).unresolvedRecordCount,2);
});
test("raw exact source-linked scope and MLS ID; unlinked or URL-conflicting evidence stays separate",()=>{
 const p=[property(0,"12 Synthetic Rd",{}),property(1,"12 Synthetic Rd",{})];
 const e=p.map((v,i)=>raw(v,"e"+i,"Property scope: single-home\nMLS namespace: TEST\nMLS ID: 12"));
 const orphan=raw(property(9),"orphan","Property scope: single-home");
 const wrong={...raw(p[0],"wrong","Unit ID: B"),source:{...p[0].source,url:"https://example.org/wrong"}};
 const r=resolve(p,[...e,orphan,wrong]);
 assert.equal(r.resolvedGroupCount,1);assert.equal(r.listingEvents.length,1);
 assert.deepEqual(r.unlinkedEvidenceIds,["orphan","wrong"]);
});
test("same bare listing IDs across namespaces, distinct properties, transactions or explicit event IDs do not merge",()=>{
 const p=[property(0),property(1,"14 Synthetic Rd")];
 const mk=(p,id,namespace,status,eventId="")=>raw(p,id,"MLS namespace: "+namespace+"\nMLS ID: 123\nListing status: "+status+(eventId?"\nListing event ID: "+eventId:""));
 assert.equal(resolve(p,[mk(p[0],"a","ONE","For sale"),mk(p[1],"b","TWO","For sale")]).listingConflicts.length,0);
 const collision=resolve(p,[mk(p[0],"a","ONE","For sale"),mk(p[1],"b","ONE","For sale")]);
 assert.equal(collision.listingConflicts[0].reason,"incompatible-or-unresolved-property");
 const q=[property(0),property(1)];
 assert.equal(resolve(q,[mk(q[0],"a","ONE","For sale"),mk(q[1],"b","ONE","For rent")]).listingConflicts[0].reason,"conflicting-transaction");
 assert.equal(resolve(q,[mk(q[0],"a","ONE","For sale","event1"),mk(q[1],"b","ONE","For sale","event2")]).listingConflicts[0].reason,"conflicting-explicit-event-identifiers");
});
test("workspace append changes identity projection atomically, not ranking or discovery record counts",()=>{
 const p=[property(0,"12 Synthetic Rd",{}),property(1,"12 Synthetic Rd",{})];
 const initial=submitHomeSearch({properties:p,reviewedAt:time,criteria:[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 beds",target:"3",importance:"must"}]}).structuredContent;
 assert.equal(initial.identityResolution.unresolvedRecordCount,2);
 const next=refineHomeWorkspace({sessionId:initial.workspace.sessionId,expectedRevision:initial.workspace.revision,operations:[{type:"append-raw-evidence",entries:p.map((v,i)=>raw(v,"e"+i,"Property scope: single-home"))}]}).structuredContent;
 assert.equal(next.identityResolution.resolvedGroupCount,1);
 assert.equal(next.workspace.revision,initial.workspace.revision+1);
 assert.deepEqual(next.results,initial.results);assert.deepEqual(next.discoveryReceipt,initial.discoveryReceipt);
 assert.deepEqual(getHomeWorkspace({sessionId:next.workspace.sessionId}).structuredContent,next);
});
