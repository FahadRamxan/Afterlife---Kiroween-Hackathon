'use client';
import { Button } from '@afterlife/ui';
import { receiptPdf, receiptWhatsApp, type Receipt } from '@afterlife/vessel';
import { useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { receiptWithFbr, type FbrState } from '../lib/fbr-client';
import { ReceiptPaper } from './ReceiptPaper';

/** The PDF's file name: after the receipt's first value (the bill number). */
export const receiptFileName = (r: Receipt) =>
  `receipt-${(r.header[0]?.value ?? 'bill').replace(/[^A-Za-z0-9-]+/g, '-') || 'bill'}.pdf`;

/**
 * The FBR digital invoice of the bill (Prompt 86): its number and QR code once FBR's sandbox gave
 * one, or why not yet. While the integration is not live it says "FBR sandbox (simulated)", and
 * it never shows FBR's logo.
 */
function FbrInvoiceBlock({ fbr }: { fbr: FbrState }) {
  const t = useTranslations('vessel.fbr');
  const [svg, setSvg] = useState<string | null>(null);
  const number = fbr.phase === 'issued' ? fbr.result.invoiceNumber : null;
  useEffect(() => {
    let alive = true;
    setSvg(null);
    if (number)
      void QRCode.toString(number, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
        (s) => alive && setSvg(s),
      );
    return () => {
      alive = false;
    };
  }, [number]);
  return (
    <div
      data-testid="vessel-fbr"
      data-phase={fbr.phase}
      role="status"
      className="space-y-2 rounded-md border border-bone/20 p-3 text-sm"
    >
      <p className="font-semibold">{t('title')}</p>
      {fbr.phase === 'issued' ? (
        <>
          <p>
            {t('number')}{' '}
            <span data-testid="vessel-fbr-number" className="font-mono" lang="en" dir="ltr">
              {fbr.result.invoiceNumber}
            </span>
          </p>
          <p data-testid="vessel-fbr-label" className="text-bone/80">
            {fbr.result.simulated ? t('simulated') : t('sandbox')}
          </p>
          {svg ? (
            <div
              data-testid="vessel-fbr-qr"
              role="img"
              aria-label={t('qr')}
              className="h-28 w-28 rounded bg-white p-1"
              // The QR code library's own SVG, of the invoice number only.
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : null}
          <p className="text-xs text-bone/75">{t('rule72')}</p>
        </>
      ) : fbr.phase === 'sending' ? (
        <p>{t('sending')}</p>
      ) : fbr.phase === 'waiting' ? (
        <p>{t('waiting')}</p>
      ) : fbr.phase === 'off' ? (
        <p>{t('off')}</p>
      ) : (
        <>
          <p>{t('refused')}</p>
          <ul className="list-disc ps-5">
            {fbr.errors.map((e) => (
              <li key={e} lang="en" dir="ltr">
                {e}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-bone/70">
        {t('seller', { name: fbr.invoice.sellerBusinessName, ntn: fbr.invoice.sellerNTNCNIC })}
      </p>
    </div>
  );
}

/**
 * The receipt of the bill just saved (Prompt 61), with three ways to give it to the customer:
 * print it on the shop's 80 mm printer, send it on WhatsApp, or save it as a PDF. All three work
 * offline except WhatsApp itself; the PDF is made on the phone. With an FBR invoice number, all
 * three carry it (Prompt 86).
 */
export function VesselReceipt({
  receipt,
  fbr = null,
}: {
  receipt: Receipt;
  fbr?: FbrState | null;
}) {
  const t = useTranslations('vessel.receipt');
  const shown = useMemo(
    () => (fbr?.phase === 'issued' ? receiptWithFbr(receipt, fbr.result) : receipt),
    [receipt, fbr],
  );
  function download() {
    const bytes = receiptPdf(shown);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = receiptFileName(shown);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section
      aria-labelledby="vessel-receipt-title"
      data-testid="vessel-receipt"
      className="vessel-receipt space-y-3 rounded-lg border border-bone/15 p-3"
    >
      <h3 id="vessel-receipt-title" className="text-base font-semibold">
        {t('title')}
      </h3>
      <ReceiptPaper receipt={shown} />
      {fbr ? <FbrInvoiceBlock fbr={fbr} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => window.print()} className="min-h-12">
          {t('print')}
        </Button>
        <Button asChild variant="secondary" className="min-h-12">
          <a href={receiptWhatsApp(shown)} target="_blank" rel="noopener noreferrer">
            {t('whatsapp')}
          </a>
        </Button>
        <Button type="button" variant="secondary" onClick={download} className="min-h-12">
          {t('pdf')}
        </Button>
      </div>
    </section>
  );
}
