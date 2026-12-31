// Clean, narrow public research slice informed by the existing Senda OpenSearch lane.
// No app imports, arbitrary reader, execution, provider credentials or tool loop.
const WIKI_ENDPOINT="https://en.wikipedia.org/w/api.php";
const WIKI_ORIGIN="https://en.wikipedia.org";
const MAX_BYTES=65536;
const topicPattern=/^[\p{L}\p{M}\p{N} ]+$/u;
export function publicTopic(input){
  return typeof input==="string"&&input.length>=2&&input.length<=100&&input===input.trim()&&topicPattern.test(input)
    &&input.split(" ").every(t=>t.length>0&&t.length<=24)&&!/\d{6,}/.test(input);
}
function text(input,max){
 return typeof input==="string"?input.replace(/<[^>]*>/g," ").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim().slice(0,max):"";
}
function wikiLink(value){
 try {
  const u=new URL(value);
  if(u.origin!==WIKI_ORIGIN||u.username||u.password||u.search||u.hash||!u.pathname.startsWith("/wiki/")||u.pathname.length>400)return null;
  return u.href;
 }catch{return null;}
}
function citation(link,title,index){
 return {citationId:"wikipedia-"+(index+1),title,url:link,linkHost:"en.wikipedia.org",source:"Wikipedia title index",trust:"untrusted-source-text"};
}
const result=(status,receivedAtMs=null,hits=[])=>({schema:"senda.public-web-search.v1",scope:"public",authority:"read-only",retrieval:"senda-wikipedia-opensearch",
 status,receivedAtMs,hits,pageVerified:false,providerSearchAttribution:"Wikimedia Action API"});
async function readJson(res){
 if(!res.headers.get("content-type")?.toLowerCase().startsWith("application/json")||!res.body||Number(res.headers.get("content-length"))>MAX_BYTES)throw Error("limited-response");
 const r=res.body.getReader(),dec=new TextDecoder("utf-8",{fatal:true});let size=0,buffer="";
 try{while(true){const {value,done}=await r.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw Error("limited-response");buffer+=dec.decode(value,{stream:true});}
 return JSON.parse(buffer+dec.decode());}finally{void r.cancel().catch(()=>{});r.releaseLock();}
}
/**
 * Explicit, public-only title search using the exact official OpenSearch API family
 * already present in Senda's native agent-look. The owner binds host quota separately.
 * No search-result link is fetched. Provider restrictions are never bypassed.
 */
export function createWikipediaTitleLookup({admit,operatorContact,fetchImpl=globalThis.fetch,now=Date.now}={}){
 if(typeof admit!=="function"||typeof fetchImpl!=="function"||typeof operatorContact!=="string"||!/^https:\/\/[a-z0-9.-]+\/[a-z0-9/_-]*$/i.test(operatorContact))throw Error("operator contact and quota admission required");
 let busy=false,next=0;
 return async function lookup(input){
  if(!input||input.explicitPublicTopic!==true||!publicTopic(input.topic)||!Number.isInteger(input.limit)||input.limit<1||input.limit>5||Object.keys(input).some(k=>!["explicitPublicTopic","topic","limit"].includes(k)))return result("invalid-query");
  if(busy||now()<next)return result("rate-limited");
  busy=true;next=now()+3000;let controller,timer;
  try{
   if(await admit({provider:"wikimedia-opensearch",units:1,maxResults:input.limit})!==true)return result("quota-denied");
   const u=new URL(WIKI_ENDPOINT);u.searchParams.set("action","opensearch");u.searchParams.set("limit",String(input.limit));u.searchParams.set("format","json");u.searchParams.set("namespace","0");u.searchParams.set("search",input.topic);
   controller=new AbortController();const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("timeout"));},4000);});
   const work=(async()=>{
    const res=await fetchImpl(u.href,{method:"GET",redirect:"error",credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:controller.signal,
    headers:{Accept:"application/json","User-Agent":"SendaInternetResearch/0.1 ("+operatorContact+")"}});
    if(res.status===429||res.status===503){
     const retry=res.headers.get("retry-after");
     const delay=retry&&/^\d+$/.test(retry)?Number(retry)*1000:retry?Date.parse(retry)-now():60000;
     next=Math.max(next,now()+Math.max(60000,Number.isNaN(delay)?60000:delay));void res.body?.cancel().catch(()=>{});return result("provider-throttled");
    }
    if(!res.ok||res.redirected||res.url!==u.href){void res.body?.cancel().catch(()=>{});return result("unavailable");}
    const data=await readJson(res);
    if(!Array.isArray(data)||data.length!==4||data[0]!==input.topic||!Array.isArray(data[1])||!Array.isArray(data[3])||data[1].length!==data[3].length)return result("unavailable");
    const hits=[],seen=new Set();
    for(let i=0;i<Math.min(data[1].length,input.limit);i++){
     const title=text(data[1][i],150),link=wikiLink(data[3][i]);
     if(title&&link&&!seen.has(link)){seen.add(link);hits.push(citation(link,title,hits.length));}
    }
    return result(hits.length?"matched":"no-results-reported",now(),hits);
   })();
   return await Promise.race([work,deadline]);
  }catch{return result("unavailable");}finally{clearTimeout(timer);controller?.abort();busy=false;}
 };
}
/**
 * Pure adapter for already-produced native public web-search receipts. It neither
 * calls Senda nor follows citations. Require exact known receipt shape and treat
 * everything as unverified public references for the user's own reading.
 */
export function projectNativeSearchReceipt(receipt){
 if(!receipt||receipt.schema!=="senda.public-web-search.v1"||receipt.scope!=="public"||receipt.authority!=="read-only"||receipt.retrieval!=="senda-public-web-search"||receipt.pageVerified!==false||!Array.isArray(receipt.hits))return null;
 if(!["invalid-query","unavailable","no-results-reported","matched"].includes(receipt.status))return null;
 const seen=new Set(),hits=[];
 if(receipt.status==="matched"){
  if(!Number.isSafeInteger(receipt.receivedAtMs)||receipt.receivedAtMs<=0)return null;
  for(const raw of receipt.hits.slice(0,5)){
   let u;try{u=new URL(raw?.url);}catch{continue;}
   if(u.protocol!=="https:"||u.username||u.password||u.port||u.href.length>2048||u.hostname!==raw.linkHost||seen.has(u.href))continue;
   const title=text(raw.title,150);if(!title)continue;seen.add(u.href);
   hits.push({citationId:"senda-"+hits.length,title,url:u.href,linkHost:u.hostname,source:"Senda native public web search",trust:"untrusted-source-text"});
  }
 }
 // No native provider attribution inferred; the receipt only identifies Senda's lane.
 return {schema:"senda.public-web-search.v1",scope:"public",authority:"read-only",retrieval:"senda-public-web-search",status:receipt.status==="matched"&&!hits.length?"unavailable":receipt.status,receivedAtMs:Number.isSafeInteger(receipt.receivedAtMs)?receipt.receivedAtMs:null,hits,pageVerified:false,providerSearchAttribution:null};
}
