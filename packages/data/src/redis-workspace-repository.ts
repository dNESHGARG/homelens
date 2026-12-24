import {createCipheriv,createDecipheriv,createHmac,randomBytes} from "node:crypto";
import {gzipSync,gunzipSync} from "node:zlib";
import type {Revisioned} from "./workspace-repository.ts";

export class WorkspaceStorageError extends Error {
  readonly code:string;
  constructor(code:string,message:string){super(message);this.code=code;}
}
const unavailable=()=>new WorkspaceStorageError("WORKSPACE_STORAGE_UNAVAILABLE","Saved workspace storage is temporarily unavailable. Retry reading the saved workspace; do not repeat discovery.");
const uncertain=()=>new WorkspaceStorageError("WORKSPACE_COMMIT_UNCERTAIN","The storage acknowledgement was lost. Read the saved workspace before retrying; do not repeat discovery.");
// Both keys share a Redis hash tag. Server time keeps expiry independent of replica clocks.
// A full store rejects new sessions, rather than evicting an active user's workspace.
const SCRIPT=`
local key=KEYS[1]
local idx=KEYS[2]
local mode=ARGV[1]
local ttl=tonumber(ARGV[2])
local capacity=tonumber(ARGV[3])
local time=redis.call('TIME')
local now=tonumber(time[1])*1000+math.floor(tonumber(time[2])/1000)
local old=redis.call('GET',key)
if mode=='read' and not old then return {'missing'} end
if mode=='write' then
  local expected=tonumber(ARGV[4])
  if expected==0 then
    if old then return {'stale'} end
    redis.call('ZREMRANGEBYSCORE',idx,'-inf',now)
    if redis.call('ZCARD',idx)>=capacity then return {'capacity'} end
  else
    if not old then return {'missing'} end
    if tonumber(string.match(old,'^(%d+):'))~=expected then return {'stale'} end
  end
  redis.call('SET',key,ARGV[5],'PX',ttl)
else
  redis.call('PEXPIRE',key,ttl)
end
redis.call('ZREMRANGEBYSCORE',idx,'-inf',now)
redis.call('ZADD',idx,now+ttl,key)
redis.call('PEXPIRE',idx,ttl)
if mode=='read' then return {'ok',old} end
return {'ok'}
`;
const MAX_RAW=12*1024*1024,MAX_RECORD=1500000;
export interface RedisWorkspaceConfig {
  url:string; token:string; encryptionKey:string; namespace?:string;
  fetcher?:typeof fetch; ttlMs?:number; capacity?:number;
}
export interface AsyncWorkspaceStore<T extends Revisioned>{
  read(id:string):Promise<T|undefined>;
  commit(id:string,expectedRevision:number,value:T):Promise<void>;
}
export function createRedisWorkspaceStore<T extends Revisioned>(config:RedisWorkspaceConfig):AsyncWorkspaceStore<T>{
  let url:URL;
  try{url=new URL(config.url);}catch{throw new Error("Invalid workspace Redis HTTPS endpoint");}
  if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash)throw new Error("Invalid workspace Redis HTTPS endpoint");
  if(!config.token?.trim())throw new Error("Workspace Redis token required");
  if(!/^[A-Za-z0-9+/]{43}=$/.test(config.encryptionKey??""))throw new Error("Workspace encryption key must be a base64-encoded 32-byte key");
  const master=Buffer.from(config.encryptionKey,"base64");
  if(master.length!==32)throw new Error("Workspace encryption key must be 32 bytes");
  const derive=(label:string)=>createHmac("sha256",master).update(label).digest();
  const encryption=derive("homelens-workspace-encryption-v1"),indexKey=derive("homelens-workspace-index-v1");
  const namespace=config.namespace??"homelens:workspace:v1";
  if(!/^[a-zA-Z0-9:_-]{3,80}$/.test(namespace))throw new Error("Invalid workspace namespace");
  const ttl=config.ttlMs??21600000,capacity=config.capacity??100;
  if(!Number.isSafeInteger(ttl)||ttl<1||ttl>21600000||!Number.isInteger(capacity)||capacity<1||capacity>100)throw new Error("Invalid workspace storage bounds");
  const prefix=namespace+":{workspaces}:";
  const key=(id:string)=>{
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new Error("Invalid workspace ID");
    return prefix+createHmac("sha256",indexKey).update(id).digest("hex");
  };
  const encode=(k:string,value:T)=>{
    const raw=Buffer.from(JSON.stringify(value));
    const limit=()=>new WorkspaceStorageError("WORKSPACE_STORAGE_LIMIT","Workspace exceeds storage capacity; existing saved data was not replaced.");
    if(raw.length>MAX_RAW)throw limit();
    const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",encryption,iv);
    const head=value.revision+":";
    c.setAAD(Buffer.from(k+":"+head));
    const encrypted=Buffer.concat([c.update(gzipSync(raw)),c.final()]);
    const record=head+Buffer.concat([iv,c.getAuthTag(),encrypted]).toString("base64");
    if(record.length>MAX_RECORD)throw limit();
    return record;
  };
  const decode=(k:string,record:string):T=>{
    try{
      if(record.length>MAX_RECORD)throw new Error();
      const match=/^([1-9]\d*):([A-Za-z0-9+/=]+)$/.exec(record);
      if(!match)throw new Error();
      const bytes=Buffer.from(match[2],"base64");
      const d=createDecipheriv("aes-256-gcm",encryption,bytes.subarray(0,12));
      d.setAuthTag(bytes.subarray(12,28));d.setAAD(Buffer.from(k+":"+match[1]+":"));
      const value=JSON.parse(gunzipSync(Buffer.concat([d.update(bytes.subarray(28)),d.final()]),{maxOutputLength:MAX_RAW}).toString("utf8"));
      if(!Number.isSafeInteger(value?.revision)||value.revision!==Number(match[1]))throw new Error();
      return value;
    }catch{throw unavailable();}
  };
  async function execute(k:string,mode:"read"|"write",expected=0,record=""):Promise<unknown[]>{
    const failure=mode==="write"?uncertain:unavailable;
    try{
      const response=await (config.fetcher??fetch)(url.toString(),{method:"POST",headers:{Authorization:"Bearer "+config.token,"Content-Type":"application/json"},
        body:JSON.stringify(["EVAL",SCRIPT,2,k,prefix+"index",mode,ttl,capacity,expected,record]),signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw failure();
      const body=await response.json();
      if(!Array.isArray(body?.result))throw failure();
      return body.result;
    }catch{throw failure();}
  }
  return {
    async read(id){
      const k=key(id),r=await execute(k,"read");
      if(r[0]==="missing")return undefined;
      if(r[0]!=="ok"||typeof r[1]!=="string")throw unavailable();
      return decode(k,r[1]);
    },
    async commit(id,expected,value){
      if(!Number.isSafeInteger(expected)||expected<0||!Number.isSafeInteger(value.revision)||value.revision<=expected)throw new Error("Invalid workspace revision");
      const k=key(id),r=await execute(k,"write",expected,encode(k,value));
      if(r[0]==="ok")return;
      if(r[0]==="stale")throw new WorkspaceStorageError("STALE_WORKSPACE_REVISION","Workspace changed; read the latest revision before retrying. No changes saved.");
      if(r[0]==="missing")throw new WorkspaceStorageError("WORKSPACE_UNAVAILABLE","Workspace expired or is unavailable. No changes saved.");
      if(r[0]==="capacity")throw new WorkspaceStorageError("WORKSPACE_STORAGE_LIMIT","Active workspace capacity reached. No changes saved.");
      throw uncertain();
    }
  };
}
export function workspaceRedisConfig(env:NodeJS.ProcessEnv):RedisWorkspaceConfig|undefined{
  if(env.HOMELENS_WORKSPACE_REDIS!=="1")return undefined;
  if(env.HOMELENS_LOCAL_WORKSPACE_DIR)throw new Error("Choose either Redis or local workspace retention");
  if(env.HOMELENS_WORKSPACE_RETENTION_AUTHORIZED!=="1")throw new Error("Redis retention requires explicit authorization for retained source data and informed demo users");
  return {url:env.HOMELENS_WORKSPACE_REDIS_URL??"",token:env.HOMELENS_WORKSPACE_REDIS_TOKEN??"",encryptionKey:env.HOMELENS_WORKSPACE_ENCRYPTION_KEY??"",namespace:env.HOMELENS_WORKSPACE_REDIS_NAMESPACE};
}
