import {
  describeBusinessWalletStatementPresentation,
  formatBusinessWalletStatementCatDateTime,
  formatBusinessWalletStatementNgweeAsZmw,
  mapBusinessWalletStatementError,
} from '../auth/businessWalletStatement';
import type {
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';
import { MAX_BUSINESS_WALLET_STATEMENT_PDF_PAGES } from '../types/businessWalletStatement';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 40;
const MARGIN_BOTTOM = 62;
const FOOTER_DIVIDER_Y = 52;
const FOOTER_LINE_1_Y = 36;
const FOOTER_LINE_2_Y = 22;
const FOOTER_FONT_SIZE = 8;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const NAVY = { r: 16 / 255, g: 32 / 255, b: 37 / 255 };
const TEAL = { r: 13 / 255, g: 147 / 255, b: 170 / 255 };
const SLATE = { r: 71 / 255, g: 85 / 255, b: 105 / 255 };
const LINE = { r: 226 / 255, g: 232 / 255, b: 240 / 255 };
const ROW_ALT = { r: 248 / 255, g: 250 / 255, b: 252 / 255 };
const HEADER_BG = { r: 241 / 255, g: 245 / 255, b: 249 / 255 };
const CLOSING_BG = { r: 236 / 255, g: 254 / 255, b: 255 / 255 };
const WHITE = { r: 1, g: 1, b: 1 };
const TABLE_FONT = 9;
const TABLE_LINE = 12;
const TABLE_HEADER_HEIGHT = 32;
const CONTINUATION_HEIGHT = 42;

export const BUSINESS_WALLET_STATEMENT_PDF_LOGO_PATH =
  '/assets/branding/tellerbud-statement-logo.png';

export interface BusinessWalletStatementPdfAssets {
  regularFontBytes: Uint8Array;
  boldFontBytes: Uint8Array;
  logoPngBytes?: Uint8Array | null;
}

interface PdfFont {
  widthOfTextAtSize: (text: string, size: number) => number;
}

type PageState = {
  page: import('pdf-lib').PDFPage;
  y: number;
  index: number;
};

let cachedBundledAssets: Promise<BusinessWalletStatementPdfAssets> | null =
  null;

function failPdf(kind: 'pdf_render' | 'pdf_page_limit', message: string): never {
  throw { kind, message };
}

function rgb(
  pdfLib: typeof import('pdf-lib'),
  color: { r: number; g: number; b: number }
) {
  return pdfLib.rgb(color.r, color.g, color.b);
}

function createWidthCache(font: PdfFont) {
  const cache = new Map<string, number>();
  return (text: string, size: number): number => {
    const key = `${size}:${text}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const width = font.widthOfTextAtSize(text, size);
    cache.set(key, width);
    return width;
  };
}

function wrapText(
  measure: (text: string, size: number) => number,
  text: string,
  size: number,
  maxWidth: number
): string[] {
  const source = text.trim() === '' ? '—' : text;
  if (measure(source, size) <= maxWidth) return [source];
  const lines: string[] = [];
  let current = '';
  const tokens = source.split(/(\s+)/);
  const pushOverflowingToken = (token: string) => {
    let remaining = token;
    while (remaining.length > 0) {
      if (measure(remaining, size) <= maxWidth) {
        return remaining;
      }
      let low = 1;
      let high = remaining.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (measure(remaining.slice(0, mid), size) <= maxWidth) {
          low = mid;
        } else {
          high = mid - 1;
        }
      }
      lines.push(remaining.slice(0, Math.max(1, low)));
      remaining = remaining.slice(Math.max(1, low));
    }
    return '';
  };
  for (const token of tokens) {
    if (token === '') continue;
    const candidate = current + token;
    if (measure(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current.trim()) lines.push(current.trimEnd());
    current = '';
    if (measure(token.trim(), size) <= maxWidth) {
      current = token.trimStart();
    } else {
      current = pushOverflowingToken(token.trim());
    }
  }
  if (current.trim()) lines.push(current.trimEnd());
  return lines.length > 0 ? lines : ['—'];
}

function formatPlainNgwee(ngwee: number): string {
  const whole = Math.floor(ngwee / 100);
  const fraction = String(ngwee % 100).padStart(2, '0');
  return `${whole.toLocaleString('en-US')}.${fraction}`;
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    failPdf('pdf_render', 'The PDF statement could not be generated.');
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function loadBundledAssets(): Promise<BusinessWalletStatementPdfAssets> {
  if (!cachedBundledAssets) {
    cachedBundledAssets = (async () => {
      const [regularFontBytes, boldFontBytes, logoPngBytes] = await Promise.all([
        fetchBytes('/assets/fonts/NotoSans-Regular.ttf'),
        fetchBytes('/assets/fonts/NotoSans-Bold.ttf'),
        fetchBytes(BUSINESS_WALLET_STATEMENT_PDF_LOGO_PATH),
      ]);
      return { regularFontBytes, boldFontBytes, logoPngBytes };
    })().catch((error) => {
      cachedBundledAssets = null;
      throw error;
    });
  }
  return cachedBundledAssets;
}

export function resetBusinessWalletStatementPdfAssetCacheForTests(): void {
  cachedBundledAssets = null;
}

export async function buildBusinessWalletStatementPdf(
  statement: BusinessWalletStatementSuccess,
  role: BusinessWalletStatementRole,
  fallbackBusinessName: string,
  assets?: BusinessWalletStatementPdfAssets
): Promise<Uint8Array> {
  try {
    const pdfLib = await import('pdf-lib');
    const fontkitModule = await import('@pdf-lib/fontkit');
    const resolvedAssets = assets ?? (await loadBundledAssets());
    const pdf = await pdfLib.PDFDocument.create();
    pdf.registerFontkit(fontkitModule.default);
    const regular = await pdf.embedFont(resolvedAssets.regularFontBytes, {
      subset: true,
    });
    const bold = await pdf.embedFont(resolvedAssets.boldFontBytes, {
      subset: true,
    });
    const regularWidth = createWidthCache(regular);
    const boldWidth = createWidthCache(bold);
    let logo = null as Awaited<ReturnType<typeof pdf.embedPng>> | null;
    if (resolvedAssets.logoPngBytes && resolvedAssets.logoPngBytes.length > 0) {
      logo = await pdf.embedPng(resolvedAssets.logoPngBytes);
    }

    const includeReason = role === 'super_admin';
    const presentation = describeBusinessWalletStatementPresentation(
      statement,
      fallbackBusinessName
    );

    const columns = [
      { key: 'datetime', label: 'Date and Time', width: 100 },
      { key: 'reference', label: 'Transaction Reference', width: 124 },
      { key: 'type', label: 'Transaction Type', width: 72 },
      { key: 'credit', label: 'Credit (ZMW)', width: 70, align: 'right' as const },
      { key: 'debit', label: 'Debit (ZMW)', width: 62, align: 'right' as const },
      {
        key: 'available',
        label: 'Available Balance After (ZMW)',
        width: CONTENT_WIDTH - 100 - 124 - 72 - 70 - 62,
        align: 'right' as const,
      },
    ];

    const laidOutRows = statement.entries.map((entry) => {
      const cellTexts = [
        wrapText(
          regularWidth,
          formatBusinessWalletStatementCatDateTime(entry.createdAt),
          TABLE_FONT,
          columns[0].width - 8
        ),
        wrapText(regularWidth, entry.entryId, TABLE_FONT, columns[1].width - 8),
        wrapText(regularWidth, 'Manual Credit', TABLE_FONT, columns[2].width - 8),
        wrapText(
          regularWidth,
          formatPlainNgwee(entry.amountNgwee),
          TABLE_FONT,
          columns[3].width - 8
        ),
        wrapText(regularWidth, '—', TABLE_FONT, columns[4].width - 8),
        wrapText(
          regularWidth,
          formatPlainNgwee(entry.availableBalanceNgweeAfter),
          TABLE_FONT,
          columns[5].width - 8
        ),
      ];
      const reasonLines =
        includeReason && entry.reason
          ? wrapText(
              regularWidth,
              `Reason: ${entry.reason}`,
              8.5,
              CONTENT_WIDTH - 12
            )
          : [];
      const contentLines = Math.max(...cellTexts.map((lines) => lines.length));
      const rowHeight =
        8 +
        contentLines * TABLE_LINE +
        (reasonLines.length > 0 ? reasonLines.length * 11 + 3 : 0);
      return { cellTexts, reasonLines, contentLines, rowHeight };
    });

    const pages: PageState[] = [];

    const drawFooterLine = (page: import('pdf-lib').PDFPage) => {
      page.drawLine({
        start: { x: MARGIN_X, y: FOOTER_DIVIDER_Y },
        end: { x: PAGE_WIDTH - MARGIN_X, y: FOOTER_DIVIDER_Y },
        thickness: 0.6,
        color: rgb(pdfLib, LINE),
      });
    };

    const addPage = (): PageState => {
      if (pages.length >= MAX_BUSINESS_WALLET_STATEMENT_PDF_PAGES) {
        failPdf(
          'pdf_page_limit',
          'The PDF statement exceeds the 40-page limit. Choose a shorter period.'
        );
      }
      const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      page.drawRectangle({
        x: 0,
        y: 0,
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        color: pdfLib.rgb(1, 1, 1),
      });
      const state = { page, y: PAGE_HEIGHT - 28, index: pages.length + 1 };
      pages.push(state);
      drawFooterLine(page);
      return state;
    };

    const ensureSpace = (state: PageState, needed: number): PageState => {
      if (state.y - needed >= MARGIN_BOTTOM) return state;
      return addPage();
    };

    const drawLogo = (
      page: import('pdf-lib').PDFPage,
      x: number,
      y: number,
      height: number
    ) => {
      if (!logo) return 0;
      const width = (logo.width / logo.height) * height;
      page.drawImage(logo, { x, y: y - height, width, height });
      return width;
    };

    let state = addPage();
    const logoHeight = 46;
    const logoWidth = drawLogo(state.page, MARGIN_X, state.y, logoHeight);
    const brandX = MARGIN_X + (logo ? logoWidth + 10 : 0);
    state.page.drawText('TellerBud', {
      x: brandX,
      y: state.y - 18,
      size: 13,
      font: bold,
      color: rgb(pdfLib, NAVY),
    });
    state.page.drawText('Business Wallet Statement', {
      x: brandX,
      y: state.y - 36,
      size: 16,
      font: bold,
      color: rgb(pdfLib, NAVY),
    });
    state.y -= logoHeight + 12;
    state.page.drawLine({
      start: { x: MARGIN_X, y: state.y },
      end: { x: PAGE_WIDTH - MARGIN_X, y: state.y },
      thickness: 1.4,
      color: rgb(pdfLib, TEAL),
    });
    state.y -= 16;

    const identityRows: Array<[string, string]> = [
      ['Business Name', presentation.businessName],
      ['Business ID', statement.businessId],
    ];
    if (presentation.legalBusinessName) {
      identityRows.push(['Legal Business Name', presentation.legalBusinessName]);
    }
    identityRows.push(
      ['Statement Reference', statement.generationId],
      ['Statement Period', presentation.statementPeriod],
      ['Currency', statement.currency],
      ['Financial Snapshot', presentation.financialSnapshot]
    );
    if (presentation.effectiveStartNote) {
      identityRows.push(['Effective Start', presentation.effectiveStartNote.replace(/^Effective start /, '')]);
    }
    if (presentation.includedThroughNote) {
      identityRows.push([
        statement.partialCurrentDay ? 'Included Through' : 'Included Through',
        presentation.includedThroughNote.replace(/^Included through /, ''),
      ]);
    }

    const labelWidth = 128;
    for (const [label, value] of identityRows) {
      const valueLines = wrapText(
        regularWidth,
        value,
        9,
        CONTENT_WIDTH - labelWidth
      );
      const blockHeight = Math.max(14, valueLines.length * 12);
      state = ensureSpace(state, blockHeight + 2);
      state.page.drawText(label, {
        x: MARGIN_X,
        y: state.y - 10,
        size: 8.5,
        font: bold,
        color: rgb(pdfLib, SLATE),
      });
      valueLines.forEach((line, index) => {
        state.page.drawText(line, {
          x: MARGIN_X + labelWidth,
          y: state.y - 10 - index * 12,
          size: 9,
          font: regular,
          color: rgb(pdfLib, NAVY),
        });
      });
      state.y -= blockHeight + 3;
    }

    state.y -= 8;
    state = ensureSpace(state, 118);
    state.page.drawText('Financial Summary', {
      x: MARGIN_X,
      y: state.y - 12,
      size: 12,
      font: bold,
      color: rgb(pdfLib, NAVY),
    });
    state.y -= 20;

    const summaryItems = [
      {
        label: 'Opening Available Balance',
        value: formatBusinessWalletStatementNgweeAsZmw(
          statement.openingAvailableBalanceNgwee
        ),
        emphasize: false,
      },
      {
        label: 'Total Credits',
        value: formatBusinessWalletStatementNgweeAsZmw(statement.totalCreditsNgwee),
        emphasize: false,
      },
      {
        label: 'Closing Available Balance',
        value: formatBusinessWalletStatementNgweeAsZmw(
          statement.closingAvailableBalanceNgwee
        ),
        emphasize: true,
      },
      {
        label: 'Transaction Count',
        value: String(statement.transactionCount),
        emphasize: false,
      },
    ];
    const gap = 8;
    const boxWidth = (CONTENT_WIDTH - gap * 3) / 4;
    const boxHeight = 48;
    summaryItems.forEach((item, index) => {
      const x = MARGIN_X + index * (boxWidth + gap);
      state.page.drawRectangle({
        x,
        y: state.y - boxHeight,
        width: boxWidth,
        height: boxHeight,
        color: rgb(pdfLib, item.emphasize ? CLOSING_BG : WHITE),
        borderColor: rgb(pdfLib, item.emphasize ? TEAL : LINE),
        borderWidth: item.emphasize ? 1.2 : 0.8,
      });
      const labelLines = wrapText(boldWidth, item.label, 7, boxWidth - 10);
      labelLines.slice(0, 2).forEach((line, lineIndex) => {
        state.page.drawText(line, {
          x: x + 6,
          y: state.y - 12 - lineIndex * 9,
          size: 7,
          font: bold,
          color: rgb(pdfLib, SLATE),
        });
      });
      const valueSize = boldWidth(item.value, 9) > boxWidth - 10 ? 8 : 9;
      const valueLines = wrapText(boldWidth, item.value, valueSize, boxWidth - 10);
      state.page.drawText(valueLines[0], {
        x: x + 6,
        y: state.y - 36,
        size: valueSize,
        font: bold,
        color: rgb(pdfLib, item.emphasize ? TEAL : NAVY),
      });
    });
    state.y -= boxHeight + 14;

    state.page.drawText('Balance Breakdown', {
      x: MARGIN_X,
      y: state.y - 11,
      size: 11,
      font: bold,
      color: rgb(pdfLib, NAVY),
    });
    state.y -= 18;
    const breakdownHeaderHeight = 18;
    state.page.drawRectangle({
      x: MARGIN_X,
      y: state.y - breakdownHeaderHeight,
      width: CONTENT_WIDTH,
      height: breakdownHeaderHeight,
      color: rgb(pdfLib, HEADER_BG),
    });
    const breakdownCols = [
      { label: 'Balance Type', x: MARGIN_X + 6, align: 'left' as const },
      { label: 'Opening (ZMW)', x: MARGIN_X + 280, align: 'right' as const },
      { label: 'Closing (ZMW)', x: PAGE_WIDTH - MARGIN_X - 6, align: 'right' as const },
    ];
    for (const column of breakdownCols) {
      const width = boldWidth(column.label, 8);
      state.page.drawText(column.label, {
        x: column.align === 'right' ? column.x - width : column.x,
        y: state.y - 13,
        size: 8,
        font: bold,
        color: rgb(pdfLib, NAVY),
      });
    }
    state.y -= breakdownHeaderHeight;

    const breakdownRows: Array<[string, string, string, boolean]> = [
      [
        'Settled Balance',
        formatPlainNgwee(statement.openingSettledBalanceNgwee),
        formatPlainNgwee(statement.closingSettledBalanceNgwee),
        false,
      ],
      [
        'Held Balance',
        formatPlainNgwee(statement.openingHeldBalanceNgwee),
        formatPlainNgwee(statement.closingHeldBalanceNgwee),
        false,
      ],
      [
        'Available Balance',
        formatPlainNgwee(statement.openingAvailableBalanceNgwee),
        formatPlainNgwee(statement.closingAvailableBalanceNgwee),
        true,
      ],
    ];
    for (const [label, opening, closing, emphasize] of breakdownRows) {
      const rowHeight = 16;
      if (emphasize) {
        state.page.drawRectangle({
          x: MARGIN_X,
          y: state.y - rowHeight,
          width: CONTENT_WIDTH,
          height: rowHeight,
          color: rgb(pdfLib, CLOSING_BG),
        });
      }
      const font = emphasize ? bold : regular;
      const measure = emphasize ? boldWidth : regularWidth;
      state.page.drawText(label, {
        x: MARGIN_X + 6,
        y: state.y - 12,
        size: 8.5,
        font,
        color: rgb(pdfLib, NAVY),
      });
      state.page.drawText(opening, {
        x: MARGIN_X + 280 - measure(opening, 8.5),
        y: state.y - 12,
        size: 8.5,
        font,
        color: rgb(pdfLib, NAVY),
      });
      state.page.drawText(closing, {
        x: PAGE_WIDTH - MARGIN_X - 6 - measure(closing, 8.5),
        y: state.y - 12,
        size: 8.5,
        font,
        color: rgb(pdfLib, NAVY),
      });
      state.y -= rowHeight;
    }

    const drawContinuationHeader = (target: PageState) => {
      const markHeight = 22;
      const markWidth = drawLogo(target.page, MARGIN_X, target.y, markHeight);
      const textX = MARGIN_X + (logo ? markWidth + 8 : 0);
      target.page.drawText('TellerBud', {
        x: textX,
        y: target.y - 10,
        size: 9,
        font: bold,
        color: rgb(pdfLib, NAVY),
      });
      const identity = `${presentation.businessName}  ·  ${statement.businessId}`;
      const identityLines = wrapText(
        regularWidth,
        identity,
        8,
        CONTENT_WIDTH - (textX - MARGIN_X) - 150
      );
      target.page.drawText(identityLines[0], {
        x: textX,
        y: target.y - 22,
        size: 8,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
      const ref = statement.generationId;
      target.page.drawText(ref, {
        x: PAGE_WIDTH - MARGIN_X - regularWidth(ref, 7.5),
        y: target.y - 16,
        size: 7.5,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
      target.y -= CONTINUATION_HEIGHT - 8;
      target.page.drawLine({
        start: { x: MARGIN_X, y: target.y },
        end: { x: PAGE_WIDTH - MARGIN_X, y: target.y },
        thickness: 0.8,
        color: rgb(pdfLib, TEAL),
      });
      target.y -= 10;
    };

    const drawTableHeader = (target: PageState) => {
      target.page.drawRectangle({
        x: MARGIN_X,
        y: target.y - TABLE_HEADER_HEIGHT,
        width: CONTENT_WIDTH,
        height: TABLE_HEADER_HEIGHT,
        color: rgb(pdfLib, HEADER_BG),
      });
      let x = MARGIN_X + 4;
      for (const column of columns) {
        const labelLines = wrapText(
          boldWidth,
          column.label,
          7.5,
          column.width - 8
        ).slice(0, 2);
        labelLines.forEach((line, lineIndex) => {
          target.page.drawText(line, {
            x:
              column.align === 'right'
                ? x + column.width - 8 - boldWidth(line, 7.5)
                : x,
            y: target.y - 13 - lineIndex * 10,
            size: 7.5,
            font: bold,
            color: rgb(pdfLib, NAVY),
          });
        });
        x += column.width;
      }
      target.y -= TABLE_HEADER_HEIGHT;
    };

    const startContinuationPage = (): PageState => {
      const next = addPage();
      drawContinuationHeader(next);
      drawTableHeader(next);
      return next;
    };

    const estimatedFirstPageRowsHeight = laidOutRows.reduce(
      (sum, row) => sum + row.rowHeight,
      0
    );
    if (estimatedFirstPageRowsHeight > 0) {
      const usableContinuation =
        PAGE_HEIGHT - 28 - CONTINUATION_HEIGHT - TABLE_HEADER_HEIGHT - MARGIN_BOTTOM;
      const minRow = Math.min(...laidOutRows.map((row) => row.rowHeight), 20);
      const maxRowsPerContinuation = Math.max(
        1,
        Math.floor(usableContinuation / minRow)
      );
      const minPages =
        1 +
        Math.ceil(
          Math.max(0, laidOutRows.length - 1) / Math.max(maxRowsPerContinuation, 1)
        );
      if (minPages > MAX_BUSINESS_WALLET_STATEMENT_PDF_PAGES + 8) {
        failPdf(
          'pdf_page_limit',
          'The PDF statement exceeds the 40-page limit. Choose a shorter period.'
        );
      }
    }

    state.y -= 12;
    state = ensureSpace(state, TABLE_HEADER_HEIGHT + 24);
    state.page.drawText('Transactions', {
      x: MARGIN_X,
      y: state.y - 11,
      size: 11,
      font: bold,
      color: rgb(pdfLib, NAVY),
    });
    state.y -= 16;
    drawTableHeader(state);

    if (laidOutRows.length === 0) {
      state = ensureSpace(state, 22);
      state.page.drawText('No transactions in this statement period.', {
        x: MARGIN_X + 4,
        y: state.y - 14,
        size: 9,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
      state.y -= 22;
    }

    laidOutRows.forEach((row, index) => {
      if (state.y - row.rowHeight < MARGIN_BOTTOM) {
        state = startContinuationPage();
      }
      if (index % 2 === 1) {
        state.page.drawRectangle({
          x: MARGIN_X,
          y: state.y - row.rowHeight,
          width: CONTENT_WIDTH,
          height: row.rowHeight,
          color: rgb(pdfLib, ROW_ALT),
        });
      }
      let x = MARGIN_X + 4;
      row.cellTexts.forEach((lines, columnIndex) => {
        const column = columns[columnIndex];
        lines.forEach((line, lineIndex) => {
          state.page.drawText(line, {
            x:
              column.align === 'right'
                ? x + column.width - 8 - regularWidth(line, TABLE_FONT)
                : x,
            y: state.y - 14 - lineIndex * TABLE_LINE,
            size: TABLE_FONT,
            font: regular,
            color: rgb(pdfLib, NAVY),
          });
        });
        x += column.width;
      });
      row.reasonLines.forEach((line, lineIndex) => {
        state.page.drawText(line, {
          x: MARGIN_X + 6,
          y: state.y - 14 - row.contentLines * TABLE_LINE - lineIndex * 11,
          size: 8.5,
          font: regular,
          color: rgb(pdfLib, SLATE),
        });
      });
      state.y -= row.rowHeight;
    });

    const pageCount = pages.length;
    pages.forEach((pageState, index) => {
      const footerReference = `Statement Reference ${statement.generationId}`;
      const footerStarted = `Generation Started ${presentation.generationStarted}`;
      const footerPage = `Page ${index + 1} of ${pageCount}`;
      const referenceWidth = regularWidth(footerReference, FOOTER_FONT_SIZE);
      const startedWidth = regularWidth(footerStarted, FOOTER_FONT_SIZE);
      const pageWidth = regularWidth(footerPage, FOOTER_FONT_SIZE);
      if (
        referenceWidth > CONTENT_WIDTH ||
        startedWidth + pageWidth + 16 > CONTENT_WIDTH
      ) {
        failPdf('pdf_render', 'The PDF statement could not be generated.');
      }
      pageState.page.drawText(footerReference, {
        x: MARGIN_X,
        y: FOOTER_LINE_1_Y,
        size: FOOTER_FONT_SIZE,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
      pageState.page.drawText(footerStarted, {
        x: MARGIN_X,
        y: FOOTER_LINE_2_Y,
        size: FOOTER_FONT_SIZE,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
      pageState.page.drawText(footerPage, {
        x: PAGE_WIDTH - MARGIN_X - pageWidth,
        y: FOOTER_LINE_2_Y,
        size: FOOTER_FONT_SIZE,
        font: regular,
        color: rgb(pdfLib, SLATE),
      });
    });

    return pdf.save();
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      ((err as { kind?: string }).kind === 'pdf_page_limit' ||
        (err as { kind?: string }).kind === 'pdf_render')
    ) {
      throw err;
    }
    const mapped = mapBusinessWalletStatementError(err);
    throw {
      kind: 'pdf_render',
      message: mapped.message || 'The PDF statement could not be generated.',
    };
  }
}
