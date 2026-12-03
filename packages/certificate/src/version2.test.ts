// Prompt 83: certificate version 2 says what it covers and how it was checked, and carries an
// opaque reference instead of the project id. Every version 1 certificate still verifies.
import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  certificateText,
  newSigningKey,
  projectRef,
  signCertificate,
  verifyCertificate,
  verifyCertificateText,
  type SignedCertificate,
  type SigningKey,
} from './certificate';
import { certificateLines } from './summary';
import { samplePayload, sampleV2Payload } from './testing';
import liveCertificate from './__fixtures__/live-v1-certificate.json';
import liveKey from './__fixtures__/live-key.json';

let key: SigningKey;
let v2: SignedCertificate;
beforeAll(async () => {
  key = await newSigningKey();
  v2 = await signCertificate(await sampleV2Payload(key.keyId), key);
});

const line = (c: SignedCertificate, label: string) =>
  certificateLines(c.payload).find((l) => l.label === label)?.value;

describe('version 2', () => {
  it('signs and verifies, as a file too', async () => {
    expect(await verifyCertificateText(certificateText(v2), key.publicKey)).toMatchObject({
      ok: true,
    });
  });

  it('carries no project id, only the opaque reference', () => {
    expect(v2.payload).not.toHaveProperty('project');
    expect(v2.payload).toHaveProperty('ref', '3f2a9c1d7e5b8a46');
  });

  it('says how many cases were kept from the last proof, and what it covers', () => {
    expect(line(v2, 'Proof')).toBe(
      '200 cases, 188 the same, 0 differences, 12 skipped, 15 kept from the last proof (seed 1998)',
    );
    expect(line(v2, 'Covers')).toBe('2 of 3 actions: Save bill, Add customer');
    expect(line(v2, '  Not reborn yet')).toBe('Add a payment: FEE: no rule gives it a value');
  });

  it('says when the migration was only checked, because phones had synced first', async () => {
    const checked = await signCertificate(
      { ...(await sampleV2Payload(key.keyId)), data: { written: false } },
      key,
    );
    expect(line(checked, 'Data')).toBe(
      '2 totals reconciled, every one matching; checked, not written: phones had synced sales into the records first',
    );
    expect(line(v2, 'Data')).toBe('2 totals reconciled, every one matching');
  });

  it('fails when any byte of it changes (invariant)', async () => {
    const text = certificateText(v2);
    await fc.assert(
      fc.asyncProperty(fc.nat({ max: text.length - 1 }), async (i) => {
        const c = text[i] === 'a' ? 'b' : 'a';
        const changed = text.slice(0, i) + c + text.slice(i + 1);
        expect((await verifyCertificateText(changed, key.publicKey)).ok).toBe(false);
      }),
      { numRuns: Math.min(Number(process.env.FC_NUM_RUNS ?? 100), 200) },
    );
  });
});

describe('version 1, as issued before Prompt 83', () => {
  it('a version 1 certificate still verifies, and its lines are unchanged', async () => {
    const v1 = await signCertificate(await samplePayload(key.keyId), key);
    expect(await verifyCertificateText(certificateText(v1), key.publicKey)).toMatchObject({
      ok: true,
    });
    expect(line(v1, 'Covers')).toBeUndefined();
    expect(line(v1, 'Proof')).toBe(
      '200 cases, 188 the same, 0 differences, 12 skipped (seed 1998)',
    );
  });

  it('the real certificate the live server issued on 2 Dec still verifies with its key', async () => {
    const r = await verifyCertificate(liveCertificate, liveKey.publicKey);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.payload.version).toBe(1);
  });
});

describe('projectRef', () => {
  it('is 16 hex characters, the same for the same project, and never the id itself', async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), async (id) => {
        const ref = await projectRef(id);
        expect(ref).toMatch(/^[0-9a-f]{16}$/);
        expect(await projectRef(id)).toBe(ref);
        expect(id.replace(/-/g, '')).not.toContain(ref);
      }),
    );
  });
});
