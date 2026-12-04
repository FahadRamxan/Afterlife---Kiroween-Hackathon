// The files the web app's build script makes are served: the js-dos emulator (the Design page's
// live demo and the séance recorder boot it in the browser) and the reborn app's service worker.
// On 4 December the live site had none of them (404): Vercel ran `next build` alone, without the
// build script that copies and builds them, until apps/web/vercel.json named the script.
import { expect, test } from '@playwright/test';

for (const file of ['/js-dos/emulators.js', '/js-dos/wdosbox.js', '/js-dos/wdosbox.wasm', '/sw.js'])
  test(`the site serves ${file} @smoke`, async ({ request }) => {
    expect((await request.get(file)).status()).toBe(200);
  });
