// The FBR digital invoice from the reborn app (Prompt 86): the invoice of a bill just saved goes to
// the API, which answers with the FBR invoice number (from the simulated sandbox on the live demo).
// With no network, or FBR not answering, the invoice waits and is sent again when the phone is
// back online; its number then arrives on the receipt.
import type { FbrInvoice, FbrResult, Receipt } from '@afterlife/vessel';

export type FbrState =
  | { phase: 'sending'; invoice: FbrInvoice }
  | { phase: 'issued'; invoice: FbrInvoice; result: FbrResult }
  | { phase: 'waiting'; invoice: FbrInvoice }
  | { phase: 'refused'; invoice: FbrInvoice; errors: string[] }
  /** The API has no FBR route (an older server): nothing to wait for. */
  | { phase: 'off'; invoice: FbrInvoice };

const base = (api: string) => api.replace(/\/+$/, '');

/** Sends an invoice; never throws. A network error or an FBR outage leaves it waiting. */
export async function submitFbrInvoice(
  api: string | undefined,
  projectId: string,
  invoice: FbrInvoice,
  fetcher: typeof fetch = fetch,
): Promise<FbrState> {
  if (!api) return { phase: 'waiting', invoice };
  let res: Response;
  try {
    res = await fetcher(`${base(api)}/api/projects/${encodeURIComponent(projectId)}/fbr/invoices`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(invoice),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { phase: 'waiting', invoice };
  }
  const body = (await res.json().catch(() => ({}))) as Partial<FbrResult> & {
    errors?: string[];
    message?: string;
  };
  if (res.ok && typeof body.invoiceNumber === 'string')
    return {
      phase: 'issued',
      invoice,
      result: {
        invoiceNumber: body.invoiceNumber,
        dated: body.dated ?? '',
        simulated: body.simulated !== false,
      },
    };
  if (res.status === 404) return { phase: 'off', invoice };
  if (res.status === 422 || res.status === 400)
    return {
      phase: 'refused',
      invoice,
      errors: body.errors?.length
        ? body.errors
        : [body.message ?? `The API answered ${res.status}`],
    };
  return { phase: 'waiting', invoice };
}

/**
 * The receipt with its FBR invoice number, so the printout, the WhatsApp text and the PDF carry
 * it too. While the integration is not live it says "FBR-READY (SANDBOX)", and "SIMULATED" when
 * the number came from the simulated sandbox. Never FBR's logo.
 */
export function receiptWithFbr(r: Receipt, result: FbrResult): Receipt {
  return {
    ...r,
    header: [
      ...r.header,
      { label: 'FBR INVOICE NO', value: result.invoiceNumber },
      {
        label: 'FBR',
        value: result.simulated ? 'FBR-READY (SANDBOX, SIMULATED)' : 'FBR-READY (SANDBOX)',
      },
    ],
  };
}
