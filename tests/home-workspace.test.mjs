import test from "node:test";
import assert from "node:assert/strict";
import { VERSION } from "../apps/mcp-server/src/workspace-receipt.ts";
import { submitDiscoveredHomes, startHomeWorkspace, getHomeWorkspace, refineHomeWorkspace } from "../packages/application/src/home-workspace.ts";

const timestamp = "2026-12-17T19:00:00.000Z";
const property = (id, squareFeet, bathrooms) => ({
  address: id + " Example Avenue", city: "Oakland", state: "CA",
  source: { url: "https://example.org/property/" + id, publisher: "Source registry",
    recordId: id, observedAt: timestamp },
  bedrooms: 3, garageSpaces: 2, squareFeet,
  ...(bathrooms === undefined ? {} : { bathrooms })
});
const numeric = (id, field, threshold, importance) => ({
  id, userText: id, target: String(threshold), field, threshold,
  comparison: "at-least", importance
});
const original = () => ({
  properties: [property("Harbor", 3049, 3), property("Girvin", 2571, 4), property("Terra", 1594)],
  criteria: [
    numeric("bedrooms", "bedrooms", 3, "must"),
    numeric("bathrooms", "bathrooms", 3, "must"),
    numeric("area", "squareFeet", 2000, "must"),
    numeric("garage", "garageSpaces", 2, "prefer")
  ],
  reviewedAt: timestamp
});
function revise(session, operations) {
  return refineHomeWorkspace({
    sessionId: session.workspace.sessionId,
    expectedRevision: session.workspace.revision, operations
  }).structuredContent;
}
function status(session, name) {
  return session.results.find(r => r.decision.property.address.startsWith(name)).eligibility;
}

test("conversational follow-ups preserve prior changes and original source identities", () => {
  const input = original();
  const sourcePacket = structuredClone(input.properties);
  let s = startHomeWorkspace(input).structuredContent;
  assert.equal(s.workspace.revision, 1);
  s = revise(s, [{type: "set-importance", criterionId: "garage", importance: "must"}]);
  s = revise(s, [{type: "set-importance", criterionId: "area", importance: "prefer"}]);
  assert.equal(status(s,"Terra"),"needs-verification");
  s = revise(s, [{type:"add", criterion:{
    id:"patio", userText:"Patio", target:"Has a patio",
    importance:"prefer", field:"qualitative", comparison:"requires-verification"
  }}]);
  assert.equal(s.results[0].decision.criteria.find(c=>c.criterion.id==="patio").status,"unknown");
  s = revise(s, [{type:"set-importance",criterionId:"patio", importance:"must"}]);
  assert.ok(s.results.every(r=>r.eligibility==="needs-verification"));
  s = revise(s, [{type:"add",criterion:{
    id:"west-garden",userText:"West-facing garden",target:"Garden faces west",
    importance:"prefer",field:"qualitative",comparison:"requires-verification"
  }}]);
  assert.equal(s.workspace.revision,6);
  assert.deepEqual(s.properties,sourcePacket);
  assert.deepEqual(s.criteria.map(c=>[c.id,c.importance]), [
    ["bedrooms","must"],["bathrooms","must"],["area","prefer"],["garage","must"],
    ["patio","must"],["west-garden","prefer"]
  ]);
  assert.ok(s.evidenceGaps.some(g=>g.criterionId==="patio" && g.importance==="must"));
  assert.equal(s.evidenceGaps[0].importance,"must");
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,6);
});

test("stale revisions fail and do not overwrite later priorities", () => {
  const session = startHomeWorkspace(original()).structuredContent;
  const updated = revise(session,[{type:"set-importance",criterionId:"garage",importance:"must"}]);
  assert.throws(()=>refineHomeWorkspace({
    sessionId:session.workspace.sessionId, expectedRevision:session.workspace.revision,
    operations:[{type:"set-importance",criterionId:"garage",importance:"open"}]
  }),/STALE_WORKSPACE_REVISION/);
  const fetched=getHomeWorkspace({sessionId:session.workspace.sessionId}).structuredContent;
  assert.equal(fetched.workspace.revision,updated.workspace.revision);
  assert.equal(fetched.criteria.find(c=>c.id==="garage").importance,"must");
});

test("invalid batched operations are atomic and never silently drop criteria", () => {
  const session=startHomeWorkspace(original()).structuredContent;
  assert.throws(()=>refineHomeWorkspace({
    sessionId:session.workspace.sessionId,expectedRevision:session.workspace.revision,
    operations:[
      {type:"set-importance",criterionId:"area",importance:"prefer"},
      {type:"remove",criterionId:"nonexistent"}
    ]
  }),/Unknown criterion/);
  const fetched=getHomeWorkspace({sessionId:session.workspace.sessionId}).structuredContent;
  assert.equal(fetched.workspace.revision,1);
  assert.equal(fetched.criteria.find(c=>c.id==="area").importance,"must");
});

test("required qualitative evidence remains unknown, never fabricated",()=>{
  const session=startHomeWorkspace(original()).structuredContent;
  const updated=revise(session,[{type:"add",criterion:{
    id:"patio",userText:"Patio",target:"Has a patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  }}]);
  assert.ok(updated.results.every(r =>
    r.decision.criteria.find(c=>c.criterion.id==="patio").status==="unknown"));
  assert.equal(status(updated,"Harbor"),"needs-verification");
  assert.equal(status(updated,"Girvin"),"needs-verification");
  assert.equal(status(updated,"Terra"),"known-mismatch");
  assert.ok(updated.evidenceGaps.some(g=>g.criterionId==="patio"));
});

test("lossless dossier keeps every attributed observation through conversational refinements", () => {
  const input = original();
  const claimSource = {
    url: "https://example.org/properties/Harbor/details",
    publisher: "Property inventory",
    recordId: "Harbor-details",
    observedAt: timestamp
  };
  input.properties[0].dossier = {
    summary: "Historic property with a large garden; condition deserves review.",
    coordinates: { latitude: 37.81, longitude: -122.22, source: claimSource },
    claims: [
      { key: "askingPrice", label: "Asking price", value: 850000, units: "USD", category: "price", source: claimSource },
      { key: "listingStatus", label: "Status", value: "pending", category: "market", source: claimSource },
      { key: "lotArea", label: "Lot size", value: 7500, units: "sq ft", category: "physical", source: claimSource },
      { key: "yearBuilt", label: "Built", value: 1927, category: "physical", source: claimSource },
      { key: "condition", label: "Condition", value: "Needs renovation", category: "condition", source: claimSource },
      { key: "neighborhood", label: "Neighborhood", value: "Oakland Hills", category: "neighborhood", source: claimSource },
      { key: "parking", label: "Driveway parking", value: 2, units: "spaces", category: "feature", source: claimSource }
    ]
  };
  const initial = startHomeWorkspace(input).structuredContent;
  assert.equal(initial.properties[0].dossier.claims.length, 7);
  let changed = revise(initial, [{type:"set-importance",criterionId:"garage",importance:"must"}]);
  changed = revise(changed, [{type:"add",criterion:{
    id:"patio",userText:"Patio",target:"Patio exists",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  }}]);
  const originalDossier = initial.properties.find(p=>p.source.recordId==="Harbor").dossier;
  const retained = changed.properties.find(p=>p.source.recordId==="Harbor");
  assert.deepEqual(retained.dossier, originalDossier);
  assert.equal(changed.results.length, 3);
  assert.equal(changed.results.find(r=>r.source.recordId==="Harbor").eligibility,"needs-verification");
  const reread = getHomeWorkspace({sessionId:changed.workspace.sessionId}).structuredContent;
  assert.deepEqual(reread.properties.find(p=>p.source.recordId==="Harbor").dossier, originalDossier);
});

test("lossless dossier rejects unattributed or insecure claims rather than silently removing them", () => {
  const input = original();
  input.properties[0].dossier = {
    claims: [{key:"price",label:"Price",value:850000,category:"price",source:{
      url:"http://example.org/not-secure",publisher:"Example",recordId:"price-1",observedAt:timestamp
    }}]
  };
  assert.throws(() => startHomeWorkspace(input));
  input.properties[0].dossier.claims[0].source.url = "https://example.org/secure";
  delete input.properties[0].dossier.claims[0].source.recordId;
  assert.throws(() => startHomeWorkspace(input));
});

test("discovery manifest tracks omission and individual lost fields through reranking", () => {
  const input = original();
  const selected = input.properties[0];
  selected.dossier = {claims:[{
    key:"askingPrice", label:"Asking price", value:850000, units:"USD",
    category:"price", source:selected.source
  }]};
  input.discoveryAudit = {candidates:[
    { address:selected.address, publisher:selected.source.publisher, recordId:selected.source.recordId,
      discoveredFields:["address","bedrooms","bathrooms","squareFeet","garageSpaces","askingPrice","condition"] },
    { address:input.properties[1].address, publisher:input.properties[1].source.publisher,
      recordId:input.properties[1].source.recordId, discoveredFields:["address","bedrooms"] },
    { address:input.properties[2].address, publisher:input.properties[2].source.publisher,
      recordId:input.properties[2].source.recordId, discoveredFields:["address","bedrooms"] },
    { address:"Other Discovered Home",publisher:"Source registry",recordId:"discovered-4",
      discoveredFields:["address","yearBuilt"],
      omittedReason:"Source did not report bathrooms" }
  ]};
  const initial = startHomeWorkspace(input).structuredContent;
  assert.equal(initial.discoveryAudit.discovered,4);
  assert.equal(initial.discoveryAudit.transmitted,3);
  assert.equal(initial.discoveryAudit.retained,3);
  assert.equal(initial.discoveryAudit.omitted,1);
  const harbor = initial.discoveryAudit.candidates.find(x=>x.identity==="Source registry:Harbor");
  assert.ok(harbor.retainedFields.includes("askingPrice"));
  assert.deepEqual(harbor.missingFields,["condition"]);
  const omitted = initial.discoveryAudit.candidates.find(x=>x.identity==="Source registry:discovered-4");
  assert.equal(omitted.disposition,"omitted");
  assert.match(omitted.reason,/bathrooms/);
  const refined = revise(initial,[{type:"set-importance",criterionId:"garage",importance:"must"}]);
  assert.deepEqual(refined.discoveryAudit,initial.discoveryAudit);
});
test("without discovery manifest, HomeLens reports unknown discovered/omitted totals",()=>{
  const output = startHomeWorkspace(original()).structuredContent.discoveryAudit;
  assert.equal(output.status,"not-provided");
  assert.equal(output.discovered,null);
  assert.equal(output.omitted,null);
  assert.equal(output.retained,3);
});

test("buy/rent/both intent is versioned and preserved across requirements", () => {
  const sourceInput = {...original(), transactionIntent:"both", transactionIntentConfirmedByUser:true};
  let current = startHomeWorkspace(sourceInput).structuredContent;
  assert.equal(current.transactionIntent,"both");
  assert.equal(current.workspace.revision,1);
  current = revise(current,[{type:"set-transaction",transactionIntent:"rent"}]);
  assert.equal(current.transactionIntent,"rent");
  assert.equal(current.workspace.revision,2);
  current = revise(current,[{type:"set-importance",criterionId:"garage",importance:"must"}]);
  assert.equal(current.transactionIntent,"rent");
  current = revise(current,[{type:"set-transaction",transactionIntent:"both"}]);
  assert.equal(current.transactionIntent,"both");
  assert.equal(current.criteria.find(c=>c.id==="garage").importance,"must");
  assert.deepEqual(current.properties,sourceInput.properties);
  const reread = getHomeWorkspace({sessionId:current.workspace.sessionId}).structuredContent;
  assert.equal(reread.transactionIntent,"both");
});
test("unspecified transaction intent defaults to Buy view without discarding candidates",()=>{
  const workspace = startHomeWorkspace(original()).structuredContent;
  assert.equal(workspace.transactionIntent,"buy");
  assert.equal(workspace.properties.length,3);
});

test("mixed transaction records retain purchase and monthly rent separately across refinements", () => {
  const source = original();
  source.transactionIntent = "both";
  source.transactionIntentConfirmedByUser = true;
  const record = source.properties[0];
  record.dossier = {
    summary: "The seller also advertises a monthly rental option.",
    claims: [
      {key:"askingPrice",label:"Asking price",value:925000,units:"USD",
        category:"price",source:record.source},
      {key:"monthlyRent",label:"Monthly rent",value:9950,units:"USD",
        category:"rental",source:record.source},
      {key:"listingStatus",label:"Listing status",value:"For sale or rent",
        category:"market",source:record.source},
      {key:"garageType",label:"Garage type",value:"Attached, enclosed",
        category:"feature",source:record.source}
    ]
  };
  let current = startHomeWorkspace(source).structuredContent;
  const snapshot = structuredClone(current.properties);
  assert.equal(current.transactionIntent,"both");
  assert.equal(current.properties[0].dossier.claims.filter(c =>
    c.key==="askingPrice" || c.key==="monthlyRent").length,2);
  current = revise(current,[{type:"set-transaction",transactionIntent:"rent"}]);
  assert.deepEqual(current.properties,snapshot);
  current = revise(current,[{type:"set-transaction",transactionIntent:"buy"}]);
  assert.deepEqual(current.properties,snapshot);
  current = revise(current,[{type:"set-transaction",transactionIntent:"both"}]);
  assert.deepEqual(current.properties,snapshot);
  assert.equal(current.transactionIntent,"both");
});
test("eligibility ranking retains excluded candidates and explains their mismatches", () => {
  const source = original();
  const output = startHomeWorkspace(source).structuredContent;
  assert.equal(output.results.length,3);
  assert.equal(output.results[0].eligibility,"eligible");
  assert.equal(output.results[1].eligibility,"eligible");
  const mismatched = output.results.find(r =>
    r.decision.property.address.startsWith("Terra"));
  assert.equal(mismatched.eligibility,"known-mismatch");
  assert.ok(mismatched.decision.criteria.some(c =>
    c.criterion.id==="area" && c.status==="contradicted"));
  assert.equal(output.discoveryAudit.retained,3);
});

test("HL-012B proposes at most three prioritized evidence investigations without browsing", () => {
  const input = original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Has a patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  });
  let session = startHomeWorkspace(input).structuredContent;
  assert.ok(session.investigationPlan.length > 0);
  assert.ok(session.investigationPlan.length <= 3);
  assert.ok(session.investigationPlan.every(x=>x.automaticLookupPerformed===false));
  assert.ok(session.investigationPlan.some(x=>x.requirement==="Patio"));
  assert.ok(session.investigationPlan.every(x=>!x.propertyAddress.startsWith("Terra")));
  assert.equal(session.investigationLedger.filter(x=>x.criterionId==="patio").length,3);
  assert.equal(status(session,"Harbor"),"needs-verification");
});
test("HL-012B accepts attributed source claims without inventing patio verification", () => {
  const input = original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Has a patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  });
  const session = startHomeWorkspace(input).structuredContent;
  const originalRecord = structuredClone(session.properties[0]);
  const claim = {
    key:"patio",label:"Patio mentioned",value:"Patio pictured in public listing",
    category:"feature",qualifier:"reported",source:{
      url:"https://example.org/patio-report",publisher:"Public source",recordId:"patio-1",
      observedAt:timestamp
    }
  };
  const updated = revise(session,[{
    type:"attach-evidence",propertyPublisher:"Source registry",
    propertySourceId:"Harbor",claim
  }]);
  assert.equal(updated.workspace.revision,2);
  assert.equal(status(updated,"Harbor"),"needs-verification");
  assert.deepEqual(updated.properties[0].dossier.claims,[claim]);
  assert.equal(updated.properties[0].squareFeet,originalRecord.squareFeet);
  assert.equal(updated.investigationPlan.some(x=>
    x.propertySourceId==="Harbor" && x.criterionId==="patio"),true);
  assert.ok(updated.investigationPlan.some(x =>
    x.propertySourceId==="Harbor" &&
    x.reason.includes("Source-reported")));
  assert.ok(updated.investigationLedger.some(x=>
    x.propertySourceId==="Harbor" && x.criterionId==="patio" &&
    x.stillUnverified && x.evidenceCollected.length===1));
  assert.throws(()=>revise(updated,[{
    type:"attach-evidence",propertyPublisher:"Source registry",
    propertySourceId:"Harbor",claim
  }]),/Duplicate evidence/);
  const reread=getHomeWorkspace({sessionId:updated.workspace.sessionId}).structuredContent;
  assert.equal(reread.workspace.revision,2);
  assert.deepEqual(reread.properties[0].dossier.claims,[claim]);
});
test("HL-012B rejects unattributed, unrelated and stale investigation claims atomically", () => {
  const session = startHomeWorkspace(original()).structuredContent;
  const claim = {
    key:"patio",label:"Patio",value:true,category:"feature",
    source:{url:"https://example.org/patio",publisher:"Public source",
      recordId:"patio-2",observedAt:timestamp}
  };
  assert.throws(()=>revise(session,[{
    type:"attach-evidence",propertyPublisher:"Unknown publisher",
    propertySourceId:"Harbor",claim
  }]),/Unknown property/);
  assert.throws(()=>revise(session,[{
    type:"attach-evidence",propertyPublisher:"Source registry",
    propertySourceId:"Harbor",claim:{...claim,source:{...claim.source,url:"http://unsafe.example.org"}} 
  }]));
  assert.equal(getHomeWorkspace({sessionId:session.workspace.sessionId})
    .structuredContent.workspace.revision,1);
  const updated = revise(session,[{
    type:"attach-evidence",propertyPublisher:"Source registry",
    propertySourceId:"Harbor",claim
  }]);
  assert.throws(()=>revise(session,[{
    type:"attach-evidence",propertyPublisher:"Source registry",
    propertySourceId:"Girvin",claim
  }]),/STALE_WORKSPACE_REVISION/);
  assert.deepEqual(updated.properties[1].dossier,undefined);
});

test("HL-012B records inconclusive source research once without wasting later lookups", () => {
  const input=original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Has a patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  });
  const session=startHomeWorkspace(input).structuredContent;
  const planned=session.investigationPlan.find(x=>x.criterionId==="patio");
  assert.ok(planned);
  const operation={
    type:"record-investigation-attempt",propertyPublisher:planned.propertyPublisher,
    propertySourceId:planned.propertySourceId,criterionId:"patio",outcome:"not-found"
  };
  const updated=revise(session,[operation]);
  assert.equal(updated.workspace.revision,2);
  assert.equal(updated.investigationAttempts.length,1);
  assert.equal(updated.investigationAttempts[0].outcome,"not-found");
  assert.equal(updated.investigationPlan.some(x=>
    x.criterionId==="patio" &&
    x.propertySourceId===planned.propertySourceId),false);
  assert.equal(status(updated,"Harbor"),"needs-verification");
  assert.deepEqual(updated.properties,session.properties);
  assert.throws(()=>revise(updated,[operation]),/already recorded/);
  const reread=getHomeWorkspace({sessionId:updated.workspace.sessionId}).structuredContent;
  assert.deepEqual(reread.investigationAttempts,updated.investigationAttempts);
});
test("HL-012B rejects invalid investigation batches without changing prior state",()=>{
  const initial=startHomeWorkspace(original()).structuredContent;
  const failure=[{
    type:"record-investigation-attempt",propertyPublisher:"Source registry",
    propertySourceId:"Harbor",criterionId:"nonexistent",outcome:"not-found"
  }];
  assert.throws(()=>revise(initial,failure),/Unknown property or criterion/);
  assert.equal(getHomeWorkspace({sessionId:initial.workspace.sessionId})
    .structuredContent.workspace.revision,1);
});

test("source-reported patios remain unresolved across multiple candidates, never false confirmed",()=>{
  const input=original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Patio must be present",
    importance:"must",field:"qualitative",comparison:"requires-verification"
  });
  for(const p of input.properties) {
    p.dossier={claims:[{
      key:"patio",label:"Patio",value:"Patio",
      category:"feature",qualifier:"reported",
      source:{url:"https://example.org/patio/"+p.source.recordId,
        publisher:"Listing source",recordId:p.source.recordId,observedAt:timestamp}
    }]};
  }
  const session=startHomeWorkspace(input).structuredContent;
  assert.equal(session.investigationPlan.length,2);
  assert.equal(session.investigationLedger.filter(x=>
    x.criterionId==="patio" && x.evidenceCollected.length===1).length,3);
  assert.equal(status(session,"Harbor"),"needs-verification");
  assert.equal(status(session,"Girvin"),"needs-verification");
  assert.equal(status(session,"Terra"),"known-mismatch");
  assert.ok(session.investigationPlan.every(x=>
    x.reason.includes("Source-reported")));
});

test("HL-012B preserves contradictory square footage and marks must-have unresolved",()=>{
  const input=original();
  const home=input.properties[0];
  home.squareFeet=2300;
  home.dossier={claims:[{
    key:"squareFeet",label:"Living area",value:1628,units:"sq ft",
    category:"physical",qualifier:"historical",
    source:{url:"https://example.org/other-survey",publisher:"Other historical source",
      recordId:"other-record-1",observedAt:timestamp}
  }]};
  const result=startHomeWorkspace(input).structuredContent;
  const ranked=result.results.find(r=>r.decision.property.sourceId==="Harbor");
  const area=ranked.decision.criteria.find(c=>c.criterion.id==="area");
  assert.equal(area.status,"conflicting");
  assert.equal(ranked.eligibility,"needs-verification");
  assert.match(area.explanation,/2300/);
  assert.match(area.explanation,/1628/);
  assert.deepEqual(result.properties[0].dossier,home.dossier);
  assert.ok(result.investigationPlan.some(x=>
    x.propertySourceId==="Harbor" && x.criterionId==="area" &&
    x.reason==="Conflicting source evidence"));
});
test("identical numeric evidence or same-source revisions do not create a false independent conflict",()=>{
  const input=original();
  input.properties[0].dossier={claims:[{
    key:"squareFeet",label:"Living area",value:3049,units:"sq ft",
    category:"physical",source:{url:"https://example.org/second-source",
      publisher:"Independent assessor",recordId:"assessor-1",observedAt:timestamp}
  }]};
  const result=startHomeWorkspace(input).structuredContent;
  const ranked=result.results.find(r=>r.decision.property.sourceId==="Harbor");
  assert.equal(ranked.decision.criteria.find(c=>c.criterion.id==="area").status,"verified");
  assert.equal(ranked.eligibility,"eligible");
});

test("HL-012B keeps off-market and sold records in physical ranking and audit",()=>{
  const input=original();
  input.discoveryAudit={candidates:input.properties.map(p=>({
    address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,
    discoveredFields:["bedrooms","squareFeet","listingStatus"]
  }))};
  input.properties[0].dossier={claims:[{
    key:"listingStatus",label:"Market status",value:"Off market",
    category:"market",source:input.properties[0].source,qualifier:"reported"
  }]};
  input.properties[1].dossier={claims:[{
    key:"listingStatus",label:"Market status",value:"Sold",
    category:"market",source:input.properties[1].source,qualifier:"reported"
  }]};
  const session=startHomeWorkspace(input).structuredContent;
  assert.equal(session.properties.length,3);
  assert.equal(session.results.length,3);
  assert.equal(status(session,"Harbor"),"eligible");
  assert.equal(status(session,"Girvin"),"eligible");
  assert.equal(session.discoveryAudit.retained,3);
  assert.equal(session.discoveryAudit.omitted,0);
  assert.deepEqual(session.properties[0].dossier,input.properties[0].dossier);
  assert.deepEqual(session.properties[1].dossier,input.properties[1].dossier);
});

test("HL-012B discovery audit recognizes source and dossier containers without fake missing fields",()=>{
  const input=original();
  input.properties[0].dossier={claims:[{
    key:"patio",label:"Patio",value:"Listing mentions patio",
    category:"feature",source:input.properties[0].source
  }]};
  input.discoveryAudit={candidates:[
    {address:input.properties[0].address,publisher:"Source registry",recordId:"Harbor",
      discoveredFields:["source","dossier","patio","bedrooms","squareFeet","unknownAmenity"]},
    ...input.properties.slice(1).map(p=>({
      address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,
      discoveredFields:["source","bedrooms","squareFeet"]
    }))
  ]};
  const output=startHomeWorkspace(input).structuredContent;
  const harbor=output.discoveryAudit.candidates.find(c=>c.identity==="Source registry:Harbor");
  assert.deepEqual(harbor.missingFields,["unknownAmenity"]);
  assert.ok(harbor.retainedFields.includes("source"));
  assert.ok(harbor.retainedFields.includes("dossier"));
  assert.ok(harbor.retainedFields.includes("patio"));
  assert.equal(output.discoveryAudit.retained,3);
});
test("HL-012B distinguishes actual missing dossier from preserved source on a property",()=>{
  const input=original();
  input.discoveryAudit={candidates:input.properties.map(p=>({
    address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,
    discoveredFields:["source","dossier"]
  }))};
  const result=startHomeWorkspace(input).structuredContent;
  assert.ok(result.discoveryAudit.candidates.every(c=>
    c.retainedFields.includes("source") && c.missingFields.length===1 &&
    c.missingFields[0]==="dossier"));
});

test("HL-012B distinguishes publisher count from independent physical verification",()=>{
  const input=original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Patio required",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  });
  const primary=input.properties[0].source;
  input.properties[0].dossier={claims:[
    {key:"patio",label:"Patio",value:"Private patio",category:"feature",
      source:primary},
    {key:"patio",label:"Patio",value:"Outdoor patio",category:"feature",
      source:{...primary,url:"https://example.org/second-listing",
        publisher:"Another brokerage",recordId:"secondary-patio"}}
  ]};
  input.properties[1].dossier={claims:[{
    key:"patio",label:"Patio",value:"Back patio",category:"feature",
    source:input.properties[1].source
  }]};
  const result=startHomeWorkspace(input).structuredContent;
  const multi=result.sourceCorroboration.find(x=>x.propertySourceId==="Harbor");
  const single=result.sourceCorroboration.find(x=>x.propertySourceId==="Girvin");
  assert.equal(multi.reportedClaims,2);
  assert.equal(multi.distinctPublishers,2);
  assert.equal(multi.level,"multiple-publishers");
  assert.equal(multi.independentlyVerified,false);
  assert.match(multi.qualification,/syndicated/);
  assert.equal(single.level,"single-publisher");
  assert.equal(single.independentlyVerified,false);
  assert.equal(status(result,"Harbor"),"needs-verification");
  assert.equal(status(result,"Girvin"),"needs-verification");
  assert.equal(result.investigationPlan.some(x=>x.propertySourceId==="Harbor" && x.criterionId==="patio"),true);
});
test("HL-012B does not inflate corroboration by counting multiple URLs of one publisher",()=>{
  const input=original();
  input.criteria.push({
    id:"patio",userText:"Patio",target:"Patio required",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  });
  const primary=input.properties[0].source;
  input.properties[0].dossier={claims:[
    {key:"patio",label:"Patio",value:"Patio",category:"feature",source:primary},
    {key:"patio",label:"Patio",value:"Garden patio",category:"feature",
      source:{...primary,url:"https://example.org/alternate",recordId:"alternate"}}
  ]};
  const result=startHomeWorkspace(input).structuredContent;
  const report=result.sourceCorroboration.find(x=>x.propertySourceId==="Harbor");
  assert.equal(report.reportedClaims,2);
  assert.equal(report.distinctPublishers,1);
  assert.equal(report.distinctUrls,2);
  assert.equal(report.independentlyVerified,false);
});

test("HL-013 defaults generic request to Buy but preserves explicit Buy/Rent/Both",()=>{
  const input=original();
  const implicit=startHomeWorkspace({...input,transactionIntent:"buy"}).structuredContent;
  assert.equal(implicit.transactionIntent,"buy");
  const explicitlyBuying=startHomeWorkspace({
    ...input,transactionIntent:"buy",transactionIntentConfirmedByUser:true
  }).structuredContent;
  assert.equal(explicitlyBuying.transactionIntent,"buy");
  const explicitlyRenting=startHomeWorkspace({
    ...input,transactionIntent:"rent",transactionIntentConfirmedByUser:true
  }).structuredContent;
  assert.equal(explicitlyRenting.transactionIntent,"rent");
  const explicitlyBoth=startHomeWorkspace({
    ...input,transactionIntent:"both",transactionIntentConfirmedByUser:true
  }).structuredContent;
  assert.equal(explicitlyBoth.transactionIntent,"both");
  const unconfirmedRent=startHomeWorkspace({
    ...input,transactionIntent:"rent"
  }).structuredContent;
  assert.equal(unconfirmedRent.transactionIntent,"buy");
  const updated=revise(implicit,[{type:"set-transaction",transactionIntent:"rent"}]);
  assert.equal(updated.transactionIntent,"rent");
  const reread=getHomeWorkspace({sessionId:updated.workspace.sessionId}).structuredContent;
  assert.equal(reread.transactionIntent,"rent");
});


test("focused follow-up saves new cost evidence without widget metadata; explicit show preserves revision", async () => {
  const { createHomeLensServer } = await import("../apps/mcp-server/src/server.ts");
  const { InMemoryTransport } = await import("@modelcontextprotocol/server");
  const { Client } = await import("@modelcontextprotocol/client");
  const server = createHomeLensServer();
  const client = new Client({name:"follow-up-contract-test", version:"1.0.0"});
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  try {
    await client.connect(clientTransport);
    const {tools} = await client.listTools();
    const byName = new Map(tools.map(tool => [tool.name,tool]));
    for (const name of ["submit_home_search","submit_discovered_homes","get_home_comparison","get_home_workspace","refine_home_workspace"]) {
      assert.ok(byName.has(name));
      assert.equal(byName.get(name)._meta?.ui?.resourceUri, undefined);
      assert.equal(byName.get(name)._meta?.["ui/resourceUri"], undefined);
    }
    assert.equal(byName.has("start_home_workspace"),false);
    assert.equal(byName.has("begin_home_workspace"),false);
    for (const name of ["show_home_workspace"]) {
      assert.equal(byName.get(name)._meta?.ui?.resourceUri, "ui://homelens/search-"+VERSION+".html");
    }
    const initialInput = original();
    initialInput.discoveryPasses = [{id:"broad-mcp",kind:"broad",sourceLabel:"Example",
      outcome:"completed",candidates:initialInput.properties.map(p=>({publisher:p.source.publisher,recordId:p.source.recordId}))}];
    const started = await client.callTool({name:"submit_home_search",arguments:initialInput});
    assert.equal(started.isError, undefined);
    const initial = started.structuredContent;
    assert.ok(started.content[0].text.endsWith(initial.textPresentation.text));
    assert.equal(initial.discoveryReceipt.reportedPassIdentities,3);
    assert.deepEqual(initial.discoveryReceipt.unaccounted,[]);
    const {sessionId,revision} = initial.workspace;
    assert.equal(initial.workspace.phase,"partial");
    const immediatelyAvailable = await client.callTool({name:"show_home_workspace",arguments:{sessionId,presentation:"widget-only"}});
    assert.equal(immediatelyAvailable.structuredContent.kind,"home-widget-bootstrap");
    assert.deepEqual(immediatelyAvailable.structuredContent.workspace,initial.workspace);
    assert.ok(Buffer.byteLength(JSON.stringify({content:immediatelyAvailable.content,structuredContent:immediatelyAvailable.structuredContent}))<2000);
    const widgetRead=await client.callTool({name:"get_home_workspace",arguments:{sessionId,presentation:"widget"}});
    assert.deepEqual(immediatelyAvailable._meta.homeLensWidgetData,widgetRead.structuredContent);
    for(const field of ["properties","results","propertyResults","decisionView","favorites","schoolResearch","criteria"])
      assert.deepEqual(widgetRead.structuredContent[field],initial[field]);
    assert.deepEqual(widgetRead.structuredContent.textPresentation,{inventoryCoverage:initial.textPresentation.inventoryCoverage,preferenceSummary:initial.textPresentation.preferenceSummary,workspaceCapacity:initial.textPresentation.workspaceCapacity,radiusScreenings:initial.textPresentation.radiusScreenings,properties:initial.textPresentation.properties.map(p=>({id:p.id,multiResidenceNotice:p.multiResidenceNotice,researchFindings:p.researchFindings,budgetDifferences:p.budgetDifferences.map(({criterionId,difference,direction,currency,currencyAssumed})=>({criterionId,difference,direction,currency,currencyAssumed}))}))});
    assert.ok(Buffer.byteLength(JSON.stringify(widgetRead))<Buffer.byteLength(JSON.stringify(started)));
    const saved = await client.callTool({name:"refine_home_workspace",arguments:{
      sessionId, expectedRevision:revision, operations:[{
        type:"attach-evidence", propertySourceId:"Harbor", propertyPublisher:"Source registry",
        claim:{key:"hoaFee",label:"Monthly HOA dues",value:0,category:"price",units:"USD",
          qualifier:"reported",source:initial.properties[0].source}
      }]
    }});
    assert.ok(!saved.isError);
    assert.equal(saved.structuredContent.workspace.revision, revision+1);
    assert.deepEqual(saved.structuredContent.criteria,initial.criteria);
    assert.equal(saved.structuredContent.properties.length,initial.properties.length);
    const read = await client.callTool({name:"get_home_workspace",arguments:{sessionId}});
    assert.equal(read.structuredContent.properties[0].dossier.claims[0].value,0);
    const changed = await client.callTool({name:"refine_home_workspace",arguments:{
      sessionId,expectedRevision:revision+1,operations:[
        {type:"set-numeric-threshold",criterionId:"bathrooms",threshold:2,userText:"At least 2 bathrooms",target:"2+"},
        {type:"set-importance",criterionId:"garage",importance:"must"}
      ]
    }});
    assert.ok(!changed.isError);
    assert.equal(changed.structuredContent.workspace.sessionId,sessionId);
    assert.equal(changed.structuredContent.criteria.find(c=>c.id==="bathrooms").threshold,2);
    const restored = await client.callTool({name:"refine_home_workspace",arguments:{
      sessionId,expectedRevision:revision+2,operations:[{type:"restore-original-criteria"},{type:"complete-discovery",limitation:"Only broad pass reported"}]
    }});
    assert.ok(!restored.isError);
    assert.deepEqual(restored.structuredContent.criteria,initial.criteria);
    assert.deepEqual(restored.structuredContent.properties,read.structuredContent.properties);
    const shown = await client.callTool({name:"show_home_workspace",arguments:{sessionId,presentation:"widget-only"}});
    assert.equal(shown.structuredContent.kind,"home-widget-bootstrap");
    assert.deepEqual(shown.structuredContent.workspace,restored.structuredContent.workspace);
    const updatedWidget=await client.callTool({name:"get_home_workspace",arguments:{sessionId,presentation:"widget"}});
    assert.deepEqual(updatedWidget.structuredContent.propertyResults,restored.structuredContent.propertyResults);
    assert.equal(shown.structuredContent.workspace.revision,revision+3);
  } finally {
    await client.close();
    await server.close();
  }
});

test("numeric threshold changes and original criteria restoration keep one workspace and all evidence",()=>{
  const input=original();
  input.properties.push(property("TwoBath",2200,2));
  input.criteria.push({id:"patio",userText:"Patio",target:"Has a patio",importance:"must",field:"qualitative",comparison:"requires-verification"});
  let current=startHomeWorkspace(input).structuredContent;
  const initial=structuredClone(current);
  assert.equal(status(current,"TwoBath"),"known-mismatch");
  current=revise(current,[{type:"set-numeric-threshold",criterionId:"bathrooms",threshold:2,userText:"At least 2 bathrooms",target:"2+"},{type:"set-importance",criterionId:"garage",importance:"must"}]);
  assert.equal(current.workspace.sessionId,initial.workspace.sessionId);
  assert.equal(current.workspace.revision,2);
  assert.equal(status(current,"TwoBath"),"needs-verification");
  assert.equal(current.criteria.find(c=>c.id==="bathrooms").threshold,2);
  assert.equal(current.criteria.find(c=>c.id==="bathrooms").userText,"At least 2 bathrooms");
  assert.deepEqual(current.properties,initial.properties);
  current=revise(current,[{type:"attach-evidence",propertySourceId:"Harbor",propertyPublisher:"Source registry",claim:{key:"hoaFee",label:"Monthly HOA",value:0,category:"price",units:"USD",source:input.properties[0].source}},{type:"record-investigation-attempt",propertySourceId:"Harbor",propertyPublisher:"Source registry",criterionId:"patio",outcome:"not-found"}]);
  const researched=structuredClone(current);
  current=revise(current,[{type:"restore-original-criteria"}]);
  assert.equal(current.workspace.sessionId,initial.workspace.sessionId);
  assert.equal(current.workspace.revision,4);
  assert.deepEqual(current.criteria,initial.criteria);
  assert.deepEqual(current.properties,researched.properties);
  assert.deepEqual(current.investigationAttempts,researched.investigationAttempts);
  assert.equal(status(current,"TwoBath"),"known-mismatch");
  assert.deepEqual(getHomeWorkspace({sessionId:current.workspace.sessionId}).structuredContent,current);
});
test("invalid numeric edit cannot partially mutate criteria or original snapshot",()=>{
  const input=original();
  input.criteria.push({id:"patio",userText:"Patio",target:"Has a patio",importance:"must",field:"qualitative",comparison:"requires-verification"});
  const initial=startHomeWorkspace(input).structuredContent;
  assert.throws(()=>revise(initial,[{type:"set-importance",criterionId:"area",importance:"open"},{type:"set-numeric-threshold",criterionId:"patio",threshold:1,userText:"One patio",target:"1"}]),/qualitative criterion/);
  assert.deepEqual(getHomeWorkspace({sessionId:initial.workspace.sessionId}).structuredContent,initial);
});

test("append discovery preserves a 75-record ledger across threshold changes and restore", () => {
  const input = original();
  const initial = startHomeWorkspace(input).structuredContent;
  const newProperties = Array.from({length: 24}, (_, i) => property("Added" + i, 2200, 2));
  const metadata = Array.from({length: 48}, (_, i) => ({
    address: "Lead" + i + " Example Avenue", publisher: "Source registry", recordId: "Lead" + i,
    sourceUrl: "https://example.org/property/Lead" + i, observedAt: timestamp,
    discoveredFields: ["bathrooms"], omittedReason: "Not yet reviewed"
  }));
  const pass=(id,p,c=[])=>({id,kind:"follow-up",sourceLabel:"Synthetic fixture",outcome:"completed",candidates:[...p.map(v=>v.source),...c].map(({publisher,recordId})=>({publisher,recordId}))});
  let s = revise(initial, [{type: "append-discovery", properties: newProperties.slice(0,12), candidates: metadata,passes:[pass("batch1",newProperties.slice(0,12),metadata)]}]);
  s = revise(s, [{type: "append-discovery", properties: newProperties.slice(12),passes:[pass("batch2",newProperties.slice(12))]}]);
  assert.equal(s.workspace.sessionId, initial.workspace.sessionId);
  assert.equal(s.properties.length, 27);
  assert.equal(s.discoveryAudit.discovered, 75);
  assert.equal(s.discoveryAudit.omitted, 48);
  assert.equal(s.discoveryAudit.status, "incomplete");
  assert.deepEqual(s.properties.slice(0, 3), initial.properties);
  assert.equal(status(s, "Added0"), "known-mismatch");
  s = revise(s, [{type: "set-numeric-threshold", criterionId: "bathrooms", threshold: 2, userText: "2+ bathrooms", target: "2"}]);
  assert.equal(status(s, "Added0"), "eligible");
  s = revise(s, [{type: "restore-original-criteria"}]);
  assert.equal(status(s, "Added0"), "known-mismatch");
  assert.equal(s.discoveryAudit.discovered, 75);
  assert.deepEqual(s.criteria, initial.criteria);
  const lead = property("Lead0", 2200, 3);
  s = revise(s, [{type: "append-discovery", properties: [lead]}]);
  assert.equal(s.properties.length, 28);
  assert.equal(s.discoveryAudit.discovered, 75);
  assert.equal(s.discoveryAudit.omitted, 47);
  assert.equal(s.discoveryAudit.candidates.find(c => c.identity === "Source registry:Lead0").sourceUrl, lead.source.url);
  assert.throws(() => revise(s, [{type: "append-discovery", properties: [lead]}]), /already retained/);
  const overflow=Array.from({length:26},(_,i)=>({address:"Overflow "+i,publisher:"Source registry",recordId:"Overflow "+i}));
  assert.throws(()=>revise(s,[{type:"append-discovery",candidates:overflow,passes:[pass("overflow",[],overflow)]}]),/too big|too_big|capacity|100/i);
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision, s.workspace.revision);
});

test("search pass reconciliation exposes two absent leads and one metadata-only lead, then preserves the revision history", () => {
  const input = original();
  input.criteria.push({id:"patio",userText:"Patio",target:"Has patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"});
  const first = property("NewOne", 2482, 3);
  const second = property("NewTwo", 2076, 3);
  const offMarket = property("KnownLead", 3835, 5);
  const identity = p => ({publisher:p.source.publisher,recordId:p.source.recordId});
  input.discoveryAudit = {candidates:[
    ...input.properties.map(p => ({...identity(p),address:p.address})),
    {...identity(offMarket),address:offMarket.address,omittedReason:"Full details not transferred"}
  ]};
  input.discoveryPasses = [
    {id:"broad",kind:"broad",sourceLabel:"Example source",outcome:"completed",
      candidates:[...input.properties.map(identity),identity(first),identity(offMarket)]},
    {id:"target",kind:"targeted",sourceLabel:"Example source",outcome:"completed",
      candidates:[identity(second),identity(first)]}
  ];
  const started = startHomeWorkspace(input);
  let s = started.structuredContent;
  assert.match(started.content[0].text,/2 not yet saved/);
  assert.equal(s.discoveryReceipt.reportedPassIdentities,6);
  assert.equal(s.discoveryReceipt.metadataOnly,1);
  assert.deepEqual(s.discoveryReceipt.unaccounted.map(x=>x.recordId),["NewOne","NewTwo"]);
  assert.deepEqual(s.discoveryReceipt.unreportedPassKinds,["complementary"]);
  assert.equal(s.discoveryReceipt.marketCoverage,"unknown");
  const originalCriteria = structuredClone(s.criteria);
  first.garageSpaces=0;
  first.dossier={claims:[{key:"deck",label:"Deck",category:"feature",value:true,source:first.source}]};
  // Combined-unit count is retained as its own sourced claim, not a main-dwelling field.
  delete second.bedrooms;
  delete second.bathrooms;
  second.dossier={claims:[
    {key:"combinedBedrooms",label:"Main home and guest unit bedrooms",category:"physical",value:3,source:second.source},
    {key:"combinedBathrooms",label:"Combined bathrooms",category:"physical",value:3,source:second.source}
  ]};
  offMarket.dossier={claims:[{key:"listingStatus",label:"Listing status",category:"market",
    value:"off-market",source:offMarket.source}]};
  s=revise(s,[{type:"append-discovery",properties:[first,second,offMarket],
    passes:[{id:"extra",kind:"complementary",sourceLabel:"Another source",outcome:"limited",
      limitation:"Only a limited query was available",candidates:[identity(first),identity(offMarket)]}]}]);
  assert.equal(s.workspace.sessionId,started.structuredContent.workspace.sessionId);
  assert.equal(s.discoveryReceipt.fullRecords,6);
  assert.equal(s.discoveryReceipt.metadataOnly,0);
  assert.deepEqual(s.discoveryReceipt.unaccounted,[]);
  assert.equal(s.discoveryReceipt.marketCoverage,"unknown");
  assert.deepEqual(s.criteria,originalCriteria);
  const firstResult=s.results.find(r=>r.decision.property.sourceId==="NewOne");
  assert.equal(firstResult.eligibility,"needs-verification");
  assert.equal(firstResult.decision.criteria.find(c=>c.criterion.id==="garage").status,"contradicted");
  assert.equal(firstResult.decision.criteria.find(c=>c.criterion.id==="patio").status,"unknown");
  const secondResult=s.results.find(r=>r.decision.property.sourceId==="NewTwo");
  assert.equal(secondResult.decision.criteria.find(c=>c.criterion.id==="bedrooms").status,"verified");
  assert.equal(s.results.find(r=>r.decision.property.sourceId==="KnownLead").opportunity.status,"off-market");
  assert.throws(()=>revise(s,[{type:"append-discovery",passes:[input.discoveryPasses[0]]}]),/Duplicate search pass ID/);
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,s.workspace.revision);
});

test("missing trace is unknown; unavailable workspaces never pretend to save a new search", () => {
  const s=startHomeWorkspace(original()).structuredContent;
  assert.equal(s.discoveryReceipt.traceReported,false);
  assert.equal(s.discoveryReceipt.reportedPassIdentities,null);
  assert.equal(s.discoveryReceipt.marketCoverage,"unknown");
  assert.throws(()=>getHomeWorkspace({sessionId:"00000000-0000-4000-8000-000000000001"}),/WORKSPACE_UNAVAILABLE.*No changes were saved/);
  assert.throws(()=>refineHomeWorkspace({sessionId:"00000000-0000-4000-8000-000000000001",expectedRevision:1,
    operations:[{type:"append-discovery",properties:[property("Recovery",2200,3)]}]}),/WORKSPACE_UNAVAILABLE.*No changes were saved/);
});

test("workspace reads renew inactivity window without changing revision; expiry does not recover silently", (t) => {
  let now = Date.now();
  t.mock.method(Date,"now",()=>now);
  const s=startHomeWorkspace(original()).structuredContent;
  const fiveHours=5*60*60*1000;
  now+=fiveHours;
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,1);
  now+=fiveHours;
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,1);
  now+=6*60*60*1000+1;
  assert.throws(()=>getHomeWorkspace({sessionId:s.workspace.sessionId}),/WORKSPACE_UNAVAILABLE/);
});

test("widget transaction refinement omits duplicate report payload but preserves canonical saved mutation",async()=>{
  const {createHomeLensServer}=await import("../apps/mcp-server/src/server.ts");
  const {InMemoryTransport}=await import("@modelcontextprotocol/server");
  const {Client}=await import("@modelcontextprotocol/client");
  const server=createHomeLensServer(),client=new Client({name:"widget-mode-test",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  try{
    const start=await client.callTool({name:"submit_home_search",arguments:original()});
    const initial=start.structuredContent,{sessionId,revision}=initial.workspace;
    const args={sessionId,expectedRevision:revision,presentation:"widget",operations:[{type:"set-transaction",transactionIntent:"rent"}]};
    const result=await client.callTool({name:"refine_home_workspace",arguments:args});
    assert.ok(!result.isError,JSON.stringify(result));
    const next=result.structuredContent;
    assert.equal(next.transactionIntent,"rent");assert.equal(next.workspace.revision,revision+1);
    assert.deepEqual(next.properties,initial.properties);assert.deepEqual(next.criteria,initial.criteria);
    assert.equal(next.comparisonExport,undefined);assert.equal(next.textPresentation.text,undefined);
    const read=await client.callTool({name:"get_home_workspace",arguments:{sessionId,presentation:"widget"}});
    assert.deepEqual(next,read.structuredContent);
    const stale=await client.callTool({name:"refine_home_workspace",arguments:args});assert.ok(stale.isError);
    const report=await client.callTool({name:"get_home_comparison",arguments:{sessionId,expectedRevision:revision+1}});
    assert.ok(!report.isError);assert.equal(report.structuredContent.comparison.rows.length,initial.propertyResults.length);
  }finally{await client.close();await server.close();}
});

test("purchase bounds update atomically, retain homes and favorites, restore and reject inverted bounds",()=>{
  const initial=startHomeWorkspace({...original(),transactionIntent:"buy"}).structuredContent;
  const id=initial.propertyResults[0].canonicalProperty.id;
  const favorite=revise(initial,[{type:"set-favorite",propertyId:id,favorite:true}]);
  const ranged=revise(favorite,[{type:"set-purchase-price-range",minimum:900000,maximum:1749999.99}]);
  assert.deepEqual(ranged.criteria.filter(c=>c.field==="askingPrice").map(c=>[c.comparison,c.threshold]),[["at-least",900000],["at-most",1749999.99]]);
  assert.deepEqual(ranged.properties,favorite.properties);assert.deepEqual(ranged.favorites.propertyIds,[id]);
  assert.throws(()=>revise(ranged,[{type:"set-purchase-price-range",minimum:200,maximum:100}]),/Minimum purchase price/);
  assert.equal(getHomeWorkspace({sessionId:ranged.workspace.sessionId}).structuredContent.workspace.revision,ranged.workspace.revision);
  const clear=revise(ranged,[{type:"set-purchase-price-range",minimum:null,maximum:null}]);
  assert.equal(clear.criteria.filter(c=>c.field==="askingPrice"&&c.importance==="must").length,0);
  const rent=revise(clear,[{type:"set-transaction",transactionIntent:"rent"}]);
  assert.throws(()=>revise(rent,[{type:"set-purchase-price-range",minimum:100,maximum:200}]),/requires Buy mode/);
});
test("targeted lightweight school and accessibility research updates only the existing canonical property",()=>{
  const initial=startHomeWorkspace(original()).structuredContent;
  const target=initial.propertyResults[0],id=target.canonicalProperty.id;
  const op={type:"attach-property-research",propertyId:id,source:{publisher:"Fixture research",url:"https://example.org/research",observedAt:timestamp},facts:[
    {label:"Assigned elementary school",value:"Fixture Elementary"},
    {label:"School rating",value:"9/10"},
    {label:"Single-story layout",value:true}
  ]};
  const updated=revise(initial,[op]);
  assert.equal(updated.properties.length,initial.properties.length);
  const record=updated.properties.find(p=>p.source.recordId===target.decision.property.sourceId);
  assert.ok(record.dossier.claims.some(c=>c.label==="Single-story layout"&&c.value===true));
  assert.ok(record.dossier.claims.some(c=>c.label==="Assigned elementary school"));
  assert.throws(()=>revise(updated,[{...op,propertyId:"not-a-saved-property"}]),/Unknown canonical/);
  const repeated=revise(updated,[op]);
  assert.deepEqual(repeated.properties,updated.properties);
});

test("expanded purchase range plus additive discovery re-ranks all saved inventory without losing favorites",()=>{
  const listing=(id,amount)=>({address:id+" Fixture Lane",city:"Oakland",state:"CA",
    source:{publisher:"Fixture",recordId:id,url:"https://example.org/"+id,observedAt:timestamp},
    facts:[{label:"Status",value:"For sale"},{label:"Asking price",value:amount,units:"USD"},{label:"Beds",value:3},{label:"Baths",value:3}]});
  const initial=submitDiscoveredHomes({criteria:[numeric("beds","bedrooms",3,"must"),{...numeric("budget","askingPrice",1750000,"must"),comparison:"at-most"}],transactionIntent:"buy",listings:[listing("one",700000),listing("two",400000),listing("three",1500000)],reviewedAt:timestamp}).structuredContent;
  const one=initial.propertyResults.find(r=>r.decision.property.sourceId==="one").canonicalProperty.id;
  const saved=revise(initial,[{type:"set-favorite",propertyId:one,favorite:true}]);
  const expanded=revise(saved,[{type:"set-purchase-price-range",minimum:500000,maximum:2000000},{type:"ingest-discovery",listings:[listing("four",1900000),listing("one",700000),listing("five",2100000)]}]);
  assert.equal(expanded.workspace.sessionId,initial.workspace.sessionId);
  assert.equal(expanded.properties.length,5);
  assert.deepEqual(expanded.favorites.propertyIds,[one]);
  const ordered=expanded.decisionView.orders["lowest-price"].map(id=>expanded.propertyResults.find(r=>r.canonicalProperty.id===id).askingPrice.amount);
  assert.deepEqual(ordered,[700000,1500000,1900000]);
});

test("mixed follow-up research enriches saved homes and adds newly encountered candidates in one workspace",()=>{
  const listing=(id,amount)=>({address:id+" Fixture Lane",city:"Oakland",state:"CA",
    source:{publisher:"Fixture",recordId:id,url:"https://example.org/"+id,observedAt:timestamp},
    facts:[{label:"Status",value:"For sale"},{label:"Asking price",value:amount,units:"USD"},{label:"Beds",value:3}]});
  const initial=submitDiscoveredHomes({criteria:[numeric("beds","bedrooms",3,"must")],transactionIntent:"buy",listings:[listing("original",700000),listing("other",900000)],reviewedAt:timestamp}).structuredContent;
  const id=initial.propertyResults.find(r=>r.decision.property.sourceId==="original").canonicalProperty.id;
  const favorite=revise(initial,[{type:"set-favorite",propertyId:id,favorite:true}]);
  const researched=revise(favorite,[{type:"attach-property-research",propertyId:id,source:{publisher:"Fixture research",url:"https://example.org/research",observedAt:timestamp},facts:[{label:"Step-free entrance",value:true}]},{type:"ingest-discovery",listings:[listing("new",800000)]}]);
  assert.equal(researched.workspace.sessionId,initial.workspace.sessionId);
  assert.equal(researched.properties.length,3);
  assert.deepEqual(researched.criteria,initial.criteria);
  assert.deepEqual(researched.favorites.propertyIds,[id]);
  const original=researched.properties.find(p=>p.source.recordId==="original");
  assert.ok(original.dossier.claims.some(c=>c.label==="Step-free entrance"));
  assert.ok(initial.properties.find(p=>p.source.recordId==="original").dossier.claims.every(c=>original.dossier.claims.some(d=>d.observationId===c.observationId)));
  assert.deepEqual(researched.properties.find(p=>p.source.recordId==="other"),initial.properties.find(p=>p.source.recordId==="other"));
  assert.equal(researched.decisionView.counts.recommended,3);
});
