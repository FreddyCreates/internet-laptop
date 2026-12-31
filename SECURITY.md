# Capability and security boundary

This library supports explicitly user-directed public reference retrieval and display-only citation projection. It has no network write operation, browser/host control, wallet authority, secret storage, crawler, or autonomous execution loop.

The application owns authentication, user consent, durable quota admission and provider backoff across instances. The one-in-flight and pacing controls in the library are local, not a distributed admission service. Do not expose an unauthenticated public lookup endpoint or accept private account/chat context as public input.

Retrieved text and links are untrusted. The library does not verify linked page contents and does not fetch or execute those links. Report suspected security issues privately to the repository owner through GitHub's security reporting channel where available; do not include credentials or private user data in public issues.
