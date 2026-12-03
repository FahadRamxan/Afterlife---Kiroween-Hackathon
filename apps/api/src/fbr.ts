// The FBR digital invoice on the API (Prompt 86): the reborn app sends the invoice of a bill it
// saved, and gets back the FBR invoice number to print with its QR code. With FBR_DI_TOKEN set,
// the invoice goes to FBR's sandbox; without it (the live demo), to the simulated sandbox, and the
// answer says so. An invoice made offline is sent when the phone is back online.
import {
  FbrInvoiceError,
  sandboxFbrClient,
  simulatedFbrClient,
  type FbrClient,
  type FbrInvoice,
} from '@afterlife/vessel';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

const Money = z.number().finite().nonnegative();
const ItemSchema = z
  .object({
    hsCode: z.string().max(16),
    productDescription: z.string().max(200),
    rate: z.string().max(16),
    uoM: z.string().max(64),
    quantity: z.number().finite().positive(),
    totalValues: Money,
    valueSalesExcludingST: Money,
    fixedNotifiedValueOrRetailPrice: Money,
    salesTaxApplicable: Money,
    salesTaxWithheldAtSource: Money,
    extraTax: Money,
    furtherTax: Money,
    sroScheduleNo: z.string().max(64),
    fedPayable: Money,
    discount: Money,
    saleType: z.string().max(100),
    sroItemSerialNo: z.string().max(64),
  })
  .strict();
const InvoiceSchema = z
  .object({
    invoiceType: z.literal('Sale Invoice'),
    invoiceDate: z.string().max(10),
    sellerNTNCNIC: z.string().max(13),
    sellerBusinessName: z.string().max(200),
    sellerProvince: z.string().max(64),
    sellerAddress: z.string().max(300),
    buyerNTNCNIC: z.string().max(13),
    buyerBusinessName: z.string().max(200),
    buyerProvince: z.string().max(64),
    buyerAddress: z.string().max(300),
    buyerRegistrationType: z.enum(['Registered', 'Unregistered']),
    invoiceRefNo: z.string().max(64),
    items: z.array(ItemSchema).min(1).max(200),
  })
  .strict();
const Id = z.uuid();

/** The client the API uses: FBR's sandbox with a token, else the simulated one. */
export function fbrClientFrom(token: string | undefined): FbrClient {
  return token ? sandboxFbrClient({ token }) : simulatedFbrClient();
}

export function fbrRoutes(
  fbr: FbrClient,
  opts: { projectExists: (id: string) => Promise<boolean>; perMinute: number },
) {
  return async (app: FastifyInstance) => {
    app.post<{ Params: { id: string }; Body: unknown }>(
      '/api/projects/:id/fbr/invoices',
      {
        bodyLimit: 256 * 1024,
        config: { rateLimit: { max: opts.perMinute, timeWindow: '1 minute' } },
      },
      async (req, reply) => {
        if (!Id.safeParse(req.params.id).success)
          return reply.code(400).send({ error: 'BAD_ID', message: 'Not an id' });
        if (!(await opts.projectExists(req.params.id)))
          return reply.code(404).send({ error: 'NOT_FOUND', message: 'No such project' });
        const body = InvoiceSchema.safeParse(req.body);
        if (!body.success)
          return reply.code(400).send({
            error: 'BAD_INVOICE',
            message: body.error.issues
              .slice(0, 5)
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; '),
          });
        try {
          return await fbr.submit(body.data as FbrInvoice);
        } catch (e) {
          if (e instanceof FbrInvoiceError)
            return reply
              .code(422)
              .send({ error: 'INVOICE_REFUSED', message: e.message, errors: e.errors });
          req.log.warn({ err: e }, 'FBR did not take the invoice');
          return reply.code(502).send({
            error: 'FBR_UNAVAILABLE',
            message: 'FBR did not answer; the invoice is kept and sent again',
          });
        }
      },
    );
  };
}
