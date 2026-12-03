# Security policy

## Reporting a problem

Please do not open a public issue for a security problem. Contact the repository owner through their [GitHub profile](https://github.com/FahadRamxan), or open an issue that only asks for a private channel, with no details. We answer within a week. Afterlife is a hackathon project (Kiroween 2026), so there is no bug bounty.

## What is in scope

- The API (`apps/api`) and the worker (`apps/worker`), including uploads of dead apps, the emulator, the proof and the Rebirth Certificates.
- The website and the reborn app (`apps/web`).
- `afterlife-twin` (`packages/twin`), which runs on a shop's own PC.

The live demo at https://afterlife-kiroween.vercel.app is a demo: please do not load-test it or upload anything you do not own.

## How it is protected today

Details are in [docs/security.md](docs/security.md):

- uploads are checked (zip paths, sizes, a virus scan with ClamAV) before anything runs;
- old programs run only inside js-dos (DOSBox in WebAssembly) in a browser or the worker's headless Chromium, never on the host;
- every API input is checked with zod, with rate limits per visitor and CORS limited to the site's own origins;
- secrets live only in the environment; the certificate signing key is made on the server and never printed or logged;
- with no login yet, a project link is a secret, and a certificate names its project only by an opaque reference;
- `LIVE_RAISES=off` turns the demo into recorded runs only, if load or a model's quota needs it.
