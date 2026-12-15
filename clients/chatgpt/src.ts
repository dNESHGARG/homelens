import { App } from "@modelcontextprotocol/ext-apps";

type PreviewResult = {
  structuredContent?: {
    criteria?: { transaction?: "buy" | "rent"; city?: string };
    message?: string;
    dataStatus?: string;
  };
};

const transaction = document.querySelector<HTMLSelectElement>("#transaction")!;
const city = document.querySelector<HTMLInputElement>("#city")!;
const status = document.querySelector<HTMLDivElement>("#status")!;
const submit = document.querySelector<HTMLButtonElement>("#submit")!;
const form = document.querySelector<HTMLFormElement>("#search-form")!;

function render(result: PreviewResult): void {
  const data = result.structuredContent;
  if (!data?.criteria) return;
  if (data.criteria.transaction === "buy" || data.criteria.transaction === "rent")
    transaction.value = data.criteria.transaction;
  if (typeof data.criteria.city === "string") city.value = data.criteria.city;
  status.textContent = data.message ?? "Preview ready. No listings have been searched.";
}

const app = new App({ name: "HomeLens", version: "0.1.0" });
// Register before connecting so the initial tool result is never lost.
app.ontoolresult = (result) => render(result as PreviewResult);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submit.disabled = true;
  status.textContent = "Updating search preview…";
  try {
    const result = await app.callServerTool({
      name: "preview_home_search",
      arguments: { transaction: transaction.value, city: city.value.trim() }
    });
    if (result.isError) throw new Error("Tool returned an error");
    render(result as PreviewResult);
  } catch {
    status.textContent = "Unable to update preview. Please try again.";
  } finally {
    submit.disabled = false;
  }
});

app.connect()
  .then(() => { if (status.textContent === "Connecting to ChatGPT…") status.textContent = "Connected. Preview your search criteria."; })
  .catch(() => { status.textContent = "The interactive host connection is unavailable."; submit.disabled = true; });
