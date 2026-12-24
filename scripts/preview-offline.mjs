import {readFileSync,mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {replayCapture} from "./offline-capture.mjs";
import {buildOfflinePreview,buildWidgetPreview} from "./offline-preview-html.mjs";

const args=process.argv.slice(2),noOpen=args.includes("--no-open"),qa=args.includes("--qa"),schoolResults=args.find(a=>a.startsWith("--school-results="))?.slice(17),prefer=args.filter(a=>a.startsWith("--prefer=")).map(a=>a.slice(9)),files=args.filter(a=>a!=="--no-open"&&a!=="--qa"&&!a.startsWith("--prefer=")&&!a.startsWith("--school-results="));
if(files.length!==1){console.error("Usage: npm run preview:offline -- INPUT.json [--prefer=CRITERION_ID ...] [--school-results=OPERATION.json] [--qa] [--no-open]");process.exit(2);}
try{
  const capture=await replayCapture(files[0],{includeWidget:true,prefer,schoolResults});
  const html=readFileSync(new URL("../dist/chatgpt/index.html",import.meta.url),"utf8");
  const dir=mkdtempSync(join(tmpdir(),"homelens-preview-"));
  const output=join(dir,"HomeLens-preview.html"),report=join(dir,"HomeLens-comparison.md");
  writeFileSync(output,qa?buildOfflinePreview(capture,html):buildWidgetPreview(capture,html),{mode:0o600});
  writeFileSync(report,capture.report.markdown,{mode:0o600});
  console.log(JSON.stringify(capture.metrics));
  console.log("Preview: "+output+"\nReport: "+report+"\nPrivate temporary copies; delete the folder when finished.");
  if(!noOpen){
    const command=process.platform==="darwin"?"open":process.platform==="win32"?"explorer":"xdg-open";
    const result=spawnSync(command,[output],{stdio:"ignore",timeout:5000});
    if(result.error||result.status!==0)console.log("Open the preview HTML manually in your browser.");
  }
}catch(error){console.error("Offline preview failed: "+error.message);process.exitCode=1;}
