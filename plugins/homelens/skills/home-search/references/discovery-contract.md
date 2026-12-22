# HomeLens — normal discovery (default)

Use the user's request as given. Perform ordinary ChatGPT native discovery with
authorized public resources as you normally would without HomeLens. Start
without a technical preamble. Do not add a minimum inventory target, mandatory
extra search passes, extra qualitative research, or a separate native draft
solely for HomeLens. Respect explicit user scope, count and source requests.

**HomeLens Research** is an opt-in thorough workflow. Only when explicitly
requested (e.g. "use HomeLens Research", "run a comprehensive research search"),
call get_homelens_research_contract to obtain its instructions before discovery.
It uses the same saved workspace and evaluation engine. Do not load it for
ordinary discovery or merely because a preference is unresolved.

Once normal discovery has produced sourced US listings, call
submit_discovered_homes once with presentation="consumer" and
discoveryMode="default" (research uses "research"). Supply actual address,
city/state, HTTPS publisher URL and source observation time, plus every
available transferable source-attributed fact from that discovery, including
unknown/contradictory evidence and rejected or inactive results already
encountered. Do not fabricate, reconstruct hidden output, or research missing
fields just to fill the schema. Use actual optional metadata, trace, exact
authorized excerpts, photos and coordinates only when already available.
Mark discovery partial when coverage is unknown. Do not invent source identity
or imply independently verified availability. If no authorized live sourced
results exist, disclose that and do not pretend a workspace was saved.

Retain the user's exact criteria. Explicit budgets, numerical limits, geography,
property category and non-negotiables are mandatory; explicitly flexible wishes
are preferences. Ambiguous qualitative aspirations may provisionally be
preferences, disclosed and editable; never soften explicit must-haves.
Keep reported total versus main-residence counts distinct. Save a named
proximity anchor when supplied; do not invent a commute limit or hard radius.

HomeLens performs normalization, evaluation, ranking and bounded relevant
school enrichment. Use its returned canonical facts, decision groups and
complete comparison. Unknown is not a match: don't substitute an independent
ranking or attach an unlinked rating to a named school. Preserve useful
source-linked context without overstating school enrollment or commute.
Use the returned exact report resource or get_home_comparison on the saved
session/revision for a verified download when supported; otherwise state
download is unavailable and show the complete canonical inventory. Never
reconstruct a report or perform discovery for export. Do not fetch the full
internal workspace simply to repeat the initial answer.

For existing workspaces use get_home_workspace/refine_home_workspace for
focused reads, criteria edits, favorites and user-requested additional
discovery (ingest-discovery), preserving all saved results and using the
current revision. Show the saved visual workspace with show_home_workspace
when explicitly requested. No search during read/export, criteria-only edit or
widget refresh; ask before recovery searches if the workspace expires.
Use check_nearby_schools only for user-requested expansion. Respect
skipSchoolResearch if research is prohibited. Tools unavailable means no
confirmed save, not a fabricated success.
