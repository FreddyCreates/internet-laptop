export interface PublicCitation {citationId:string;title:string;url:string;linkHost:string;source:string;trust:"untrusted-source-text"}
export interface PublicSearchReceipt {schema:"senda.public-web-search.v1";scope:"public";authority:"read-only";retrieval:"senda-wikipedia-opensearch"|"senda-public-web-search";status:"invalid-query"|"rate-limited"|"quota-denied"|"provider-throttled"|"unavailable"|"matched"|"no-results-reported";receivedAtMs:number|null;hits:PublicCitation[];pageVerified:false;providerSearchAttribution:string|null}
export function publicTopic(input:unknown):input is string;
export function createWikipediaTitleLookup(options:{admit:(cost:{provider:"wikimedia-opensearch";units:1;maxResults:number})=>boolean|Promise<boolean>;operatorContact:string;fetchImpl?:typeof fetch;now?:()=>number}):(input:{explicitPublicTopic:true;topic:string;limit:number})=>Promise<PublicSearchReceipt>;
export function projectNativeSearchReceipt(receipt:unknown):PublicSearchReceipt|null;
