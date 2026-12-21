// Use the same in-memory MCP replay as the visual preview.
import {replayCapture} from "./offline-capture.mjs";
const files=process.argv.slice(2);
if(!files.length){console.error("Usage: npm run replay:offline -- INPUT.json [INPUT.json ...]");process.exit(2);}
try{
  for(const path of files)console.log(JSON.stringify((await replayCapture(path)).metrics));
}catch(error){console.error("Offline replay failed: "+error.message);process.exitCode=1;}
