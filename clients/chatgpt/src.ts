import { App } from "@modelcontextprotocol/ext-apps";

type Importance = "must" | "prefer" | "open";
type Criterion = { id: string; title: string; target: string; importance: Importance; sourceSupport: "unknown" };
type SearchState = { transaction: "buy" | "rent"; city: string; criteria: Criterion[] };
type DecisionDetail = { criterion: { id: string; userText: string }; status: "verified" | "contradicted" | "conflicting" | "unknown"; explanation: string; evidence: { source: { provider: string; reference: string; observedAt: string } }[]; nextAction?: string };
type PropertyDecisionOutput = { property: { address: string; provider: string; sourceId: string }; classification: "confirmed-property-fit" | "known-mismatch" | "needs-verification" | "excluded"; availability: "unknown"; criteria: DecisionDetail[]; dataWarnings: string[] };
type ComparisonOutput = {
  kind: "property-comparison";
  properties: PropertyDecisionOutput[];
  rows: { criterion: { id: string; userText: string; importance: Importance }; cells: {
    propertyKey: string; status: DecisionDetail["status"]; actual?: number; explanation: string;
    sourceReferences: { provider: string; reference: string; observedAt: string }[]; nextAction?: string
  }[] }[];
  summaries: { propertyKey: string; verifiedMusts: number; contradictedMusts: number;
    unknownMusts: number; conflictingMusts: number; excluded: boolean }[];
  disclosure: string;
};
type PreviewResult = { structuredContent?: ({ criteria: { transaction?: "buy" | "rent"; city?: string; criteria?: Criterion[] }; message?: string; dataStatus?: string } | PropertyDecisionOutput | ComparisonOutput) };
const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error("HomeLens element missing: " + selector);
  return element;
};
const city = $<HTMLInputElement>("#city");
const container = $<HTMLDivElement>("#criteria");
const count = $<HTMLSpanElement>("#criteria-count");
const summary = $<HTMLDivElement>("#summary");
const status = $<HTMLDivElement>("#status");
const submit = $<HTMLButtonElement>("#submit");
const newForm = $<HTMLFormElement>("#new-criterion");
const defaults: Criterion[] = [
  { id: "beds", title: "Bedrooms", target: "3–4", importance: "must", sourceSupport: "unknown" },
  { id: "baths", title: "Bathrooms", target: "3+", importance: "must", sourceSupport: "unknown" },
  { id: "area", title: "Living area", target: "2,000+ sq ft", importance: "prefer", sourceSupport: "unknown" },
  { id: "garage", title: "Garage", target: "2+ cars", importance: "must", sourceSupport: "unknown" },
  { id: "view", title: "Sunset water view", target: "Bay sunset view", importance: "prefer", sourceSupport: "unknown" }
];
const cloneDefaults = (): Criterion[] => defaults.map(item => ({ ...item }));
let search: SearchState = { transaction: "buy", city: "Oakland", criteria: cloneDefaults() };
let activeTab = "exact";
let connected = false;
let requestPending = false;
let assessedProperty: PropertyDecisionOutput | undefined;
let comparison: ComparisonOutput | undefined;

function updateStatus(message: string, error = false): void {
  status.textContent = message;
  status.setAttribute("role", error ? "alert" : "status");
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}
function renderCriterion(criterion: Criterion): HTMLElement {
  const card = element("div", "criterion");
  const top = element("div", "criterion-top");
  const title = element("span", "criterion-title", criterion.title);
  top.append(title);
  const controls = element("div", "criterion-controls");
  const importance = element("select");
  importance.setAttribute("aria-label", criterion.title + " importance");
  for (const [value, label] of [["must","Must have"],["prefer","Prefer"],["open","Open"]]) {
    const option = element("option", "", label);
    option.value = value; if (value === criterion.importance) option.selected = true;
    importance.append(option);
  }
  importance.addEventListener("change", () => {
    criterion.importance = importance.value as Importance;
    renderSummary();
  });
  const remove = element("button", "", "×");
  remove.type = "button";
  remove.title = "Remove " + criterion.title;
  remove.setAttribute("aria-label", "Remove " + criterion.title);
  remove.addEventListener("click", () => {
    search.criteria = search.criteria.filter(item => item.id !== criterion.id);
    renderCriteria();
  });
  controls.append(importance, remove);
  top.append(controls);
  const targetWrap = element("div", "criterion-target");
  const target = element("input");
  target.type = "text"; target.maxLength = 100; target.value = criterion.target;
  target.setAttribute("aria-label", criterion.title + " target");
  target.addEventListener("input", () => { criterion.target = target.value; renderSummary(); });
  targetWrap.append(target);
  const meta = element("div", "criterion-meta", "Evidence will be assessed per home");
  card.append(top, targetWrap, meta);
  return card;
}
function renderCriteria(): void {
  container.replaceChildren(...search.criteria.map(renderCriterion));
  count.textContent = search.criteria.length + " items";
  renderSummary();
}
function renderSummary(): void {
  search.city = city.value.trim();
  const chips = [
    (search.transaction === "buy" ? "Buying" : "Renting") + " · " + (search.city || "Choose location"),
    search.criteria.filter(item => item.importance === "must").length + " must-haves",
    search.criteria.filter(item => item.importance === "prefer").length + " preferences"
  ];
  summary.replaceChildren(...chips.map(text => element("span", "", text)));
}
function selectMode(mode: "buy" | "rent"): void {
  search.transaction = mode;
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  });
  renderSummary();
}
function showTab(tab: string): void {
  activeTab = tab;
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
    button.setAttribute("aria-selected", String(button.dataset.tab === tab));
  });
  const headings: Record<string, string> = {
    exact: "No confirmed matches yet", near: "No near matches yet", verify: "Nothing to verify yet"
  };
  const descriptions: Record<string, string> = {
    exact: "No properties have been retrieved. Confirmed matches require evidence for every must-have.",
    near: "Once live listings are available, homes with known trade-offs will be shown here without changing your criteria.",
    verify: "Properties missing evidence about a must-have will appear here, separate from confirmed matches."
  };
  const results = $<HTMLDivElement>("#results");
  if (comparison) {
    const items = comparison.properties.map((property, index) => ({
      property, key: property.property.provider + ":" + property.property.sourceId, index
    }));
    const table = element("div", "result-layout");
    const heading = element("strong", "", "Compare " + items.length + " supplied properties");
    const intro = element("p", "helper", comparison.disclosure);
    const headers = element("div", "compare-row");
    headers.append(element("strong", "", "Criterion"));
    for (const item of items) {
      const cell = element("div", "");
      cell.append(element("strong", "", item.property.property.address),
        element("p", "helper", "Property " + (item.index + 1) + ": " + item.key),
        element("p", "helper", "Attribute fit: " + item.property.classification.replaceAll("-", " ")));
      headers.append(cell);
    }
    table.append(headers);
    for (const row of comparison.rows) {
      const line = element("div", "compare-row");
      line.append(element("strong", "", row.criterion.userText +
        (row.criterion.importance === "must" ? " · Required" : " · Preference")));
      for (const cell of row.cells) {
        const wrapper = element("div", "compare-cell");
        wrapper.append(element("strong", "", cell.status),
          element("p", "", cell.explanation));
        for (const source of cell.sourceReferences) {
          wrapper.append(element("p", "helper", source.provider + "/" + source.reference +
            " · observed " + source.observedAt));
        }
        if (cell.nextAction) wrapper.append(element("p", "helper", "Verify: " + cell.nextAction));
        line.append(wrapper);
      }
      table.append(line);
    }
    results.replaceChildren(heading, intro, table);
    return;
  }
  const group = assessedProperty?.classification === "confirmed-property-fit" ? "exact" :
    assessedProperty?.classification === "known-mismatch" ? "near" : "verify";
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
    const badge = button.querySelector(".tab-count");
    if (badge) badge.textContent = assessedProperty && button.dataset.tab === group ? "1" : "0";
  });
  if (assessedProperty && tab === group) {
    const heading = element("strong", "", assessedProperty.property.address);
    const label = element("p", "", "Property attribute assessment: " + assessedProperty.classification.replaceAll("-", " ") + ". Availability: not verified.");
    const caption = element("p", "", "Source: " + assessedProperty.property.provider + " / " + assessedProperty.property.sourceId);
    const list = element("div", "result-layout");
    for (const item of assessedProperty.criteria) {
      const card = element("div", "criterion");
      card.append(element("strong", "", item.criterion.userText + " — " + item.status),
        element("p", "", item.explanation));
      for (const observation of item.evidence) {
        const source = observation.source;
        card.append(element("p", "helper", source.provider + " / " + source.reference + ", observed " + source.observedAt));
      }
      if (item.nextAction) card.append(element("p", "helper", "Verify: " + item.nextAction));
      list.append(card);
    }
    const warnings = element("p", "helper", assessedProperty.dataWarnings.length
      ? "Data limitations: " + assessedProperty.dataWarnings.join("; ")
      : "Property record only; listing activity is not established.");
    results.replaceChildren(heading, label, caption, list, warnings);
    return;
  }
  results.replaceChildren(
    element("div", "empty-art", "⌂"),
    element("strong", "", headings[tab] || headings.exact),
    element("p", "", descriptions[tab] || descriptions.exact)
  );
}
function render(result: PreviewResult): void {
  const response = result.structuredContent;
  if (!response) return;
  if ("kind" in response && response.kind === "property-comparison") {
    comparison = response;
    assessedProperty = undefined;
    $<HTMLSpanElement>("#data-indicator").textContent = "Comparison · supplied evidence";
    showTab("verify");
    updateStatus("Compared supplied properties. Active listing status is unknown; no overall winner inferred.");
    return;
  }
  if ("property" in response && Array.isArray(response.criteria)) {
    // Render explicitly handed-off evidence. This does not create a listing or map pin.
    assessedProperty = response;
    comparison = undefined;
    $<HTMLSpanElement>("#data-indicator").textContent = "Supplied property evidence";
    const group = assessedProperty.classification === "confirmed-property-fit" ? "exact" :
      assessedProperty.classification === "known-mismatch" ? "near" : "verify";
    showTab(group);
    updateStatus("Property evidence assessed. Current sale/rent availability is still unknown.");
    return;
  }
  if (!("criteria" in response) || Array.isArray(response.criteria)) return;
  comparison = undefined;
  assessedProperty = undefined;
  if (response.criteria.transaction === "buy" || response.criteria.transaction === "rent") {
    selectMode(response.criteria.transaction);
  }
  if (typeof response.criteria.city === "string") {
    city.value = response.criteria.city;
  }
  if (Array.isArray(response.criteria.criteria)) {
    // The server confirms the complete search state. Do not silently revert edits.
    search.criteria = response.criteria.criteria.map(item => ({ ...item }));
    renderCriteria();
  }
  renderSummary();
  updateStatus(("message" in response ? response.message : undefined) || "Search criteria reviewed. No live listing source is connected.");
}
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(button => {
  button.addEventListener("click", () => selectMode(button.dataset.mode as "buy" | "rent"));
});
document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
  button.addEventListener("click", () => showTab(button.dataset.tab || "exact"));
});
city.addEventListener("input", renderSummary);
$<HTMLButtonElement>("#reset").addEventListener("click", () => { search.criteria = cloneDefaults(); renderCriteria(); });
$<HTMLButtonElement>("#add").addEventListener("click", () => {
  newForm.hidden = false;
  $<HTMLInputElement>("#new-title").focus();
});
$<HTMLButtonElement>("#cancel").addEventListener("click", () => { newForm.hidden = true; newForm.reset(); });
newForm.addEventListener("submit", event => {
  event.preventDefault();
  const title = $<HTMLInputElement>("#new-title").value.trim();
  if (!title) return;
  const target = $<HTMLInputElement>("#new-target").value.trim();
  const importance = $<HTMLSelectElement>("#new-importance").value as Importance;
  search.criteria.push({ id: "custom-" + String(Date.now()) + "-" + String(search.criteria.length), title, target, importance, sourceSupport: "unknown" });
  newForm.reset(); newForm.hidden = true; renderCriteria();
});
const app = new App({ name: "HomeLens", version: "0.2.0" });
app.ontoolresult = value => render(value as PreviewResult);
submit.addEventListener("click", async () => {
  search.city = city.value.trim();
  if (search.city.length < 2) { updateStatus("Please enter a city or region with at least two characters.", true); city.focus(); return; }
  if (!connected || requestPending) { updateStatus("The ChatGPT tool connection is not available. Your criteria are still editable.", true); return; }
  requestPending = true; submit.disabled = true;
  updateStatus("Reviewing your criteria…");
  try {
    const result = await app.callServerTool({ name: "preview_home_search", arguments: { transaction: search.transaction, city: search.city, criteria: search.criteria.map(item => ({ ...item })) } });
    if (result.isError) throw new Error("Tool error");
    render(result as PreviewResult);
  } catch {
    updateStatus("Could not reach HomeLens preview. Your criteria have been preserved.", true);
  } finally { requestPending = false; submit.disabled = false; }
});
renderCriteria(); showTab(activeTab);
app.connect().then(() => {
  connected = true;
  updateStatus("Connected. Edit criteria and review your search. Live property retrieval is not yet enabled.");
}).catch(() => updateStatus("ChatGPT tool connection unavailable. You can still edit your criteria.", true));
