# Security

What Afterlife protects, and how. To report a problem, see [SECURITY.md](../SECURITY.md).

## A project link is a secret

Afterlife has no login yet (owner accounts are Prompt 101, after judging). So the project id in a link such as `/raise/<project id>` or `/vessel/<project id>` is the key to that project: anyone who has it can read the project's Soul and records, make bills in its reborn app, decide its ghosts and run its steps again.

- Share a project link only with the people who should use that shop's app.
- The Graveyard's sample apps are demo data; a raised copy of one holds nothing private.
- An uploaded app is the owner's real program and data: its link should be treated like a password.

## Rebirth Certificates carry no project id

A Rebirth Certificate is meant to be shown to anyone: a buyer, an auditor, a judge. It is public by design, as a file, a PDF and a QR code. So from Prompt 83 a certificate (payload version 2) names its project only by `ref`, an opaque reference: the first 16 hex characters of SHA-256 of `afterlife.project:<project id>`. The reference is the same for every certificate of a project, so they can be told apart and grouped, but it does not give the id back: a project id is a UUIDv7 with 74 random bits, too many to guess from its hash.

Certificates issued before Prompt 83 (version 1) carry the project id itself, and they still verify, because a signed certificate must never change. Their projects' links should be treated as public.

## What a certificate says it covers

A certificate is only as honest as what it says. Version 2 also says:

- which actions the proof covered, and which are not reborn yet, with what each one misses;
- how many proof cases were kept from the last proof rather than run again (`proof.reused`);
- whether the migration was written, or only checked because phones had already synced sales into the records (`data.written`).

## Signing

Certificates are signed with Ed25519 over the RFC 8785 canonical bytes of their payload. The signing key is made on the server by `deploy/server/setup.sh` and is never printed or logged; the public key is served at `/.well-known/afterlife-key`, and `/verify/<certificate id>` checks the signature in the visitor's browser.

## Uploads

An uploaded dead app is a zip from a stranger, so it is checked before anything runs (`packages/emulator/src/dead-app.ts`, with its tests):

- every path in the zip must stay inside it (zip-slip: `..` or an absolute path is refused);
- only DOS 8.3 names and the file types a DOS app uses; size limits per file and for the whole zip;
- the worker scans the zip with ClamAV before it builds its js-dos bundle, and a project whose zip is infected never runs.

## The old programs never run on the server itself

An old program runs only inside js-dos (DOSBox compiled to WebAssembly): in the visitor's browser, or in the worker's headless Chromium. It sees only its own virtual C: drive, never the host's files or network.

## Inputs, limits and origins

- Every API route checks its input with zod; the FBR invoice route (Prompt 86) refuses any field it does not know.
- Rate limits per visitor (`RATE_LIMIT_PER_MINUTE`, and `RATE_LIMIT_CREATE_PER_MINUTE` for what costs work: a raise, an upload, a voice note, an FBR invoice).
- CORS allows only the site's own origins (`WEB_ORIGINS`).
- Behind a proxy only private-network proxies are trusted for the visitor's address (`TRUST_PROXY`), so a rate limit cannot be dodged with a written `X-Forwarded-For`.

## Secrets

Secrets live only in the environment (`apps/*/.env`, never committed; the server's `.env` is made by `deploy/server/setup.sh`). The API's logger redacts `authorization` and `cookie` headers and any `token`, `secret` or `password` field (`apps/api/src/logger.ts`, tested), so a twin token or a key never lands in a log.

## Dependencies

`pnpm ci:local` runs `pnpm audit --prod --audit-level high`: a high or critical advisory in a production dependency fails it. On 4 December it found two, both fixed with pnpm overrides in `package.json`: `cross-spawn` before 7.1.0 (command injection on Windows when spawning batch files; through `@modelcontextprotocol/sdk`) and `postcss` before 8.5.23 (source map file disclosure; through `next`).

## When the demo is under load

`LIVE_RAISES=off` on the API makes the site replay recorded runs only: a live raise or an upload gets 503 with why, `/health` says `liveRaises: false`, and the owner's Fix still proves again. With a model, the same switch is the answer if its quota runs out during judging.
