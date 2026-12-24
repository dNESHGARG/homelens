import test from "node:test";
import assert from "node:assert/strict";
import {createMountRecovery,workspaceIdFromToolInput,MOUNT_RESULT_WAIT_MS} from "../clients/chatgpt/mount-recovery.ts";
const id="1098176b-4d65-46b3-b866-66bcff6bc67a",other="2098176b-4d65-46b3-b866-66bcff6bc67a";
function harness(){
  let next=0;const timers=new Map(),calls=[];
  const recovery=createMountRecovery(id=>calls.push(id),(fn,delay)=>{assert.equal(delay,MOUNT_RESULT_WAIT_MS);timers.set(++next,fn);return next;},n=>timers.delete(n));
  return {recovery,calls,timers,run:()=>{for(const [n,fn] of [...timers]){timers.delete(n);fn();}}};
}
test("complete saved workspace input recovers once after missing result, even if input precedes connect",()=>{
  const h=harness();
  assert.equal(workspaceIdFromToolInput({sessionId:"malformed"}),undefined);
  h.recovery.input({sessionId:id});
  h.run();assert.equal(h.timers.size,0);assert.deepEqual(h.calls,[]);
  h.recovery.connected();assert.equal(h.timers.size,1);
  h.recovery.input({sessionId:id});assert.equal(h.timers.size,1);
  h.run();h.run();h.recovery.input({sessionId:id});h.run();
  assert.deepEqual(h.calls,[id]);
});
test("normal result cancels recovery; a newer workspace supersedes the old timer",()=>{
  const h=harness();h.recovery.connected();h.recovery.input({sessionId:id});h.recovery.result();h.run();
  assert.deepEqual(h.calls,[]);
  h.recovery.input({sessionId:other});h.run();assert.deepEqual(h.calls,[other]);
  h.recovery.input({sessionId:id});h.recovery.dispose();h.run();assert.deepEqual(h.calls,[other]);
});
