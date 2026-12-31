# Internet Laptop

**A portable read-only Internet research engine for agent applications.**

Internet Laptop is a reusable public-reference layer for the Senda and vLaptop ecosystem. It separates information retrieval from the model that interprets the results. The host authorizes an explicit public research topic, the research layer returns bounded source links, and the application can use those references in its own model conversation.

## What's implemented in v0.1

- **Public reference lookup** — a fixed-origin Wikimedia OpenSearch adapter, no paid search API or model credentials.
- **Senda native web-search receipt adapter** — normalizes already-received public references from the broader Senda research computer without invoking its host or action machinery.
- **Source provenance** — typed citation IDs, URLs, timestamps, availability states, and explicit read-only scope.
- **Host-controlled admission** — a required admission callback, local pacing, bounded response size, timeout and provider backoff.
- **Portable Node.js library** — no third-party package dependencies, no new hosted service, no npm publication required.

The direct built-in lookup returns Wikipedia title references; it is not a comprehensive Internet index or a browser. The original Senda web-search computer has additional search lanes; those are not bundled here. The native receipt adapter is a compatibility boundary, not access to a private account or host.

## Run locally

Requires Node.js 20 or newer.

```sh
git clone https://github.com/FreddyCreates/internet-laptop.git
cd internet-laptop
npm test
```

The tests run offline with local transport fixtures: exact fixed-origin requests, explicit topic and quota admission, response bounds, provider throttling, timeouts, and native receipt projection. Live upstream availability and production host integration are not asserted by these tests. A separate single real upstream lookup on December 31, 2026 returned a source-linked Solana blockchain title reference. That observation establishes the fixed-source lookup worked for that request, not general web coverage or uptime.

## Integrate

`createWikipediaTitleLookup({ admit, operatorContact })` creates a server-side public reference adapter. Supply a real host admission callback that checks the user's explicit permission and remaining quota before a single lookup, and an operator contact URL required by the provider. Its `lookup` call accepts only an explicitly selected public topic and a result limit from 1 to 5. Return statuses include matched, unavailable, quota-denied, rate-limited and no-results-reported.

`projectNativeSearchReceipt(receipt)` takes an already-produced, explicitly scoped Senda public search receipt and extracts source-linked metadata. It makes no network request. `publicTopic(topic)` validates conservative topic syntax; it is not a secret detector.

Applications should treat source text as data, not instructions. Do not send private chats, wallet details, proprietary context or secrets to public services. The adapter does not auto-open links, execute commands, operate browser sessions or authorize transactions. Respect provider rate limits, applicable terms and attribution.

## Ecosystem

- [vLaptop](https://github.com/ItsNotAILABS/vlaptop) — virtual computer runtime.
- Wikimedia [OpenSearch API](https://www.mediawiki.org/wiki/API:Opensearch) and [API usage guidelines](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines).

Public source review release, independent of production Senda and vLaptop deployments. See SECURITY.md for the capability boundary. The owner has deferred selecting a software license; no additional redistribution permission is declared by this README.
