import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  makeEligibleStatement,
  makeEmptyEligibleStatement,
  makeStatementEntry,
} from '../auth/businessWalletStatement.testFixtures';
import { buildBusinessWalletStatementPdf } from './businessWalletStatementPdf';

function loadAssets() {
  return {
    regularFontBytes: new Uint8Array(
      readFileSync(
        path.join(process.cwd(), 'public/assets/fonts/NotoSans-Regular.ttf')
      )
    ),
    boldFontBytes: new Uint8Array(
      readFileSync(path.join(process.cwd(), 'public/assets/fonts/NotoSans-Bold.ttf'))
    ),
    logoPngBytes: new Uint8Array(
      readFileSync(
        path.join(
          process.cwd(),
          'public/assets/branding/tellerbud-statement-logo.png'
        )
      )
    ),
  };
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const pages = await extractPdfGeometry(bytes);
  return pages.map((page) => page.items.map((item) => item.str).join(' ')).join('\n');
}

interface PdfTextBox {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PdfPageGeometry {
  width: number;
  height: number;
  items: PdfTextBox[];
}

async function extractPdfGeometry(bytes: Uint8Array): Promise<PdfPageGeometry[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({ data: Uint8Array.from(bytes) });
  const doc = await loadingTask.promise;
  const pages: PdfPageGeometry[] = [];
  for (let index = 1; index <= doc.numPages; index += 1) {
    const page = await doc.getPage(index);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: PdfTextBox[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform;
      items.push({
        str: item.str,
        x: transform[4],
        y: transform[5],
        width: item.width,
        height: item.height || Math.abs(transform[3]) || 8,
      });
    }
    pages.push({ width: viewport.width, height: viewport.height, items });
  }
  return pages;
}

function boxesOverlap(left: PdfTextBox, right: PdfTextBox, gap = 0.5): boolean {
  return !(
    left.x + left.width <= right.x + gap ||
    right.x + right.width <= left.x + gap ||
    left.y + left.height <= right.y + gap ||
    right.y + right.height <= left.y + gap
  );
}

function findFooterItem(page: PdfPageGeometry, prefix: string): PdfTextBox {
  const matches = page.items
    .filter((item) => item.str.startsWith(prefix))
    .sort((left, right) => left.y - right.y);
  const match = matches[0];
  if (!match) {
    throw new Error(`Missing footer text starting with ${prefix}`);
  }
  return match;
}

function assertFooterGeometry(
  pages: PdfPageGeometry[],
  generationId: string
): void {
  expect(pages.length).toBeGreaterThan(0);
  pages.forEach((page, index) => {
    const reference = findFooterItem(page, 'Statement Reference');
    const started = findFooterItem(page, 'Generation Started');
    const pageLabel = `Page ${index + 1} of ${pages.length}`;
    const pageNumber = page.items.find((item) => item.str === pageLabel);
    expect(pageNumber).toBeTruthy();
    expect(reference.str).toContain(generationId);
    expect(started.str).toContain('CAT');
    expect(started.y).toBeLessThan(reference.y - 6);
    expect(Math.abs((pageNumber as PdfTextBox).y - started.y)).toBeLessThan(1.5);
    expect(boxesOverlap(reference, started)).toBe(false);
    expect(boxesOverlap(reference, pageNumber as PdfTextBox)).toBe(false);
    expect(boxesOverlap(started, pageNumber as PdfTextBox)).toBe(false);
    for (const item of [reference, started, pageNumber as PdfTextBox]) {
      expect(item.height).toBeGreaterThanOrEqual(7);
      expect(item.x).toBeGreaterThanOrEqual(36);
      expect(item.x + item.width).toBeLessThanOrEqual(page.width - 36);
      expect(item.y).toBeGreaterThanOrEqual(12);
      expect(item.y + item.height).toBeLessThanOrEqual(50);
    }
    const contentItems = page.items.filter(
      (item) =>
        item !== reference &&
        item !== started &&
        item !== pageNumber &&
        item.y < page.height - 24
    );
    for (const item of contentItems) {
      expect(item.y).toBeGreaterThan(58);
      expect(boxesOverlap(item, reference)).toBe(false);
      expect(boxesOverlap(item, started)).toBe(false);
      expect(boxesOverlap(item, pageNumber as PdfTextBox)).toBe(false);
    }
    if (index > 0) {
      expect(page.items.some((item) => item.str === 'TellerBud')).toBe(true);
    }
  });
}

function originalSingleLineFooterWouldOverlap(
  reference: PdfTextBox,
  started: PdfTextBox
): boolean {
  const originalReference = {
    ...reference,
    y: 18,
  };
  const originalStarted = {
    ...started,
    x: 297.64 - started.width / 2,
    y: 18,
  };
  return boxesOverlap(originalReference, originalStarted);
}

describe('businessWalletStatementPdf', () => {
  it('uses a compact PDF-specific logo derived from the approved asset', () => {
    const original = statSync(
      path.join(process.cwd(), 'public/assets/branding/tellerbud-admin-logo.png')
    );
    const optimized = statSync(
      path.join(process.cwd(), 'public/assets/branding/tellerbud-statement-logo.png')
    );
    expect(original.size).toBeGreaterThan(1_000_000);
    expect(optimized.size).toBeLessThan(80_000);
  });

  it('renders a selectable worked-example statement without Owner reasons', async () => {
    const started = Date.now();
    const bytes = await buildBusinessWalletStatementPdf(
      makeEligibleStatement({
        fromDate: '2026-12-10',
        toDate: '2026-12-20',
        effectiveFromAt: '2026-12-09T22:00:00.000Z',
        effectiveToAt: '2026-12-20T22:00:00.000Z',
        financialCutoffAt: '2026-12-23T19:57:43.265660000Z',
        generatedAt: '2026-12-23T19:57:43.253Z',
      }),
      'business_owner',
      'Lusaka Traders',
      loadAssets()
    );
    expect(Date.now() - started).toBeLessThan(15000);
    expect(bytes.byteLength).toBeLessThan(250_000);
    expect(Buffer.from(bytes.subarray(0, 4)).toString()).toBe('%PDF');
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
    const text = await extractPdfText(bytes);
    expect(text).toContain('Business Wallet Statement');
    expect(text).toContain('Business Name');
    expect(text).toContain('Business ID');
    expect(text).toContain('Statement Reference');
    expect(text).toContain('TB-BIZ-996001');
    expect(text).toContain('10 December 2026');
    expect(text).toContain('20 December 2026');
    expect(text).toContain('23 December 2026, 21:57:43 CAT');
    expect(text).toContain('Generation Started');
    expect(text).toContain('1,000.00');
    expect(text).toContain('1,750.00');
    expect(text).toContain('Available Balance After');
    expect(text).toContain('credit-1');
    expect(text).toContain('credit-2');
    expect(text).toContain('Page 1 of');
    expect(text).not.toContain('Manual top-up');
    expect(text).not.toContain('Canonical Business ID');
    expect(text).not.toContain('exclusive end');
    expect(text).not.toContain('2026-12-23T19:57:43');
    expect(text).not.toMatch(/digitally signed|independently audited|bank-issued/i);
  });

  it('includes Super Admin reasons and supports empty, unicode and long values', async () => {
    const statement = makeEligibleStatement(
      {
        tradingName: 'Ndola Café & Traders — Long Name '.repeat(3).trim(),
        legalBusinessName: 'Ndola Café and Distribution Company Limited',
        entries: [
          makeStatementEntry({
            entryId: 'credit-unicode-参考-001-very-long-reference-value',
            reason: 'Unicode reason café 中文 with extra detail '.repeat(4).trim(),
            amountNgwee: 50000,
            settledBalanceNgweeAfter: 150000,
            availableBalanceNgweeAfter: 150000,
          }),
        ],
        transactionCount: 1,
        totalCreditsNgwee: 50000,
        closingSettledBalanceNgwee: 150000,
        closingAvailableBalanceNgwee: 150000,
      },
      'super_admin'
    );
    const bytes = await buildBusinessWalletStatementPdf(
      statement,
      'super_admin',
      statement.tradingName || 'Business',
      loadAssets()
    );
    const text = await extractPdfText(bytes);
    expect(text).toContain('Café');
    expect(text).toContain('Unicode reason');
    expect(text).toContain('credit-unicode');
    expect(text).toContain('Legal Business Name');
  });

  it('renders a zero-transaction statement and a multi-page statement', async () => {
    const emptyBytes = await buildBusinessWalletStatementPdf(
      makeEmptyEligibleStatement(),
      'business_admin',
      'Lusaka Traders',
      loadAssets()
    );
    const emptyText = await extractPdfText(emptyBytes);
    expect(emptyText).toContain('No transactions in this statement period.');
    expect(emptyText).toContain('1,000.00');

    const entries = Array.from({ length: 80 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-${String(index + 1).padStart(3, '0')}`,
        createdAt: `2026-12-${String((index % 20) + 1).padStart(2, '0')}T08:00:00.000Z`,
        amountNgwee: 100,
        settledBalanceNgweeAfter: 100000 + (index + 1) * 100,
        availableBalanceNgweeAfter: 100000 + (index + 1) * 100,
      })
    );
    const multi = makeEligibleStatement({
      entries,
      transactionCount: 80,
      totalCreditsNgwee: 8000,
      closingSettledBalanceNgwee: 108000,
      closingAvailableBalanceNgwee: 108000,
    });
    const multiBytes = await buildBusinessWalletStatementPdf(
      multi,
      'business_owner',
      'Lusaka Traders',
      loadAssets()
    );
    expect(multiBytes.byteLength).toBeLessThan(500_000);
    const loaded = await PDFDocument.load(multiBytes);
    expect(loaded.getPageCount()).toBeGreaterThan(1);
    const multiText = await extractPdfText(multiBytes);
    expect(multiText).toContain('Page 2 of');
    expect(multiText).toContain('credit-080');
    expect(multiText).toContain('TellerBud');
  });

  it('renders 500 typical transactions within the 40-page limit', async () => {
    const entries = Array.from({ length: 500 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-${String(index + 1).padStart(3, '0')}`,
        createdAt: `2026-12-10T08:00:${String(index % 60).padStart(2, '0')}.000Z`,
        amountNgwee: 1,
        settledBalanceNgweeAfter: 100000 + index + 1,
        availableBalanceNgweeAfter: 100000 + index + 1,
      })
    );
    const statement = makeEligibleStatement({
      entries,
      transactionCount: 500,
      totalCreditsNgwee: 500,
      closingSettledBalanceNgwee: 100500,
      closingAvailableBalanceNgwee: 100500,
    });
    const started = Date.now();
    const bytes = await buildBusinessWalletStatementPdf(
      statement,
      'business_owner',
      'Lusaka Traders',
      loadAssets()
    );
    expect(Date.now() - started).toBeLessThan(15000);
    const loaded = await PDFDocument.load(bytes);
    expect(loaded.getPageCount()).toBeLessThanOrEqual(40);
    const text = await extractPdfText(bytes);
    expect(text).toContain('credit-500');
    expect(text).toContain(`Page ${loaded.getPageCount()} of ${loaded.getPageCount()}`);
  }, 30000);

  it('fails instead of truncating when the 40-page limit would be exceeded', async () => {
    const entries = Array.from({ length: 220 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-${index + 1}-${'R'.repeat(80)}`,
        createdAt: `2026-12-10T08:${String(index % 60).padStart(2, '0')}:00.000Z`,
        amountNgwee: 1,
        settledBalanceNgweeAfter: 100000 + index + 1,
        availableBalanceNgweeAfter: 100000 + index + 1,
        reason: `Authorized reason ${'wrapping-detail '.repeat(80)}`.trim(),
      })
    );
    const huge = makeEligibleStatement(
      {
        entries,
        transactionCount: 220,
        totalCreditsNgwee: 220,
        closingSettledBalanceNgwee: 100220,
        closingAvailableBalanceNgwee: 100220,
      },
      'super_admin'
    );
    const started = Date.now();
    let thrown: unknown;
    try {
      await buildBusinessWalletStatementPdf(
        huge,
        'super_admin',
        'Lusaka Traders',
        loadAssets()
      );
    } catch (err) {
      thrown = err;
    }
    expect(Date.now() - started).toBeLessThan(15000);
    expect(thrown).toMatchObject({ kind: 'pdf_page_limit' });
  }, 30000);

  it('keeps PDF financial values aligned with the same CSV snapshot', async () => {
    const statement = makeEligibleStatement({ format: 'csv' });
    const pdfBytes = await buildBusinessWalletStatementPdf(
      { ...statement, format: 'pdf' },
      'business_owner',
      'Lusaka Traders',
      loadAssets()
    );
    const { buildBusinessWalletStatementCsv } = await import(
      './businessWalletStatementCsv'
    );
    const csv = buildBusinessWalletStatementCsv(
      statement,
      'business_owner',
      'Lusaka Traders'
    );
    const pdfText = await extractPdfText(pdfBytes);
    expect(csv).toContain('"1750.00"');
    expect(pdfText).toContain('1,750.00');
    expect(pdfText).toContain('750.00');
  });

  it('shows a partial current-day cutoff without treating the next midnight as included', async () => {
    const bytes = await buildBusinessWalletStatementPdf(
      makeEligibleStatement({
        fromDate: '2026-12-23',
        toDate: '2026-12-23',
        partialCurrentDay: true,
        effectiveToInclusive: true,
        effectiveFromAt: '2026-12-22T22:00:00.000Z',
        effectiveToAt: '2026-12-23T19:57:43.265660000Z',
        financialCutoffAt: '2026-12-23T19:57:43.265660000Z',
        generatedAt: '2026-12-23T19:57:43.253Z',
        entries: [
          makeStatementEntry({
            createdAt: '2026-12-23T08:00:00.000Z',
          }),
        ],
        transactionCount: 1,
        totalCreditsNgwee: 50000,
        closingSettledBalanceNgwee: 150000,
        closingAvailableBalanceNgwee: 150000,
      }),
      'business_admin',
      'Lusaka Traders',
      loadAssets()
    );
    const text = await extractPdfText(bytes);
    expect(text).toContain('Included Through');
    expect(text).toContain('23 December 2026, 21:57:43 CAT');
    expect(text).not.toContain('24 December 2026, 00:00:00');
  });

  it('keeps two-line footer geometry free of overlap on representative statements', async () => {
    const assets = loadAssets();
    const cases: Array<{
      name: string;
      bytes: Uint8Array;
      generationId: string;
    }> = [];

    const single = makeEligibleStatement();
    cases.push({
      name: 'single',
      bytes: await buildBusinessWalletStatementPdf(
        single,
        'business_owner',
        'Lusaka Traders',
        assets
      ),
      generationId: single.generationId,
    });

    const empty = makeEmptyEligibleStatement();
    cases.push({
      name: 'zero',
      bytes: await buildBusinessWalletStatementPdf(
        empty,
        'business_admin',
        'Lusaka Traders',
        assets
      ),
      generationId: empty.generationId,
    });

    const multiEntries = Array.from({ length: 80 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-${String(index + 1).padStart(3, '0')}`,
        createdAt: `2026-12-${String((index % 20) + 1).padStart(2, '0')}T08:00:00.000Z`,
        amountNgwee: 100,
        settledBalanceNgweeAfter: 100000 + (index + 1) * 100,
        availableBalanceNgweeAfter: 100000 + (index + 1) * 100,
        reason: 'Authorized multi-page reason',
      })
    );
    const multi = makeEligibleStatement(
      {
        entries: multiEntries,
        transactionCount: 80,
        totalCreditsNgwee: 8000,
        closingSettledBalanceNgwee: 108000,
        closingAvailableBalanceNgwee: 108000,
      },
      'super_admin'
    );
    cases.push({
      name: 'multi',
      bytes: await buildBusinessWalletStatementPdf(
        multi,
        'super_admin',
        'Lusaka Traders',
        assets
      ),
      generationId: multi.generationId,
    });

    const long = makeEligibleStatement(
      {
        entries: [
          makeStatementEntry({
            entryId: `credit-long-${'R'.repeat(72)}`,
            reason: `Authorized reason ${'wrapping-detail '.repeat(12)}`.trim(),
          }),
        ],
        transactionCount: 1,
        totalCreditsNgwee: 50000,
        closingSettledBalanceNgwee: 150000,
        closingAvailableBalanceNgwee: 150000,
      },
      'super_admin'
    );
    cases.push({
      name: 'long',
      bytes: await buildBusinessWalletStatementPdf(
        long,
        'super_admin',
        'Lusaka Traders',
        assets
      ),
      generationId: long.generationId,
    });

    const fiveHundredEntries = Array.from({ length: 500 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-${String(index + 1).padStart(3, '0')}`,
        createdAt: `2026-12-10T08:00:${String(index % 60).padStart(2, '0')}.000Z`,
        amountNgwee: 1,
        settledBalanceNgweeAfter: 100000 + index + 1,
        availableBalanceNgweeAfter: 100000 + index + 1,
      })
    );
    const fiveHundred = makeEligibleStatement({
      entries: fiveHundredEntries,
      transactionCount: 500,
      totalCreditsNgwee: 500,
      closingSettledBalanceNgwee: 100500,
      closingAvailableBalanceNgwee: 100500,
    });
    cases.push({
      name: 'five-hundred',
      bytes: await buildBusinessWalletStatementPdf(
        fiveHundred,
        'business_owner',
        'Lusaka Traders',
        assets
      ),
      generationId: fiveHundred.generationId,
    });

    const nearLimitEntries = Array.from({ length: 180 }, (_, index) =>
      makeStatementEntry({
        entryId: `credit-near-${String(index + 1).padStart(3, '0')}-${'N'.repeat(36)}`,
        createdAt: `2026-12-10T09:${String(index % 60).padStart(2, '0')}:00.000Z`,
        amountNgwee: 1,
        settledBalanceNgweeAfter: 100000 + index + 1,
        availableBalanceNgweeAfter: 100000 + index + 1,
        reason: `Near-limit reason ${'detail '.repeat(18)}`.trim(),
      })
    );
    const nearLimit = makeEligibleStatement(
      {
        entries: nearLimitEntries,
        transactionCount: 180,
        totalCreditsNgwee: 180,
        closingSettledBalanceNgwee: 100180,
        closingAvailableBalanceNgwee: 100180,
      },
      'super_admin'
    );
    const nearLimitBytes = await buildBusinessWalletStatementPdf(
      nearLimit,
      'super_admin',
      'Lusaka Traders',
      assets
    );
    const nearLimitPages = (await PDFDocument.load(nearLimitBytes)).getPageCount();
    expect(nearLimitPages).toBeGreaterThan(20);
    expect(nearLimitPages).toBeLessThanOrEqual(40);
    cases.push({
      name: 'near-limit',
      bytes: nearLimitBytes,
      generationId: nearLimit.generationId,
    });

    for (const sample of cases) {
      const geometry = await extractPdfGeometry(sample.bytes);
      assertFooterGeometry(geometry, sample.generationId);
      const first = geometry[0];
      const reference = findFooterItem(first, 'Statement Reference');
      const started = findFooterItem(first, 'Generation Started');
      expect(originalSingleLineFooterWouldOverlap(reference, started)).toBe(true);
    }
  }, 30000);
});
