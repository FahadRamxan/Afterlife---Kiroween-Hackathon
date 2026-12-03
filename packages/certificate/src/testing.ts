// A certificate payload for tests (Prompt 71).
import { SHIFA_REFERENCE_SOUL } from '@afterlife/soul/examples/shifa';
import {
  ISSUER,
  soulSha256,
  type CertificatePayload,
  type CertificatePayloadV2,
} from './certificate';

type CertificatePayloadV1 = Extract<CertificatePayload, { version: 1 }>;

export async function samplePayload(keyId: string): Promise<CertificatePayloadV1> {
  return {
    kind: 'afterlife.rebirth-certificate',
    version: 1,
    id: '0192b6a0-0000-7000-8000-000000000001',
    issuedAt: '2026-11-20T10:00:00.000Z',
    project: '0192b6a0-0000-7000-8000-000000000002',
    app: { name: 'Shifa Medical Store', source: 'graveyard', sourceApp: 'shifa' },
    soul: { version: 3, sha256: await soulSha256(SHIFA_REFERENCE_SOUL) },
    proof: {
      runId: '0192b6a0-0000-7000-8000-000000000003',
      seed: 1998,
      cases: 200,
      passed: 188,
      failed: 0,
      skipped: 12,
      accepted: 0,
    },
    reconciliation: {
      matches: true,
      lines: [
        {
          table: 'MEDICINE.DBF',
          total: 'records',
          before: '40',
          rejected: '0',
          after: '40',
          ok: true,
        },
        {
          table: 'MEDICINE.DBF',
          total: 'stock value',
          before: '81234.50',
          rejected: '0',
          after: '81234.50',
          ok: true,
        },
      ],
    },
    acceptedDivergences: [],
    issuer: { name: ISSUER, keyId },
  };
}

/** A version 2 payload (Prompt 83): an opaque reference, reused cases, coverage, data checked. */
export async function sampleV2Payload(keyId: string): Promise<CertificatePayloadV2> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { project, ...v1 } = await samplePayload(keyId);
  return {
    ...v1,
    version: 2,
    ref: '3f2a9c1d7e5b8a46',
    proof: { ...v1.proof, reused: 15 },
    coverage: {
      proved: [
        { id: 'save-bill', name: 'Save bill' },
        { id: 'add-customer', name: 'Add customer' },
      ],
      notReborn: [
        { id: 'add-payment', name: 'Add a payment', missing: 'FEE: no rule gives it a value' },
      ],
    },
    data: { written: true },
  };
}
