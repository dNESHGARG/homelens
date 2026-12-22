// Use the same in-memory MCP replay as the visual preview.
import {replayCapture} from "./offline-capture.mjs";
const args=process.argv.slice(2),schoolResults=args.find(a=>a.startsWith("--school-results="))?.slice(17),prefer=args.filter(a=>a.startsWith("--prefer=")).map(a=>a.slice(9)),files=args.filter(a=>!a.startsWith("--prefer=")&&!a.startsWith("--school-results="));
if(!files.length){console.error("Usage: npm run replay:offline -- INPUT.json [INPUT.json ...] [--prefer=CRITERION_ID ...] [--school-results=OPERATION.json]");process.exit(2);}
try{
  for(const path of files)console.log(JSON.stringify((await replayCapture(path,{prefer,schoolResults})).metrics));
}catch(error){console.error("Offline replay failed: "+error.message);process.exitCode=1;}
