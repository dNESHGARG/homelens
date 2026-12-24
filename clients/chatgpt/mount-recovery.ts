/** Recover only from a complete, valid show-workspace tool input. No polling
 * discovery, cross-session state or browser storage. The real result wins. */
export const MOUNT_RESULT_WAIT_MS=12000;
export function workspaceIdFromToolInput(args:unknown):string|undefined{
  if(!args||typeof args!=="object"||!("sessionId" in args))return undefined;
  const id=args.sessionId;
  return typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)?id:undefined;
}
export function createMountRecovery(recover:(id:string)=>void,
  schedule:(fn:()=>void,delay:number)=>ReturnType<typeof setTimeout>=setTimeout,
  cancel:(timer:ReturnType<typeof setTimeout>)=>void=clearTimeout){
  let id:string|undefined,connected=false,timer:ReturnType<typeof setTimeout>|undefined,attempted=false;
  const stop=()=>{if(timer!==undefined)cancel(timer);timer=undefined;};
  const arm=()=>{
    if(!id||!connected||attempted||timer!==undefined)return;
    timer=schedule(()=>{timer=undefined;if(!id||attempted)return;attempted=true;recover(id);},MOUNT_RESULT_WAIT_MS);
  };
  return {
    input(args:unknown){const next=workspaceIdFromToolInput(args);if(!next||next===id)return;
      stop();id=next;attempted=false;arm();},
    connected(){connected=true;arm();},
    result(){stop();attempted=true;},
    dispose(){stop();id=undefined;attempted=true;}
  };
}
