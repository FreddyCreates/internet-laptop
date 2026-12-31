import test from "node:test";
import assert from "node:assert/strict";
import {createWikipediaTitleLookup,projectNativeSearchReceipt,publicTopic} from "../src/index.mjs";
const topic="Astronomy";
const input={topic,limit:3,explicitPublicTopic:true};
const payload=[topic,["Astronomy","Astrophysics","Other"],["","",""],["https://en.wikipedia.org/wiki/Astronomy","https://en.wikipedia.org/wiki/Astrophysics","https://unrelated.example/"]];
const response=(body,url,status=200,headers={})=>Object.defineProperty(new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json",...headers}}),"url",{value:url});
let t=Date.now();
const setup=(fetchImpl,admit=()=>true)=>createWikipediaTitleLookup({fetchImpl,admit,operatorContact:"https://example.org/contact",now:()=>t});
test("exact original OpenSearch API lane, one GET, no arbitrary followup and source-linked receipt",async()=>{
 let calls=0;
 const run=setup((url,opts)=>{calls++;const u=new URL(url);assert.equal(u.origin,"https://en.wikipedia.org");assert.equal(u.pathname,"/w/api.php");assert.equal(u.searchParams.get("action"),"opensearch");assert.equal(u.searchParams.get("namespace"),"0");assert.equal(u.searchParams.get("search"),topic);assert.equal(opts.redirect,"error");assert.equal(opts.credentials,"omit");assert.match(opts.headers["User-Agent"],/example.org/);return response(payload,url);});
 const r=await run(input);assert.equal(r.status,"matched");assert.equal(r.hits.length,2);assert.equal(r.hits[0].url,"https://en.wikipedia.org/wiki/Astronomy");assert.equal(r.hits[0].trust,"untrusted-source-text");assert.equal(r.pageVerified,false);assert.equal(calls,1);
 assert.equal((await run(input)).status,"rate-limited");
});
test("public topic only, no URL, extra context or admission denial reaches provider",async()=>{
 let calls=0;const run=setup(()=>{calls++;},()=>false);
 for(const q of ["https://example.org","abc 12345678","user@example.org","a".repeat(101)])assert.equal(publicTopic(q),false);
 for(const v of [{...input,topic:"https://example.org"},{...input,explicitPublicTopic:false},{...input,extra:"private"},{...input,limit:6}])assert.equal((await run(v)).status,"invalid-query");
 assert.equal((await run(input)).status,"quota-denied");assert.equal(calls,0);
});
test("provider backoff, no retry, response size and origin mismatch",async()=>{
 let calls=0;const run=setup(url=>{calls++;return response({},url,429,{"retry-after":"120"})});
 assert.equal((await run(input)).status,"provider-throttled");t+=61000;assert.equal((await run(input)).status,"rate-limited");assert.equal(calls,1);
 for(const fn of [(url)=>response(payload,"https://other.example"),url=>response([topic,["x".repeat(70000)],[""],["https://en.wikipedia.org/wiki/A"]],url),url=>response([topic,["x"],[""],[]],url)]){
 assert.equal((await setup(fn)(input)).status,"unavailable");}
});
test("transport timeout and no retries",async()=>{let calls=0,signal;const run=setup((_,opts)=>{calls++;signal=opts.signal;return new Promise(()=>{})});assert.equal((await run(input)).status,"unavailable");assert.equal(signal.aborted,true);assert.equal(calls,1);});
test("native receipt projection is display only, cannot call a host, preserves exact attribution absence",()=>{
 const r={schema:"senda.public-web-search.v1",scope:"public",authority:"read-only",retrieval:"senda-public-web-search",status:"matched",receivedAtMs:1000,pageVerified:false,providerSearchAttribution:null,hits:[{title:"Source",url:"https://example.org/topic",linkHost:"example.org"},{title:"Wrong",url:"https://other.example/",linkHost:"example.org"},{title:"Bad",url:"javascript:alert(1)",linkHost:""}]};
 const projected=projectNativeSearchReceipt(r);assert.equal(projected.hits.length,1);assert.equal(projected.providerSearchAttribution,null);assert.equal(projected.pageVerified,false);
 assert.equal(projectNativeSearchReceipt({...r,authority:"execute"}),null);
 assert.equal(projectNativeSearchReceipt({...r,pageVerified:true}),null);
});
