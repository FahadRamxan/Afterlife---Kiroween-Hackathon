# Security

What Afterlife protects, and how. To report a problem, see [SECURITY.md](../SECURITY.md) once it exists (Prompt 96); until then, open a GitHub issue without the details and ask for a private channel.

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
