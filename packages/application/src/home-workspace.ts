import { mapPointValid,type AddressEstimate,type MapLocation } from "./map-results.ts";
import { propertyRadius } from "./property-radius.ts";
import { buildSchoolResearchPlan, applySchoolResearch, schoolResearchOperation, type SchoolResearchEntry } from "./nearby-schools.ts";
import {appendInputArchive,inputArchiveReceipt,type InputArchive} from "./input-archive.ts";
import { appendChatGPTDebug, chatgptDebugSchema, chatgptDebugReceipt, type ChatGPTDebugArchive } from "./chatgpt-debug.ts";
import { buildTextPresentation } from "./text-presentation.ts";
import { lightweightBatchSchema, lightweightSearchInputSchema, normalizeLightweightBatch, propertyResearchSchema, normalizePropertyResearch, DiscoveryImportError } from "./lightweight-discovery.ts";
import { contextObservationSchema, refinementQuestionSchema, geographicScopeSchema, updateSearchContext } from "./search-context.ts";
import { assessmentKey, criterionAssessmentKey, sameAssessmentRecord, reviewableObservation } from "./qualitative-assessment.ts";
import { discoveryHandoff } from "./discovery-handoff.ts";
import { projectFavorites, setFavorite, favoriteOperation, remapFavoriteIds } from "./favorites.ts";
import { decisionIdentity } from "./decision-view.ts";
import { reconcileEvidence } from "./evidence-reconciliation.ts";
import { resolvePropertyIdentity } from "./property-identity.ts";
import { extractEvidence } from "./evidence-extractor.ts";
import { appendRawEvidence, rawEvidenceBatchSchema, rawEvidenceReceipt } from "./raw-evidence.ts";
import { isMarketStatusClaim, isUnknownMarketStatusKey, marketValue, MARKET_STATUS_RESEARCH_ID } from "./claim-semantics.ts";
import { dwellingDescription } from "./dwelling-context.ts";
import { createScopedWorkspaceRepository } from "../../data/src/scoped-workspace-repository.ts";
import { createRedisWorkspaceStore, type RedisWorkspaceConfig } from "../../data/src/redis-workspace-repository.ts";
import { createLocalWorkspaceRepository } from "../../data/src/local-workspace-repository.ts";
import { createMemoryWorkspaceRepository, type WorkspaceRepository } from "../../data/src/workspace-repository.ts";
import { normalizeWorkspace, selectWorkspaceInput, sourceIdentity, type CanonicalWorkspaceState } from "./workspace-state.ts";
import { enrichesAskingCurrency, isAskingPrice, reportedPriceAmount, usAskingCurrency } from "./asking-price.ts";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { discoveryPassesSchema } from "./discovery-receipt.ts";
import { sourceSchema, buildRankedSourcedProperties, sourcedRankingInputSchema, accumulatedRankingInputSchema, suppliedSourcePropertySchema, discoveryCandidateSchema, dossierClaimSchema, decisionCriterionSchema } from "./sourced-evidence.ts";
import type { SourcedRankingInput } from "./sourced-evidence.ts";

/**
 * A bounded, process-local workspace by default. Optional private local
 * development retention and explicitly authorized encrypted Redis retention survive a restart.
 * Session IDs are opaque and revision checks prevent silent stale overwrites.
 */
type InvestigationAttempt = {
  propertySourceId: string; propertyPublisher: string; criterionId: string;
  outcome: "not-found" | "source-inaccessible"; checkedAt: string
};
type Workspace = {
  addressEstimates?:Record<string,AddressEstimate>;
  favoritePropertyIds: string[];
  state: CanonicalWorkspaceState; originalCriteria: SourcedRankingInput["criteria"];
  revision: number; attempts: InvestigationAttempt[]; schoolResearch: SchoolResearchEntry[]; chatgptDebug:ChatGPTDebugArchive; inputArchive:InputArchive;
  phase: "collecting" | "ready" | "partial";
  discoveryLimitation?: string;
};
type StoredWorkspace=Workspace & { snapshot: ReturnType<typeof output> };
let persistence:"process-local"|"local-disk"|"redis"="process-local";
export const workspacePersistence=()=>persistence;
let sessions:WorkspaceRepository<StoredWorkspace> = createMemoryWorkspaceRepository<StoredWorkspace>();
/** Called once at local server startup, only with explicit retention opt-in. */
export function configureLocalWorkspaceRetention(directory:string){
  const repository=createLocalWorkspaceRepository<StoredWorkspace,Workspace>(directory,
    ({snapshot:_,...state})=>state,
    (id,state)=>({...state,snapshot:output(id,state)}));
  persistence="local-disk";sessions=repository;scopedRun=undefined;
}
let scopedRun:ReturnType<typeof createScopedWorkspaceRepository<StoredWorkspace,Workspace>>["run"]|undefined;
export function configureRedisWorkspaceRetention(config:RedisWorkspaceConfig){
  const scoped=createScopedWorkspaceRepository(createRedisWorkspaceStore<Workspace>(config),
    ({snapshot:_,...state}:StoredWorkspace)=>state,
    (id,state)=>({...state,snapshot:output(id,state)}));
  persistence="redis";sessions=scoped.repo;scopedRun=scoped.run;
}
export async function runWorkspaceOperation<R>(id:string|undefined,operation:()=>Promise<R>|R):Promise<R>{
  return scopedRun?scopedRun(id,operation):operation();
}
type DossierClaim = z.infer<typeof dossierClaimSchema>;
function enrichesFeatureWording(older:DossierClaim,newer:DossierClaim):boolean {
  return older.category==="feature" && newer.category==="feature" &&
    older.qualifier==="reported" && newer.qualifier==="reported" &&
    older.key===newer.key && !older.sourceText && !!newer.sourceText &&
    (older.value===newer.value || (typeof older.value==="string" &&
      older.value.trim().toLowerCase()===older.key.trim().toLowerCase() &&
      typeof newer.value==="boolean")) &&
    older.source.publisher===newer.source.publisher && older.source.recordId===newer.source.recordId &&
    older.source.url===newer.source.url && older.source.observedAt===newer.source.observedAt &&
    older.effectiveDate===newer.effectiveDate && older.listingEventId===newer.listingEventId;
}
function clone<T>(value: T): T { return structuredClone(value); }
function output(id: string, workspace: Workspace) {
  const input = selectWorkspaceInput(workspace.state);
  const handoff = discoveryHandoff(input,workspace.state.rawEvidence);
  const evidenceExtraction = extractEvidence(workspace.state.rawEvidence);
  const propertyByIdentity = new Map(input.properties.map(p=>[sourceIdentity(p.source),p]));
  // An external caller's acquisition declaration is not an independent provider log.
  const acquired = (input.discoveryAudit?.candidates??[]).flatMap(c=>{
    const p=propertyByIdentity.get(sourceIdentity(c));
    return (c.acquiredClaims??[]).map(o=>{
      const matched=(p?.dossier?.claims??[]).filter(claim=>claim.observationId===o.id &&
        claim.key===o.key && sourceIdentity(claim.source)===sourceIdentity(c));
      return {...o,sourceRecordId:sourceIdentity(c),address:c.address,
        status:matched.length===1?"retained":matched.length>1?"ambiguous":o.disposition==="transferable"?"missing":"declared-omission"};
    });
  });
  const acquisitionReceipt={
    declaredRecords:(input.discoveryAudit?.candidates??[]).filter(c=>c.acquiredClaims!==undefined).length,
    declaredObservations:acquired.length, retained:acquired.filter(o=>o.status==="retained").length,
    missing:acquired.filter(o=>o.status==="missing").length, ambiguous:acquired.filter(o=>o.status==="ambiguous").length,
    declaredOmissions:acquired.filter(o=>o.status==="declared-omission").length, observations:acquired,
    provenance:"caller-reported" as const
  };
  const simplify=(s:string)=>s.trim().toLowerCase().replace(/\s+/g," ");
  const addressOnlyEntries=workspace.state.rawEvidence.filter(e=>{
    const p=propertyByIdentity.get(sourceIdentity(e.source));
    return e.contentStatus==="supplied" && p && simplify(e.content)===simplify(p.address);
  }).map(e=>e.evidenceId);
  const identityResolution = resolvePropertyIdentity(input.properties,evidenceExtraction.entries);
  const reconciliation = reconcileEvidence(input,evidenceExtraction.entries,identityResolution);
  const ranked = buildRankedSourcedProperties(input,reconciliation.guards,identityResolution,evidenceExtraction.entries,workspace.addressEstimates);
  const favorites=projectFavorites(workspace.favoritePropertyIds,ranked.structuredContent.propertyResults.map(decisionIdentity));
  const textPresentation=buildTextPresentation(ranked.structuredContent,workspace.discoveryLimitation);
  const schoolResearch=buildSchoolResearchPlan(textPresentation.properties,input,workspace.schoolResearch,workspace.revision);
  const evidenceGaps = ranked.structuredContent.results.flatMap(result =>
    result.decision.criteria
      .filter(detail => detail.criterion.importance !== "open" &&
        (detail.status === "unknown" || detail.status === "conflicting"))
      .map(detail => ({
        propertyAddress: result.decision.property.address,
        propertySourceId: result.decision.property.sourceId,
        propertyPublisher: result.decision.property.provider,
        criterionId: detail.criterion.id,
        requirement: detail.criterion.userText,
        importance: detail.criterion.importance,
        status: detail.status,
        eligibility: result.eligibility,
        nextAction: detail.nextAction ?? "Locate attributable evidence"
      }))
  ).sort((a, b) =>
    (a.importance === "must" ? 0 : 1) - (b.importance === "must" ? 0 : 1) ||
    (a.eligibility === "known-mismatch" ? 1 : 0) - (b.eligibility === "known-mismatch" ? 1 : 0));
  const evidenceLedger = ranked.structuredContent.results.flatMap(result => {
    const property = input.properties.find(item =>
      item.source.recordId === result.decision.property.sourceId &&
      item.source.publisher === result.decision.property.provider);
    if (!property) return [];
    return result.decision.criteria
      .filter(detail => detail.criterion.importance !== "open" &&
        (detail.status === "unknown" || detail.status === "conflicting" || !!detail.featureReports?.length))
      .map(detail => ({
        propertyAddress: property.address,
        propertySourceId: property.source.recordId,
        propertyPublisher: property.source.publisher,
        criterionId: detail.criterion.id,
        evidenceCollected: (property.dossier?.claims ?? [])
          .filter(claim => claim.assessment ? assessmentKey(claim.assessment)===criterionAssessmentKey(detail.criterion) : claim.key === detail.criterion.id || detail.featureReports?.some(report=>report.key===claim.key && report.source.provider===claim.source.publisher && report.source.recordId===claim.source.recordId))
          .map(claim => ({
            value: claim.value,
            qualifier: claim.qualifier,
            sourceText: claim.sourceText,
            sourceUrl: claim.source.url,
            publisher: claim.source.publisher,
            observedAt: claim.source.observedAt
          })),
        stillUnverified: true,
        requiresFurtherCheck: detail.status === "unknown" || detail.status === "conflicting"
      }));
  });
  const investigationLedger = evidenceLedger.filter(entry=>entry.requiresFurtherCheck);
  // Distinct publisher labels are a useful report count, not independent
  // verification: a brokerage and its syndicated listing may share the MLS.
  // Preserve explicit qualifiers and URLs; do not upgrade canonical eligibility.
  const sourceCorroboration = evidenceLedger
    .filter(entry => entry.evidenceCollected.length)
    .map(entry => {
      const reports = entry.evidenceCollected;
      const publishers = [...new Set(reports.map(r => r.publisher.trim().toLowerCase()))];
      const references = [...new Set(reports.map(r => r.sourceUrl))];
      return {
        propertyAddress: entry.propertyAddress,
        propertySourceId: entry.propertySourceId,
        propertyPublisher: entry.propertyPublisher,
        criterionId: entry.criterionId,
        reportedClaims: reports.length,
        distinctPublishers: publishers.length,
        distinctUrls: references.length,
        level: publishers.length >= 2 ? "multiple-publishers" as const :
          "single-publisher" as const,
        independentlyVerified: false as const,
        qualification: publishers.length >= 2
          ? "Multiple publishers report this; common syndicated source is possible."
          : "Source-reported; independent corroboration not established."
      };
    });
  // A bounded research plan, not automatic browsing. The host may investigate
  // these evidence gaps with its authorized search tools, then attach sources.
  // Never request repeated searches for every retained candidate at once.
  const marketWarnings = ranked.structuredContent.results.filter(r=>r.opportunity.diagnostic!=="supported" || r.opportunity.status==="active-reported").map(r=>({
    propertyAddress:r.decision.property.address,propertySourceId:r.decision.property.sourceId,
    propertyPublisher:r.decision.property.provider, code:r.opportunity.diagnostic==="supported"?"transaction-unconfirmed":r.opportunity.diagnostic,
    status:r.opportunity.status,eligibility:r.eligibility,statusReports:r.opportunity.statusReports,
    reason: r.opportunity.diagnostic==="missing"?"No market-status claim supplied; cause of missing data unknown":
      r.opportunity.diagnostic==="conflicting"?"Conflicting status reports; cannot establish actionable availability":
      r.opportunity.diagnostic==="unrecognized-key"?"Unrecognized market-status key":
      r.opportunity.diagnostic==="unrecognized-value"?"Unrecognized status value":
      r.opportunity.status==="active-reported"?"Active report does not establish transaction type":"No current, recognizable market status established"
  }));
  const marketStatusAudit={
    total:ranked.structuredContent.results.length,
    supported:ranked.structuredContent.results.length-marketWarnings.length,
    counts:Object.fromEntries(["missing","conflicting","unrecognized-key","unrecognized-value","unknown-value","no-current-report","transaction-unconfirmed"].map(code=>[code,marketWarnings.filter(w=>w.code===code).length])),
    warnings:marketWarnings
  };
  const statusTasks=marketWarnings.filter(w=>w.eligibility==="eligible" &&
     !workspace.attempts.some(a=>a.propertySourceId===w.propertySourceId && a.propertyPublisher===w.propertyPublisher && a.criterionId===MARKET_STATUS_RESEARCH_ID))
    .sort((a,b)=>Number(b.code==="conflicting")-Number(a.code==="conflicting"))
    .slice(0,3).map(w=>({
      propertyAddress:w.propertyAddress,propertySourceId:w.propertySourceId,propertyPublisher:w.propertyPublisher,
      criterionId:MARKET_STATUS_RESEARCH_ID,requirement:"Listing availability",reason:w.reason,
      task:"Check current listing availability for "+w.propertyAddress+" using authorized sources; save each attributable listingStatus report separately, with original wording and actual dates if available. Do not infer availability or overwrite earlier observations.",
      automaticLookupPerformed:false as const
    }));
  const physicalPlan = evidenceGaps
    .filter(gap => gap.eligibility !== "known-mismatch" &&
      gap.eligibility !== "excluded" &&
      // A descriptive source report is NOT resolution of a mandatory
      // qualitative requirement. Keep suggesting corroboration until a
      // criterion is actually assessed as supported, contradicted or an
      // explicit research attempt is recorded.
      !workspace.attempts.some(attempt =>
        attempt.propertySourceId === gap.propertySourceId &&
        attempt.propertyPublisher === gap.propertyPublisher &&
        attempt.criterionId === gap.criterionId))
    .slice(0, 3)
    .map((gap, index) => ({
      priority: index + 1,
      propertyAddress: gap.propertyAddress,
      propertySourceId: gap.propertySourceId,
      propertyPublisher: gap.propertyPublisher,
      criterionId: gap.criterionId,
      requirement: gap.requirement,
      reason: gap.status === "conflicting"
        ? "Conflicting source evidence"
        : investigationLedger.some(entry =>
            entry.propertySourceId === gap.propertySourceId &&
            entry.propertyPublisher === gap.propertyPublisher &&
            entry.criterionId === gap.criterionId &&
            entry.evidenceCollected.length > 0)
          ? "Source-reported, but mandatory requirement remains unverified"
          : "Missing attributable evidence",
      task: "Investigate " + gap.requirement + " at " + gap.propertyAddress +
        " using authorized public sources. Distinguish a listing claim from " +
        "stronger corroboration, cite HTTPS evidence and observation time. " +
        "If still not established, retain needs-verification.",
      automaticLookupPerformed: false
    }));
  const investigationPlan=[...statusTasks,...physicalPlan].slice(0,3).map((task,index)=>({...task,priority:index+1}));
  const receipt = ranked.structuredContent.discoveryReceipt;
  const discoverySummary = " Discovery receipt: " + receipt.fullRecords +
    " full records, " +receipt.metadataOnly + " metadata-only identities. " +
    (receipt.traceReported
      ? receipt.reportedPassIdentities + " distinct identities reported by search passes; " +
        receipt.unaccounted.length + " not yet saved as records or metadata. " +
        (receipt.unaccounted.length ? "Reconcile these gaps before reporting completed handoff: " +
          receipt.unaccounted.map(item => item.publisher + "/" + item.recordId).join(", ") + ". " : "")
      : "No search-pass trace supplied; search coverage cannot be assessed. ") +
    (receipt.unreportedPassKinds.length
      ? "Unreported initial search passes: " + receipt.unreportedPassKinds.join(", ") + ". " : "") +
    "Overall market coverage and relevant-property recall remain unknown.";
  const view = ranked.structuredContent.decisionView;
  // Warnings about the handoff itself, not inferred property facts. They tell
  // the caller what to repair from original context, or disclose as partial.
  const handoffWarnings = input.properties.flatMap(p => {
    const claims=p.dossier?.claims ?? [];
    return claims.flatMap(c=>{
      if(c.qualifier!=="reported") return [];
      let code:string,reason:string;
      if(isAskingPrice(c) && reportedPriceAmount(c.value,c.units)!==null && !c.units && !usAskingCurrency(c) &&
        !claims.some(other=>enrichesAskingCurrency(c,other))){
        code="missing-currency";reason="Missing reported currency; numeric amount retained, not comparable";
      } else if(isUnknownMarketStatusKey(c)){
        code="unrecognized-market-status-key";reason="Unrecognized status key; preserve attributed observation and submit explicit listingStatus when possible";
      } else if(isMarketStatusClaim(c) && marketValue(c.value)===null){
        code="unrecognized-market-status-value";reason="Unrecognized listing status value; do not infer availability";
      } else if(c.category==="price" && c.key.trim().toLowerCase()==="price" && !isAskingPrice(c)){
        code="unrecognized-price-semantics";reason="Generic price has no explicit asking-price meaning; retain original observation, clarify source label";
      } else if(c.category==="feature" && !c.sourceText &&
        typeof c.value==="string" && c.value.trim().toLowerCase()===c.key.trim().toLowerCase() &&
        !claims.some(other=>enrichesFeatureWording(c,other))){
        code="missing-feature-wording";reason="Generic feature text; original source wording unavailable. Preserve it if already known; do not infer Boolean support.";
      } else return [];
      return [{propertyAddress:p.address,propertyPublisher:p.source.publisher,propertySourceId:p.source.recordId,
        claimKey:c.key,source:c.source,code,observedValue:c.value,units:c.units??null,sourceText:c.sourceText??null,reason}];
    });
  });
  const recommended = (view.orders["best-match"] ?? []).map(id => {
    const match = ranked.structuredContent.propertyResults.find(r => decisionIdentity(r)===id)!;
    return match.decision.property.address+" ("+match.eligibility+
      (dwellingDescription(match.dwelling) ? "; "+dwellingDescription(match.dwelling) : "")+
      match.decision.criteria.filter(c=>c.reportStatus).map(c=>"; "+c.criterion.userText+": "+c.reportStatus).join("")+
      (match.askingPrice.status==="resolved" ? ", "+match.askingPrice.currency+" "+match.askingPrice.amount+(match.askingPrice.currencyAssumed?" (USD assumed for US listing)":"") : match.askingPrice.amount!==null ? ", reported amount "+(match.askingPrice.reportedDisplay??match.askingPrice.amount)+"; currency unknown, not comparable" : ", asking price unresolved")+")";
  });
  const value = view.valuePick ? ranked.structuredContent.propertyResults.find(r => decisionIdentity(r)===view.valuePick) : undefined;
  const decisionSummary = { revision:workspace.revision, phase:workspace.phase,
    text:view.presentation.summary + "\n" + (workspace.phase==="partial"?"Partial discovery. ":"") +
      receipt.fullRecords+" full source records retained; "+(receipt.traceReported?receipt.reportedPassIdentities+" caller-reported source identities.":"discovery totals unknown.")+
      " "+identityResolution.resolvedGroupCount+" resolved property groups; "+identityResolution.unresolvedRecordCount+" unresolved source identities; "+identityResolution.duplicateSourceRecordCount+" duplicate records grouped. Unique home count unknown. Market coverage unknown. "+marketWarnings.length+" records with unresolved market status or transaction; "+marketStatusAudit.counts.missing+" lack status claims." };
  return {
    content: [{ type: "text" as const, text:
      "USER-FACING CANONICAL SUMMARY (use this text as the basis of the response; do not add a separate shortlist from discovery):\n"+decisionSummary.text+"\nEND CANONICAL SUMMARY.\n"+
      "HomeLens workspace sessionId=" + id + ", revision=" + workspace.revision +
      ". Phase=" + workspace.phase + ". " + (workspace.discoveryLimitation ? "Handoff limitation: " + workspace.discoveryLimitation + ". " : "") + ranked.structuredContent.results.length + " source records retained. " +
      "Canonical default recommendation list ("+view.counts.recommended+"): "+(recommended.join("; ")||"none")+
      ". " + discoverySummary + " Acquired dossier observations (caller-reported): "+acquisitionReceipt.retained+"/"+acquisitionReceipt.declaredObservations+" retained; "+acquisitionReceipt.missing+" missing; "+acquisitionReceipt.ambiguous+" ambiguous; "+addressOnlyEntries.length+" address-only excerpts. Repair from existing authorized context; zero declared observations means acquisition completeness unknown. Raw handoff: "+handoff.counts.rawSupplied+" retained identities with supplied excerpts, "+handoff.counts.rawOmittedOnly+" omission-only, "+handoff.counts.rawNotReported+" not reported. "+handoff.unlinkedEvidence.length+" unlinked raw entries. Use discoveryHandoff.records to inspect or repair from existing authorized context; never guess omission reasons. " + (handoffWarnings.length ? " Handoff warnings: "+handoffWarnings.map(w=>w.propertyAddress+" "+w.claimKey+": "+w.reason).join(" | ")+". Repair from existing source context or explicitly finalize partial. " : "") + " Use ONLY this revision: decisionView.browse lists every saved candidate by display section. Use its order and labels for non-recommended candidates; orders[best-match] is recommendation-only. Do not create a separate ranked shortlist. Say saved candidates or trade-offs, not matches, for non-top groups. Every claim about a property or preference must agree with its canonical decision status; if garage/room/price/availability is unknown or conflicting, do not assert it even if discovery prose suggested it. Attach attributable facts and recompute before claiming support. Search context is separately attributed research, NOT evidence of property fit. Preserve it and unresolved clarification questions; if the widget is stale after a repair, explicitly ask the user to refresh the saved results. Explicit ordinary feature presence may support discovery fit; listing reports are never independent verification. Eligible and needs-verification are distinct. If mandatory checks are unresolved, say candidate requiring verification, never strong match or meets all requirements; no widget render or visible-card count established. "+
      (value ? "Secondary value pick among "+view.valueComparableCount+" equal-fit comparable USD asks: "+value.decision.property.address+". " : "")+
      "For display questions answer whether rendering was actually observed first; do not infer rendered cards from these records. " +
      "Use get_home_workspace_state before criteria-only changes if revision or criteria are uncertain; use get_home_workspace for detailed evidence; " +
      "use refine_home_workspace for all criteria changes, including set-numeric-threshold and restore-original-criteria; never restart an existing search for these changes. Append new discoveries with append-discovery batches; retain omitted candidate metadata and existing observations. " +
      "Mandatory evidence gaps: " + evidenceGaps.filter(g => g.importance === "must").length +
      ". No new listing discovery or independent source verification. " +
      "INVESTIGATION PLAN (only on explicit user follow-up; do not search again automatically, up to 3 authorized checks): " +
      (investigationPlan.length
        ? investigationPlan.map(plan => plan.priority + ". " + plan.task).join(" | ")
        : "No uninvestigated top-priority source gaps selected.") +
      " If the user requests further checks, attach findings with refine_home_workspace attach-evidence; do not invent evidence or " +
      "turn descriptive reports into verified property facts." }],
    structuredContent: {
      ...ranked.structuredContent,
      addressEstimates:workspace.addressEstimates??{},
      workspace: { sessionId: id, revision: workspace.revision, persistence: workspacePersistence(), phase: workspace.phase, discoveryLimitation: workspace.discoveryLimitation },
      decisionSummary,
      favorites,
      textPresentation,
      schoolResearch,
      chatgptDebugReceipt:chatgptDebugReceipt(workspace.chatgptDebug),
      inputArchiveReceipt:inputArchiveReceipt(workspace.inputArchive),
      visualHandoff: {
        retainedRecords: input.properties.length,
        authorizedPhotos: input.properties.filter(p=>p.photo?.displayAuthorized===true).length,
        sameRecordCoordinates: input.properties.filter(p=>p.dossier?.coordinates &&
          p.dossier.coordinates.source.publisher===p.source.publisher &&
          p.dossier.coordinates.source.recordId===p.source.recordId &&
          p.dossier.coordinates.source.url===p.source.url).length
      },
      rawEvidenceReceipt: { ...rawEvidenceReceipt(workspace.state.rawEvidence),
        status: workspace.state.rawEvidence.length ? "retained" : "not-supplied",
        extractionStatus: workspace.state.rawEvidence.some(entry=>entry.contentStatus==="supplied") ? "attempted" : "not-supplied", usableEntryCount:evidenceExtraction.usableEntryCount, zeroObservationEntryCount:evidenceExtraction.zeroObservationEntryCount, observationCount:evidenceExtraction.observationCount },
      acquisitionReceipt,
      handoffQuality:{addressOnlyEntries,zeroObservationEntries:evidenceExtraction.zeroObservationEntryCount},
      ingestionReceipt:{receivedFacts:input.properties.flatMap(p=>p.dossier?.claims??[]).filter(c=>c.observationId?.startsWith("ingest:")&&c.originalValue!==undefined).length,provenance:"submitted-facts-only" as const},
      discoveryHandoff: handoff,
      evidenceExtraction,
      reconciliation,
      identityResolution: { ...identityResolution,
        metadataOnlySourceIds: (input.discoveryAudit?.candidates??[]).filter(c=>!workspace.state.records[sourceIdentity(c)]).map(sourceIdentity).sort() },
      evidenceGaps,
      handoffWarnings,
      marketStatusAudit,
      investigationPlan,
      investigationLedger,
      sourceCorroboration,
      investigationAttempts: clone(workspace.attempts)
    }
  };
}

/** Return a finalized canonical revision and widget payload in one operation.
 * The caller still owns authorized discovery; its reported manifest is not a
 * market coverage guarantee. Do not publish a collecting or intermediate row. */
export const submitHomeSearchInputSchema = accumulatedRankingInputSchema.safeExtend({
  criteria:accumulatedRankingInputSchema.shape.criteria.describe("Only criteria requested for this search; never inherit other-chat preferences or remembered criteria unless the user requests reuse."),
  skipSchoolResearch:z.boolean().optional(),
  chatgptResponse:chatgptDebugSchema.optional(),
  discoveryLimitation: z.string().trim().min(1).max(300).optional(),
  rawEvidence: rawEvidenceBatchSchema.describe("For each retained source identity submit a minimized authorized original excerpt, or explicitly authorized omission metadata with actual reason. Leave unreported if neither is authorized/known; never fabricate source content. Legacy callers may omit.").optional()
}).strict();

function handoffIssues(snapshot: ReturnType<typeof output>, input: SourcedRankingInput): string[] {
  const receipt = snapshot.structuredContent.discoveryReceipt;
  const issues: string[] = [];
  if (!receipt.traceReported) issues.push("No search-pass trace supplied");
  if (snapshot.structuredContent.discoveryAudit.status !== "caller-reported")
    issues.push("Missing or incomplete candidate manifest");
  if (receipt.unaccounted.length) issues.push(receipt.unaccounted.length + " reported identities not saved");
  if (receipt.unreportedPassKinds.length)
    issues.push("Unreported passes: " + receipt.unreportedPassKinds.join(", "));
  if (receipt.untracedRecordedIdentities) issues.push(receipt.untracedRecordedIdentities + " saved identities not traced");
  if (receipt.metadataOnly) issues.push(receipt.metadataOnly + " metadata-only identities not evaluated");
  if (snapshot.structuredContent.handoffWarnings.length)
    issues.push(snapshot.structuredContent.handoffWarnings.length + " unresolved handoff evidence warnings");
  if(snapshot.structuredContent.acquisitionReceipt.missing || snapshot.structuredContent.acquisitionReceipt.ambiguous) issues.push("Acquired observations missing or ambiguous");
  if(snapshot.structuredContent.handoffQuality.addressOnlyEntries.length) issues.push("Address-only excerpts do not establish property facts");
  if (input.discoveryPasses?.some(pass => pass.outcome === "limited" || pass.outcome === "unavailable"))
    issues.push("Limited or unavailable discovery passes");
  if (snapshot.structuredContent.discoveryAudit.candidates.some(c => c.disposition === "retained" && c.missingFields.length))
    issues.push("Discovered fields not fully transferred");
  return issues;
}

export function submitHomeSearch(raw: z.input<typeof submitHomeSearchInputSchema>, capture={tool:"submit_home_search",arguments:raw as unknown}) {
  const { discoveryLimitation, rawEvidence, chatgptResponse, skipSchoolResearch:_skip, ...input } = submitHomeSearchInputSchema.parse(raw);
  const retainedRaw = appendRawEvidence([], rawEvidence ?? []);
  if (!input.transactionIntentConfirmedByUser) input.transactionIntent = "buy";
  const id = randomUUID();
  const session: Workspace = {state: normalizeWorkspace(input, retainedRaw), originalCriteria: clone(input.criteria),
    revision: 1, favoritePropertyIds: [], attempts: [], schoolResearch: [], inputArchive:appendInputArchive([],1,capture.tool,capture.arguments), chatgptDebug:appendChatGPTDebug([],1,"initial-search",chatgptResponse), phase: "ready"};
  let snapshot = output(id, session);
  const issues = handoffIssues(snapshot, input);
  if (discoveryLimitation || issues.length) {
    session.phase = "partial";
    session.discoveryLimitation = [discoveryLimitation, ...issues, "Market coverage unknown."]
      .filter(Boolean).join(" · ");
    snapshot = output(id, session);
  }
  sessions.create(id, {...session, snapshot});
  return clone(snapshot);
}

/** Default entry: caller reports facts, HomeLens constructs canonical claims.
 * No independent discovery ledger is invented from the received packet. */
export function submitDiscoveredHomes(raw:z.input<typeof lightweightSearchInputSchema>,submitted:unknown=raw){
  const {criteria,reviewedAt,transactionIntent,transactionIntentConfirmedByUser,discoveryAudit,chatgptResponse,discoveryLimitation,skipSchoolResearch:_skip,presentation:_presentation,discoveryMode:_mode,...batch}=lightweightSearchInputSchema.parse(raw);
  const normalized=normalizeLightweightBatch(batch);
  return submitHomeSearch({criteria,reviewedAt,transactionIntent,transactionIntentConfirmedByUser,discoveryAudit,chatgptResponse,...normalized,
    discoveryLimitation:discoveryLimitation??"Lightweight discovery; only supplied records and observations are known."},{tool:"submit_discovered_homes",arguments:submitted});
}

export function startHomeWorkspace(raw: SourcedRankingInput, staged = false) {
  const input = accumulatedRankingInputSchema.parse(sourcedRankingInputSchema.parse(raw));
  if (!input.transactionIntentConfirmedByUser) input.transactionIntent = "buy";
  const id = randomUUID();
  const session: Workspace = { state: normalizeWorkspace(input), originalCriteria: clone(input.criteria),
    revision: 1, favoritePropertyIds: [], attempts: [], schoolResearch: [], inputArchive:appendInputArchive([],1,"start_home_workspace",raw), chatgptDebug:appendChatGPTDebug([],1,"legacy-search"), phase: staged ? "collecting" : "partial",
    ...(staged ? {} : {discoveryLimitation: "Legacy initial display; discovery handoff may be incomplete."}) };
  const snapshot = output(id, session);
  sessions.create(id, { ...session, snapshot });
  return clone(snapshot);
}

const importance = z.enum(["must", "prefer", "open"]);
// New criteria must accept the same typed comparisons as initial search.
// Keep refinement input text limits and strict object validation.
const addedCriterionText = {
  id: z.string().trim().min(1).max(110),
  userText: z.string().trim().min(1).max(150),
  target: z.string().trim().min(1).max(150),
};
const add = z.object({
  type: z.literal("add"),
  criterion: z.discriminatedUnion("comparison", [
    decisionCriterionSchema.options[0].extend(addedCriterionText).strict(),
    decisionCriterionSchema.options[1].extend(addedCriterionText).strict()
  ]).describe("New typed numeric or qualitative requirement. For numeric fields send comparison at-least or at-most and numeric threshold; never substitute manual verification for an explicit numeric constraint.")
}).strict();
const change = z.object({
  type: z.literal("set-importance"),
  criterionId: z.string().min(1),
  importance,
  weight: z.number().finite().min(0).max(100).optional()
}).strict();
const setNumericThreshold = z.object({
  type: z.literal("set-numeric-threshold"),
  criterionId: z.string().min(1),
  threshold: z.number().finite().nonnegative(),
  userText: z.string().trim().min(1).max(150),
  target: z.string().trim().min(1).max(150)
}).strict();
const purchasePriceRange = z.object({
  type:z.literal("set-purchase-price-range"),
  minimum:z.number().finite().nonnegative().nullable(),
  maximum:z.number().finite().nonnegative().nullable()
}).strict().refine(op=>op.minimum===null||op.maximum===null||op.minimum<=op.maximum,"Minimum purchase price must not exceed maximum");
const restoreOriginalCriteria = z.object({type: z.literal("restore-original-criteria")}).strict();
const remove = z.object({ type: z.literal("remove"), criterionId: z.string().min(1) }).strict();
const setTransaction = z.object({ type: z.literal("set-transaction"), transactionIntent: z.enum(["buy", "rent", "both"]) }).strict();
const attachClaim = z.object({
  type: z.literal("attach-evidence"),
  propertySourceId: z.string().trim().min(1),
  propertyPublisher: z.string().trim().min(1),
  claim: dossierClaimSchema
}).strict();
const assessSavedObservations = z.object({
  type:z.literal("assess-saved-observations"),
  assessments:z.array(z.object({observationId:z.string().min(1).max(120),criterionId:z.string().min(1),polarity:z.enum(["supports","refutes","unknown"])}).strict()).min(1).max(120)
}).strict();
const attachVisuals = z.object({
  type: z.literal("attach-property-visuals"),
  propertySourceId: z.string().trim().min(1),
  propertyPublisher: z.string().trim().min(1),
  photo: suppliedSourcePropertySchema.shape.photo,
  coordinates: suppliedSourcePropertySchema.shape.dossier.unwrap().shape.coordinates
}).strict().refine(op => op.photo !== undefined || op.coordinates !== undefined, "Supply at least one authorized visual");
const updateContext = z.object({
  type: z.literal("update-search-context"),
  observations: z.array(contextObservationSchema).max(24).optional(),
  questions: z.array(refinementQuestionSchema).max(5).optional(),
  geography: geographicScopeSchema.nullable().optional()
}).strict().refine(op => op.observations !== undefined || op.questions !== undefined || op.geography !== undefined, "Context update requires observations, questions or geographic scope");
const appendRaw = z.object({type:z.literal("append-raw-evidence"), entries:rawEvidenceBatchSchema.min(1)}).strict();
const recordAttempt = z.object({
  type: z.literal("record-investigation-attempt"),
  propertySourceId: z.string().trim().min(1),
  propertyPublisher: z.string().trim().min(1),
  criterionId: z.string().trim().min(1),
  outcome: z.enum(["not-found", "source-inaccessible"])
}).strict();
const completeDiscovery = z.object({type: z.literal("complete-discovery"), limitation: z.string().trim().min(1).max(300).optional()}).strict();
const ingestDiscovery = lightweightBatchSchema.safeExtend({type:z.literal("ingest-discovery")}).strict();
const appendDiscovery = z.object({
  type: z.literal("append-discovery"),
  properties: z.array(suppliedSourcePropertySchema).max(12).default([]),
  candidates: z.array(discoveryCandidateSchema).max(100).default([]),
  passes: discoveryPassesSchema.default([])
}).strict().refine(op => op.properties.length + op.candidates.length + op.passes.length > 0, "Empty discovery batch");
export const refineWorkspaceInputSchema = z.object({
  sessionId: z.string().uuid().describe("Current chat’s active workspace ID, or a past workspace explicitly selected by the user. Never reuse a remembered ID for a new search."),
  expectedRevision: z.number().int().positive(),
  chatgptResponse:chatgptDebugSchema.optional(),
  presentation:z.enum(["favorite-receipt","widget","compact","widget-preparation"]).optional().describe("Use compact for conversational criteria-only edits: small saved mutation receipt, no repeated property inventory. Widget is for UI controls; widget-preparation for initial discovery review."),
  operations: z.array(z.discriminatedUnion("type", [add, change, setNumericThreshold, purchasePriceRange, restoreOriginalCriteria, remove, setTransaction, attachClaim, assessSavedObservations, propertyResearchSchema, recordAttempt, appendDiscovery, completeDiscovery, appendRaw, updateContext, attachVisuals, ingestDiscovery, schoolResearchOperation, favoriteOperation])).min(1).max(15)
}).strict();
export const getWorkspaceInputSchema = z.object({ sessionId: z.string().uuid().describe("Current chat’s active workspace ID or a prior workspace explicitly selected by the user; never silently resume another chat’s workspace.") }).strict();

function requireWorkspace(id: string) {
  const workspace = sessions.read(id);
  if (!workspace) throw new Error("WORKSPACE_UNAVAILABLE: HomeLens workspace not found or expired. No changes were saved.");
  return workspace;
}
export function getHomeWorkspace(raw: z.input<typeof getWorkspaceInputSchema>) {
  const data = getWorkspaceInputSchema.parse(raw);
  return requireWorkspace(data.sessionId).snapshot;
}
/** Internal server-only transition. Never accept caller-submitted geocodes as
 * listing coordinates, and never mutate a workspace merely by viewing a map. */
export function saveWorkspaceAddressEstimates(sessionId:string,expectedRevision:number,locations:readonly MapLocation[]){
  const current=requireWorkspace(sessionId);
  if(current.revision!==expectedRevision)throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace.");
  const estimates={...current.addressEstimates};
  let added=0;
  const s=current.snapshot.structuredContent;
  for(const location of locations){
    const estimate=location.point?.estimate;
    if(location.status!=="located"||location.point?.kind!=="address-estimate"||!estimate||
      !mapPointValid(estimate)||!sourceSchema.safeParse(estimate.source).success)continue;
    const candidate=s.propertyResults.find(r=>decisionIdentity(r)===location.id);
    const key=candidate?.canonicalProperty.representativeSourceId;
    const p=s.properties.find(p=>sourceIdentity(p.source)===key);
    if(!p||!key||p.address!==estimate.address||p.city!==estimate.city||p.state!==estimate.state||estimates[key])continue;
    estimates[key]=clone(estimate);added++;
  }
  if(!added)return {result:current.snapshot,added};
  const updated={...current,addressEstimates:estimates,revision:current.revision+1};
  const snapshot=output(sessionId,updated);
  sessions.replace(sessionId,expectedRevision,{...updated,snapshot});
  return {result:snapshot,added};
}
export const getDiscoveryDebugInputSchema=getWorkspaceInputSchema.extend({expectedRevision:z.number().int().positive()}).strict();
export function getHomeDiscoveryDebug(raw:z.input<typeof getDiscoveryDebugInputSchema>){
  const data=getDiscoveryDebugInputSchema.parse(raw);
  const current=requireWorkspace(data.sessionId);
  if(current.revision!==data.expectedRevision)throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before requesting its debug archive.");
  return {workspace:current.snapshot.structuredContent.workspace,archive:clone(current.chatgptDebug),receipt:chatgptDebugReceipt(current.chatgptDebug)};
}
/** Audit received lightweight facts against current canonical and presentation models. */
export function getHomeInputDebug(raw:z.input<typeof getDiscoveryDebugInputSchema>){
  const data=getDiscoveryDebugInputSchema.parse(raw),current=requireWorkspace(data.sessionId);
  if(current.revision!==data.expectedRevision)throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before requesting its input archive.");
  const snapshot=current.snapshot.structuredContent;
  const stored=new Map(snapshot.properties.flatMap(p=>p.dossier?.claims??[]).map(c=>[c.observationId,c]));
  const shown=new Map(snapshot.textPresentation.properties.flatMap(p=>p.observations).map(c=>[c.observationId,c]));
  const lineage=current.inputArchive.flatMap(entry=>{
    if(entry.status!=="retained")return [];
    const batches=entry.tool==="submit_discovered_homes"?[lightweightSearchInputSchema.parse(entry.arguments)]:
      entry.tool==="refine_home_workspace"?refineWorkspaceInputSchema.parse(entry.arguments).operations.filter(op=>op.type==="ingest-discovery"):[];
    return batches.flatMap(batch=>normalizeLightweightBatch({listings:batch.listings}).properties.flatMap(p=>(p.dossier?.claims??[]).map(c=>{
      const saved=stored.get(c.observationId),presented=shown.get(c.observationId??null);
      return {revision:entry.revision,address:p.address,observationId:c.observationId,label:c.label,originalValue:c.originalValue,
        normalizedKey:c.key,canonical:!saved?"missing":saved.originalValue===c.originalValue&&saved.label===c.label&&saved.originalUnits===c.originalUnits&&saved.qualifier===c.qualifier&&saved.sourceText===c.sourceText&&saved.effectiveDate===c.effectiveDate&&saved.listingEventId===c.listingEventId&&sourceIdentity(saved.source)===sourceIdentity(c.source)&&saved.source.url===c.source.url&&saved.source.observedAt===c.source.observedAt?"preserved":"changed",
        presentation:!presented?"missing":presented.value===c.originalValue&&presented.label===c.label&&presented.units===(c.originalUnits??c.units??null)&&presented.qualifier===c.qualifier&&presented.sourceText===(c.sourceText??null)&&presented.effectiveDate===(c.effectiveDate??null)&&presented.listingEventId===(c.listingEventId??null)&&sourceIdentity(presented.source)===sourceIdentity(c.source)&&presented.source.url===c.source.url&&presented.source.observedAt===c.source.observedAt?"preserved":"changed"};
    })));
  });
  return {workspace:snapshot.workspace,archive:clone(current.inputArchive),receipt:inputArchiveReceipt(current.inputArchive),
    lineage:{scope:"retained lightweight submissions compared with current canonical state and full text model; not host final prose",received:lineage.length,
      canonicalPreserved:lineage.filter(f=>f.canonical==="preserved").length,presentationPreserved:lineage.filter(f=>f.presentation==="preserved").length,facts:lineage}};
}
export function showHomeWorkspace(raw: z.input<typeof getWorkspaceInputSchema>) {
  const response = getHomeWorkspace(raw);
  if (response.structuredContent.workspace.phase === "collecting")
    throw new Error("DISCOVERY_IN_PROGRESS: reconcile batches and complete-discovery before showing.");
  return response;
}
export function refineHomeWorkspace(raw: z.input<typeof refineWorkspaceInputSchema>,submitted:unknown=raw, origin:"caller"|"server"="caller") {
  const data = refineWorkspaceInputSchema.parse(raw);
  const current = requireWorkspace(data.sessionId);
  if (current.revision !== data.expectedRevision) {
    throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before applying this change.");
  }
  const favoriteChanges=data.operations.filter(op=>op.type==="set-favorite");
  if(data.presentation==="favorite-receipt"&&(favoriteChanges.length!==data.operations.length||data.chatgptResponse))throw new Error("FAVORITE_SCOPE: compact receipts are only for favorites-only updates.");
  if(favoriteChanges.length && favoriteChanges.length!==data.operations.length)throw new Error("FAVORITE_SCOPE: save favorites separately from search or evidence changes.");
  const schoolOperation=data.operations.find(op=>op.type==="record-nearby-school-research");
  if(schoolOperation&&data.operations.length!==1)throw new Error("SCHOOL_RESEARCH_SCOPE: submit school results as a separate atomic revision.");
  const schoolResearch=schoolOperation?applySchoolResearch(current.snapshot.structuredContent.schoolResearch,schoolOperation,selectWorkspaceInput(current.state),origin):current.schoolResearch;
  const operations=data.operations.flatMap(op=>{
    if(op.type==="assess-saved-observations"){
      const saved=selectWorkspaceInput(current.state);
      const seen=new Set<string>();
      return op.assessments.flatMap(a=>{
        const criterion=saved.criteria.find(c=>c.id===a.criterionId&&c.importance!=="open"&&(c.field==="qualitative"||c.field==="viewDescription")&&!propertyRadius(c));
        if(!criterion)throw new Error("Unknown or non-qualitative criterion for saved observation review");
        const matches=saved.properties.flatMap(p=>(p.dossier?.claims??[]).filter(c=>c.observationId===a.observationId&&reviewableObservation(c)&&sameAssessmentRecord(c.source,p.source)).map(basis=>({p,basis})));
        if(matches.length!==1)throw new Error("Missing, ambiguous or ineligible saved observation");
        const {p,basis}=matches[0];
        const assessment={criterionId:criterion.id,userText:criterion.userText,target:criterion.target,polarity:a.polarity};
        const id="review:"+createHash("sha256").update(JSON.stringify([basis.observationId,assessment])).digest("hex");
        if(seen.has(id)||(p.dossier?.claims??[]).some(c=>c.observationId===id))return [];
        seen.add(id);
        const claim=dossierClaimSchema.parse({key:"criterionAssessment",category:"feature",label:basis.label,value:basis.value,
          qualifier:basis.qualifier,source:basis.source,sourceText:basis.sourceText,assessment,assessmentBasis:basis.observationId,
          effectiveDate:basis.effectiveDate,listingEventId:basis.listingEventId,observationId:id});
        return [{type:"attach-evidence" as const,propertyPublisher:p.source.publisher,propertySourceId:p.source.recordId,claim}];
      });
    }
    if(op.type!=="attach-property-research")return [op];
    const candidate=current.snapshot.structuredContent.propertyResults.find(p=>decisionIdentity(p)===op.propertyId);
    if(!candidate)throw new Error("Unknown canonical property for research");
    const {provider,sourceId}=candidate.decision.property;
    const existing=selectWorkspaceInput(current.state).properties.find(p=>p.source.publisher===provider&&p.source.recordId===sourceId)?.dossier?.claims??[];
    const seen=new Set(existing.map(c=>c.observationId));
    return normalizePropertyResearch(op).filter(c=>{if(seen.has(c.observationId))return false;seen.add(c.observationId);return true;})
      .map(claim=>({type:"attach-evidence" as const,propertyPublisher:provider,propertySourceId:sourceId,claim}));
  });
  const updated = reduceWorkspace(current, operations, new Date().toISOString());
  const validPropertyIds=current.snapshot.structuredContent.propertyResults.map(decisionIdentity);
  for(const change of favoriteChanges)updated.favoritePropertyIds=setFavorite(updated.favoritePropertyIds,validPropertyIds,change.propertyId,change.favorite);
  updated.schoolResearch=schoolResearch;
  const discovered=data.operations.some(op=>op.type==="ingest-discovery"||op.type==="append-discovery");
  // Only search turns (or explicit research text supplied on a refinement) add
  // an archive entry. Criteria-only edits never overwrite the prior response.
  if(discovered||data.chatgptResponse)updated.chatgptDebug=appendChatGPTDebug(current.chatgptDebug,updated.revision,
    discovered?"additional-discovery":"refinement",data.chatgptResponse);
  if(origin==="caller")updated.inputArchive=appendInputArchive(current.inputArchive,updated.revision,"refine_home_workspace",submitted);
  const snapshot = output(data.sessionId, updated);
  if (updated.phase === "ready" && handoffIssues(snapshot, selectWorkspaceInput(updated.state)).length) {
    throw new Error("DISCOVERY_INCOMPLETE: reconcile search-pass identities or complete with explicit limitation");
  }
  // A new source can change a card ID; preserve the favorite only if every
  // old source remains on exactly one new card. Never migrate to a split.
  const cards=(results:typeof snapshot.structuredContent.propertyResults)=>results.map(r=>({id:decisionIdentity(r),sourceRecordIds:r.canonicalProperty?.sourceRecordIds??[decisionIdentity(r)]}));
  updated.favoritePropertyIds=remapFavoriteIds(updated.favoritePropertyIds,cards(current.snapshot.structuredContent.propertyResults),cards(snapshot.structuredContent.propertyResults));
  snapshot.structuredContent.favorites=projectFavorites(updated.favoritePropertyIds,snapshot.structuredContent.propertyResults.map(decisionIdentity));
  sessions.replace(data.sessionId, current.revision, { ...updated, snapshot });
  return clone(snapshot);
}

/** Pure revision transition: validation and all operations succeed together or
 * no state is published. A caller supplies the observation-attempt clock. */
function reduceWorkspace(current: Workspace, operations: Exclude<z.infer<typeof refineWorkspaceInputSchema>["operations"][number], {type:"attach-property-research"|"assess-saved-observations"}>[], now: string): Workspace {
  const next = selectWorkspaceInput(current.state);
  let phase = current.phase;
  let discoveryLimitation = current.discoveryLimitation;
  const attempts = clone(current.attempts);
  let rawEvidence = clone(current.state.rawEvidence);
  for (const operation of operations) {
    if (operation.type === "set-favorite") {
      // Applied to canonical IDs against the saved pre-transition snapshot.
      continue;
    } else if (operation.type === "record-nearby-school-research") {
      // Validated against the saved plan before reduction; no listing facts are mutated.
      continue;
    } else if (operation.type === "update-search-context") {
      next.searchContext = updateSearchContext(next.searchContext, operation);
    } else if (operation.type === "attach-property-visuals") {
      const property = next.properties.find(p => p.source.recordId === operation.propertySourceId && p.source.publisher === operation.propertyPublisher);
      if (!property) throw new Error("Unknown property for visual evidence");
      if (operation.coordinates) {
        const source = operation.coordinates.source;
        if (source.publisher !== property.source.publisher || source.recordId !== property.source.recordId || source.url !== property.source.url)
          throw new Error("Coordinates must be attributed to the same property record");
        if (property.dossier?.coordinates && JSON.stringify(property.dossier.coordinates) !== JSON.stringify(operation.coordinates))
          throw new Error("Existing coordinates cannot be overwritten");
        property.dossier = {...(property.dossier ?? {claims:[]}), coordinates:operation.coordinates};
      }
      if (operation.photo) {
        if (property.photo && JSON.stringify(property.photo) !== JSON.stringify(operation.photo))
          throw new Error("Existing photo cannot be overwritten");
        property.photo=operation.photo;
      }
    } else if (operation.type === "append-raw-evidence") {
      rawEvidence = appendRawEvidence(rawEvidence, operation.entries);
    } else if (operation.type === "complete-discovery") {
      phase = operation.limitation ? "partial" : "ready";
      discoveryLimitation = operation.limitation;
    } else if (operation.type === "add") {
      if (next.criteria.some(c => c.id === operation.criterion.id)) throw new Error("Criterion ID already exists");
      next.criteria.push(operation.criterion);
    } else if (operation.type === "set-importance") {
      const criterion = next.criteria.find(c => c.id === operation.criterionId);
      if (!criterion) throw new Error("Unknown criterion: " + operation.criterionId);
      criterion.importance = operation.importance;
      if (operation.weight !== undefined) criterion.weight = operation.weight;
    } else if (operation.type === "set-numeric-threshold") {
      const criterion = next.criteria.find(c => c.id === operation.criterionId);
      if (!criterion) throw new Error("Unknown criterion: " + operation.criterionId);
      if (criterion.comparison === "requires-verification")
        throw new Error("Cannot change a numeric threshold on a qualitative criterion");
      criterion.threshold = operation.threshold;
      criterion.userText = operation.userText;
      criterion.target = operation.target;
    } else if (operation.type === "set-purchase-price-range") {
      if(next.transactionIntent!=="buy")throw new Error("Purchase price range requires Buy mode");
      // Explicit range edits replace existing mandatory purchase bounds only.
      const previous=next.criteria.filter(c=>c.field==="askingPrice"&&c.importance==="must");
      next.criteria=next.criteria.filter(c=>!(c.field==="askingPrice"&&c.importance==="must"));
      for(const [comparison,threshold] of [["at-least",operation.minimum],["at-most",operation.maximum]] as const){
        if(threshold===null)continue;
        const existing=previous.find(c=>c.comparison===comparison);
        const base="purchase-price-"+comparison;
        let id=existing?.id??base;
        for(let suffix=2;next.criteria.some(c=>c.id===id);suffix++)id=base+"-"+suffix;
        const label="Purchase price "+(comparison==="at-least"?"at least":"at most")+" $"+threshold.toLocaleString("en-US",{maximumFractionDigits:2});
        next.criteria.push({id,field:"askingPrice",comparison,threshold,importance:"must",userText:label,target:label});
      }
      if(!next.criteria.length&&previous.length)next.criteria.push({...previous[0]!,importance:"open"});
    } else if (operation.type === "restore-original-criteria") {
      // Restore only the original requirements; preserve every later observation,
      // investigation attempt, transaction selection and property.
      next.criteria = clone(current.originalCriteria);
    } else if (operation.type === "set-transaction") {
      next.transactionIntent = operation.transactionIntent;
      next.transactionIntentConfirmedByUser = true;
    } else if (operation.type === "record-investigation-attempt") {
      const knownProperty = next.properties.some(p =>
        p.source.recordId === operation.propertySourceId &&
        p.source.publisher === operation.propertyPublisher);
      const knownCriterion = operation.criterionId===MARKET_STATUS_RESEARCH_ID || next.criteria.some(c => c.id === operation.criterionId);
      if (!knownProperty || !knownCriterion)
        throw new Error("Unknown property or criterion for investigation attempt");
      if (attempts.some(attempt =>
        attempt.propertySourceId === operation.propertySourceId &&
        attempt.propertyPublisher === operation.propertyPublisher &&
        attempt.criterionId === operation.criterionId))
        throw new Error("An investigation attempt is already recorded");
      if (attempts.length >= 100) throw new Error("Investigation-attempt limit reached");
      attempts.push({
        propertySourceId: operation.propertySourceId,
        propertyPublisher: operation.propertyPublisher,
        criterionId: operation.criterionId,
        outcome: operation.outcome,
        checkedAt: now
      });
    } else if(operation.type==="ingest-discovery"){
      const {type:_,...batch}=operation;
      const incoming=normalizeLightweightBatch(batch);
      rawEvidence=appendRawEvidence(rawEvidence,incoming.rawEvidence);
      for(const [index,p] of incoming.properties.entries()){
        const prior=next.properties.find(item=>sourceIdentity(item.source)===sourceIdentity(p.source));
        if(!prior){next.properties.push(p);continue;}
        const identityField=prior.source.url!==p.source.url?"source.url":prior.address.trim().toLowerCase()!==p.address.trim().toLowerCase()?"address":
          prior.city!==p.city?"city":prior.state!==p.state?"state":null;
        if(identityField)throw new DiscoveryImportError("IMPORT_SOURCE_IDENTITY_CONFLICT",index,identityField,"Existing source identity has a different listing URL or address; retain the original identity and do not overwrite it.");
        const claims=[...(prior.dossier?.claims??[])];
        for(const c of p.dossier?.claims??[]){
          if(!claims.some(existing=>existing.observationId===c.observationId))claims.push(c);
        }
        if(claims.length>80)throw new DiscoveryImportError("IMPORT_CLAIM_CAPACITY",index,"facts","Combined source facts exceed the saved record limit; send fewer new observations without removing existing evidence.");
        if(p.photo&&prior.photo&&JSON.stringify(p.photo)!==JSON.stringify(prior.photo))throw new DiscoveryImportError("IMPORT_PHOTO_CONFLICT",index,"photo","Existing photo cannot be overwritten; omit the replacement photo to append facts only.");
        if(p.photo&&!prior.photo)prior.photo=p.photo;
        const existingPoint=prior.dossier?.coordinates,incomingPoint=p.dossier?.coordinates;
        // A repeated observation of the exact same point is not an overwrite.
        // Preserve the first attributed point, including its source timestamp.
        if(existingPoint&&incomingPoint&&(existingPoint.latitude!==incomingPoint.latitude||existingPoint.longitude!==incomingPoint.longitude||
          sourceIdentity(existingPoint.source)!==sourceIdentity(incomingPoint.source)||existingPoint.source.url!==incomingPoint.source.url))
          throw new DiscoveryImportError("IMPORT_COORDINATES_CONFLICT",index,"coordinates","Existing coordinates cannot be overwritten; omit the replacement point to append facts only.");
        prior.dossier={...prior.dossier,claims,...(incomingPoint&&!existingPoint?{coordinates:incomingPoint}:{})};
      }
      if(incoming.searchContext)next.searchContext=updateSearchContext(next.searchContext,incoming.searchContext);
      if(incoming.discoveryPasses?.length)next.discoveryPasses=discoveryPassesSchema.parse([...(next.discoveryPasses??[]),...incoming.discoveryPasses]);
      // Ingestion receipt is not an upstream acquisition manifest. Preserve
      // existing trace/manifest and mark completeness unknown instead of minting claims.
      if(next.discoveryAudit)next.discoveryAudit={...next.discoveryAudit,coverageIncomplete:true};
      phase="partial";discoveryLimitation="Lightweight discovery appended; upstream coverage and acquisition completeness unknown.";
    } else if (operation.type === "append-discovery") {
      if (phase === "ready") { phase = "partial"; discoveryLimitation = "Additional discovery appended; reconcile handoff."; }
      // Merge by the same source identity used by ranking. A metadata entry
      // may be promoted to a full property, but existing facts are not replaced.
      const propertyKey = (p: SourcedRankingInput["properties"][number]) =>
        sourceIdentity(p.source);
      type Candidate = z.infer<typeof discoveryCandidateSchema>;
      const key = (c: Candidate) => sourceIdentity(c);
      const ledger = new Map<string, Candidate>(
        (next.discoveryAudit?.candidates ?? []).map(c => [key(c), c]));
      const traced = new Set([...(next.discoveryPasses??[]),...operation.passes].flatMap(pass=>pass.candidates.map(sourceIdentity)));
      const newIds=[...operation.properties.map(propertyKey),...operation.candidates.map(key)].filter(id=>
        !next.properties.some(p=>propertyKey(p)===id)&&(!ledger.has(id)||operation.properties.some(p=>propertyKey(p)===id)));
      if(newIds.some(id=>!traced.has(id)))throw new Error("DISCOVERY_PASS_REQUIRED: append-discovery must include an actual pass for every newly introduced source identity, or reference a previously traced identity");
      const coverageIncomplete = !next.discoveryAudit || !!next.discoveryAudit.coverageIncomplete ||
        next.properties.some(p => !ledger.has(propertyKey(p)));
      const mergeAcquired=(old:NonNullable<Candidate["acquiredClaims"]>, added:NonNullable<Candidate["acquiredClaims"]>)=>{
        const all=new Map(old.map(o=>[o.id,o]));
        for(const o of added){
          const prior=all.get(o.id);
          if(prior && (prior.key!==o.key || prior.disposition!==o.disposition))throw new Error("Conflicting acquisition observation ID");
          all.set(o.id,o);
        }
        if(all.size>160)throw new Error("Acquisition observation capacity exceeded");
        return [...all.values()];
      };
      const merge = (c: Candidate) => {
        const prior = ledger.get(key(c));
        if (prior && prior.address.trim().toLowerCase() !== c.address.trim().toLowerCase())
          throw new Error("Conflicting address for discovery identity");
        ledger.set(key(c), prior ? {
          ...c, ...prior,
          discoveredFields: [...new Set([...prior.discoveredFields, ...c.discoveredFields])],
          ...(prior.acquiredClaims || c.acquiredClaims ? {acquiredClaims:mergeAcquired(prior.acquiredClaims??[],c.acquiredClaims??[])}:{})
        } : c);
      };
      for (const p of operation.properties) {
        if (next.properties.some(existing => propertyKey(existing) === propertyKey(p)))
          throw new Error("Property already retained; attach evidence rather than overwrite");
        next.properties.push(p);
      }
      for (const c of operation.candidates) merge(c);
      for (const p of next.properties) {
        merge({ address: p.address, publisher: p.source.publisher,
          recordId: p.source.recordId, sourceUrl: p.source.url,
          observedAt: p.source.observedAt, discoveredFields: [] });
      }
      next.discoveryAudit = { candidates: [...ledger.values()], coverageIncomplete };
      if (operation.passes.length) next.discoveryPasses = discoveryPassesSchema.parse([
        ...(next.discoveryPasses ?? []), ...operation.passes
      ]);
    } else if (operation.type === "attach-evidence") {
      const property = next.properties.find(p =>
        p.source.recordId === operation.propertySourceId &&
        p.source.publisher === operation.propertyPublisher);
      if (!property) throw new Error("Unknown property for investigation evidence");
      const existing = property.dossier?.claims ?? [];
      if(operation.claim.observationId && existing.some(c=>c.observationId===operation.claim.observationId &&
        sourceIdentity(c.source)===sourceIdentity(operation.claim.source)))throw new Error("Duplicate acquisition observation ID");
      if (existing.some(c => c.key === operation.claim.key &&
          (!c.assessment || !operation.claim.assessment ||
            (assessmentKey(c.assessment)===assessmentKey(operation.claim.assessment) &&
              c.assessment.polarity===operation.claim.assessment.polarity &&
              c.sourceText===operation.claim.sourceText && c.qualifier===operation.claim.qualifier)) &&
          c.source.publisher === operation.claim.source.publisher &&
          c.source.recordId === operation.claim.source.recordId &&
          c.source.url === operation.claim.source.url &&
          !enrichesAskingCurrency(c,operation.claim) &&
          !enrichesFeatureWording(c,operation.claim) &&
          !(c.observationId && operation.claim.observationId && c.observationId!==operation.claim.observationId) &&
          // A distinct explicitly dated asking observation on the same listing
          // page may represent a price update. Preserve rather than replace.
          !(operation.claim.category === "price" && operation.claim.effectiveDate &&
            operation.claim.listingEventId &&
            (operation.claim.effectiveDate !== c.effectiveDate ||
             operation.claim.listingEventId !== c.listingEventId ||
             operation.claim.value !== c.value || operation.claim.units !== c.units)))) {
        throw new Error("Duplicate evidence claim for this source; do not overwrite existing observations");
      }
      if (existing.length >= 80) throw new Error("Property evidence claim limit reached");
      property.dossier = {
        ...(property.dossier ?? {}),
        claims: [...existing, operation.claim]
      };
    } else {
      const index = next.criteria.findIndex(c => c.id === operation.criterionId);
      if (index < 0) throw new Error("Unknown criterion: " + operation.criterionId);
      next.criteria.splice(index, 1);
    }
  }
  const valid = accumulatedRankingInputSchema.parse(next);
  return { addressEstimates:current.addressEstimates, state: normalizeWorkspace(valid, rawEvidence), originalCriteria: current.originalCriteria,
    revision: current.revision + 1, favoritePropertyIds: [...current.favoritePropertyIds], attempts, schoolResearch:current.schoolResearch, phase, discoveryLimitation,chatgptDebug:current.chatgptDebug,inputArchive:current.inputArchive };
}
