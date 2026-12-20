import { canListAdminAllTransactionsBusinessRows } from '../auth/adminAllTransactionsBusinessRows';
import { listAdminAllTransactionsBusinessRowsPage } from '../services/adminAllTransactionsBusinessRowsService';
import type {
  AdminAllTransactionsBusinessRow,
  AdminAllTransactionsSource,
  AdminAllTxnBusinessStatus,
  AdminAllTxnRequestType,
  AdminAllTxnWalkInType,
  ListAdminAllTransactionsBusinessRowsInput,
  ListAdminAllTransactionsBusinessRowsResponse,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_EXPORT_PAGE_SIZE,
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
  ADMIN_ALL_TXN_TIME_ZONE,
  MAX_ADMIN_ALL_TXN_EXPORT_BUSINESSES,
  MAX_ADMIN_ALL_TXN_EXPORT_MS,
  MAX_ADMIN_ALL_TXN_EXPORT_REQUESTS,
} from '../types/adminAllTransactionsBusinessRows';

export type AdminAllTxnExportFormat = 'pdf' | 'csv';

export interface AdminAllTxnExportFilterSnapshot {
  source: AdminAllTransactionsSource;
  fromDate: string;
  toDate: string;
  transactionType: AdminAllTxnWalkInType | null;
  requestType: AdminAllTxnRequestType | null;
  status: AdminAllTxnBusinessStatus | null;
}

export interface AdminAllTxnExportRow {
  business: string;
  owner: string;
  registeredAgents: string;
  count: string;
  amount: string;
  status: string;
}

export interface AdminAllTxnExportReport {
  title: string;
  sourceLabel: string;
  fromDate: string;
  toDate: string;
  timeZone: typeof ADMIN_ALL_TXN_TIME_ZONE;
  typeLabel: string;
  statusLabel: string;
  countHeader: string;
  amountHeader: string;
  businessCount: number;
  rows: AdminAllTxnExportRow[];
  snapshot: AdminAllTxnExportFilterSnapshot;
}

export interface AdminAllTxnExportFile {
  format: AdminAllTxnExportFormat;
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export class AdminAllTxnExportError extends Error {
  readonly kind:
    | 'invalid_filters'
    | 'unavailable'
    | 'cap'
    | 'timeout'
    | 'request_limit'
    | 'repeated_token'
    | 'filters_changed'
    | 'session_changed'
    | 'read_failed';

  constructor(
    kind: AdminAllTxnExportError['kind'],
    message: string
  ) {
    super(message);
    this.name = 'AdminAllTxnExportError';
    this.kind = kind;
  }
}

export interface CollectAdminAllTxnExportOptions {
  snapshot: AdminAllTxnExportFilterSnapshot;
  sessionKey: string;
  getSessionKey: () => string;
  getCurrentSnapshot: () => AdminAllTxnExportFilterSnapshot;
  listPage?: (
    input: ListAdminAllTransactionsBusinessRowsInput
  ) => Promise<ListAdminAllTransactionsBusinessRowsResponse>;
  now?: () => number;
  maxBusinesses?: number;
  maxRequests?: number;
  maxDurationMs?: number;
  pageSize?: number;
  onProgress?: (progress: { pages: number; businesses: number }) => void;
}

const SOURCE_LABELS: Record<AdminAllTransactionsSource, string> = {
  [ADMIN_ALL_TXN_SOURCE_CASH_PICKUP]: 'Completed Cash Pickup',
  [ADMIN_ALL_TXN_SOURCE_WALK_IN]: 'Recorded Walk-In',
  [ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT]: 'Completed Agent Liquidity',
  [ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT]: 'Completed Owner Cash/Float',
};

export function adminAllTxnExportSourceLabel(
  source: AdminAllTransactionsSource
): string {
  return SOURCE_LABELS[source];
}

export function adminAllTxnExportCountHeader(
  source: AdminAllTransactionsSource
): string {
  return source === ADMIN_ALL_TXN_SOURCE_WALK_IN
    ? 'Recorded Count'
    : 'Completed Count';
}

export function adminAllTxnExportAmountHeader(
  source: AdminAllTransactionsSource
): string {
  switch (source) {
    case ADMIN_ALL_TXN_SOURCE_WALK_IN:
      return 'Recorded Walk-In Amount (ZMW)';
    case ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT:
      return 'Completed Agent Liquidity Amount (ZMW)';
    case ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT:
      return 'Completed Owner Cash/Float Amount (ZMW)';
    default:
      return 'Completed Cash Pickup Amount (ZMW)';
  }
}

export function snapshotsEqual(
  left: AdminAllTxnExportFilterSnapshot,
  right: AdminAllTxnExportFilterSnapshot
): boolean {
  return (
    left.source === right.source &&
    left.fromDate === right.fromDate &&
    left.toDate === right.toDate &&
    left.transactionType === right.transactionType &&
    left.requestType === right.requestType &&
    left.status === right.status
  );
}

function typeLabel(snapshot: AdminAllTxnExportFilterSnapshot): string {
  if (snapshot.source === ADMIN_ALL_TXN_SOURCE_WALK_IN) {
    if (snapshot.transactionType === 'deposit') return 'Deposit';
    if (snapshot.transactionType === 'withdrawal') return 'Withdrawal';
    if (snapshot.transactionType === 'purchase') return 'Purchase';
    return 'All Walk-In types';
  }
  if (
    snapshot.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
    snapshot.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
  ) {
    if (snapshot.requestType === 'cash') return 'Cash';
    if (snapshot.requestType === 'float') return 'Float';
    return 'All Cash/Float types';
  }
  return 'Not applicable';
}

function statusLabel(status: AdminAllTxnBusinessStatus | null): string {
  return status ?? 'All Business statuses';
}

function formatCompleteAmount(amount: string): string {
  return `ZMW ${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function assertExportableRow(row: AdminAllTransactionsBusinessRow): void {
  if (
    row.registeredAgentCount.state !== 'complete' ||
    row.sourceCount.state !== 'complete' ||
    row.sourceAmount.state !== 'complete'
  ) {
    throw new AdminAllTxnExportError(
      'unavailable',
      'Export stopped because a Business count or amount is unavailable. Narrow the filters or try again. No file was downloaded.'
    );
  }
}

function toExportRow(row: AdminAllTransactionsBusinessRow): AdminAllTxnExportRow {
  if (
    row.registeredAgentCount.state !== 'complete' ||
    row.sourceCount.state !== 'complete' ||
    row.sourceAmount.state !== 'complete'
  ) {
    throw new AdminAllTxnExportError(
      'unavailable',
      'Export stopped because a Business count or amount is unavailable. Narrow the filters or try again. No file was downloaded.'
    );
  }
  return {
    business: `${row.name} (${row.businessId})`,
    owner: row.ownerName?.trim() || '—',
    registeredAgents: String(row.registeredAgentCount.count),
    count: String(row.sourceCount.count),
    amount: formatCompleteAmount(row.sourceAmount.amount),
    status: row.status,
  };
}

function assertGuards(opts: CollectAdminAllTxnExportOptions, startedAt: number): void {
  const now = opts.now ?? Date.now;
  const maxDurationMs = opts.maxDurationMs ?? MAX_ADMIN_ALL_TXN_EXPORT_MS;
  if (now() - startedAt > maxDurationMs) {
    throw new AdminAllTxnExportError(
      'timeout',
      'Export stopped because listing took too long. Try again with a narrower date range. No file was downloaded.'
    );
  }
  if (opts.getSessionKey() !== opts.sessionKey) {
    throw new AdminAllTxnExportError(
      'session_changed',
      'Export stopped because the signed-in session changed. Sign in again and retry. No file was downloaded.'
    );
  }
  if (!snapshotsEqual(opts.getCurrentSnapshot(), opts.snapshot)) {
    throw new AdminAllTxnExportError(
      'filters_changed',
      'Export stopped because the filters changed. Start Export again. No file was downloaded.'
    );
  }
}

export async function collectAdminAllTransactionsExportReport(
  opts: CollectAdminAllTxnExportOptions
): Promise<AdminAllTxnExportReport> {
  const snapshot = opts.snapshot;
  if (
    !canListAdminAllTransactionsBusinessRows({
      fromDate: snapshot.fromDate,
      toDate: snapshot.toDate,
    })
  ) {
    throw new AdminAllTxnExportError(
      'invalid_filters',
      'Select both Africa/Lusaka dates before exporting. No file was downloaded.'
    );
  }

  const listPage = opts.listPage ?? listAdminAllTransactionsBusinessRowsPage;
  const maxBusinesses = opts.maxBusinesses ?? MAX_ADMIN_ALL_TXN_EXPORT_BUSINESSES;
  const maxRequests = opts.maxRequests ?? MAX_ADMIN_ALL_TXN_EXPORT_REQUESTS;
  const pageSize = opts.pageSize ?? ADMIN_ALL_TXN_EXPORT_PAGE_SIZE;
  const startedAt = (opts.now ?? Date.now)();
  const seenTokens = new Set<string>();
  const rows: AdminAllTxnExportRow[] = [];
  let pageToken: string | null = null;
  let pages = 0;

  while (true) {
    assertGuards(opts, startedAt);
    if (pages >= maxRequests) {
      throw new AdminAllTxnExportError(
        'request_limit',
        'Export stopped because listing needed too many pages. Narrow the filters and try again. No file was downloaded.'
      );
    }

    let page: ListAdminAllTransactionsBusinessRowsResponse;
    try {
      page = await listPage({
        source: snapshot.source,
        fromDate: snapshot.fromDate,
        toDate: snapshot.toDate,
        transactionType: snapshot.transactionType,
        requestType: snapshot.requestType,
        status: snapshot.status,
        pageSize,
        pageToken,
      });
    } catch (err) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: string }).message || '')
          : '';
      throw new AdminAllTxnExportError(
        'read_failed',
        message
          ? `Export stopped because All Transactions could not be loaded. ${message} No file was downloaded.`
          : 'Export stopped because All Transactions could not be loaded. Try again. No file was downloaded.'
      );
    }

    pages += 1;
    assertGuards(opts, startedAt);

    if (
      page.source !== snapshot.source ||
      page.fromDate !== snapshot.fromDate ||
      page.toDate !== snapshot.toDate ||
      (page.transactionType ?? null) !== snapshot.transactionType ||
      (page.requestType ?? null) !== snapshot.requestType ||
      (page.status ?? null) !== snapshot.status
    ) {
      throw new AdminAllTxnExportError(
        'read_failed',
        'Export stopped because a listing page did not match the selected filters. Try again. No file was downloaded.'
      );
    }

    for (const business of page.businesses) {
      assertExportableRow(business);
      if (rows.length >= maxBusinesses) {
        throw new AdminAllTxnExportError(
          'cap',
          `Export stopped because more than ${maxBusinesses} Businesses matched. Narrow the filters and try again. No file was downloaded.`
        );
      }
      rows.push(toExportRow(business));
    }

    opts.onProgress?.({ pages, businesses: rows.length });

    const nextPageToken = page.nextPageToken;
    if (!nextPageToken) break;
    if (rows.length >= maxBusinesses) {
      throw new AdminAllTxnExportError(
        'cap',
        `Export stopped because more than ${maxBusinesses} Businesses matched. Narrow the filters and try again. No file was downloaded.`
      );
    }
    if (seenTokens.has(nextPageToken) || nextPageToken === pageToken) {
      throw new AdminAllTxnExportError(
        'repeated_token',
        'Export stopped because a listing page token repeated. Try again. No file was downloaded.'
      );
    }
    seenTokens.add(nextPageToken);
    pageToken = nextPageToken;
  }

  const sourceLabel = adminAllTxnExportSourceLabel(snapshot.source);
  return {
    title: `All Transactions Business Summary — ${sourceLabel} — ${snapshot.fromDate} to ${snapshot.toDate} (${ADMIN_ALL_TXN_TIME_ZONE})`,
    sourceLabel,
    fromDate: snapshot.fromDate,
    toDate: snapshot.toDate,
    timeZone: ADMIN_ALL_TXN_TIME_ZONE,
    typeLabel: typeLabel(snapshot),
    statusLabel: statusLabel(snapshot.status),
    countHeader: adminAllTxnExportCountHeader(snapshot.source),
    amountHeader: adminAllTxnExportAmountHeader(snapshot.source),
    businessCount: rows.length,
    rows,
    snapshot,
  };
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function protectSpreadsheetText(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

export function escapeCsvCell(value: string, protectFormula = true): string {
  const text = protectFormula ? protectSpreadsheetText(value) : value;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildAdminAllTransactionsExportCsv(
  report: AdminAllTxnExportReport
): string {
  const meta = [
    ['Report', report.title],
    ['Source', report.sourceLabel],
    ['From (Africa/Lusaka)', report.fromDate],
    ['To (Africa/Lusaka)', report.toDate],
    ['Type', report.typeLabel],
    ['Business account status', report.statusLabel],
    ['Businesses', String(report.businessCount)],
  ];
  if (report.businessCount === 0) {
    meta.push(['Result', '0 Businesses']);
  }
  const headers = [
    'Business',
    'Owner',
    'Registered Agents',
    report.countHeader,
    report.amountHeader,
    'Business Account Status',
  ];
  const lines = [
    ...meta.map(
      ([label, value]) =>
        `${escapeCsvCell(label, false)},${escapeCsvCell(value)}`
    ),
    '',
    headers.map((header) => escapeCsvCell(header, false)).join(','),
    ...report.rows.map((row) =>
      [
        escapeCsvCell(row.business),
        escapeCsvCell(row.owner),
        escapeCsvCell(row.registeredAgents, false),
        escapeCsvCell(row.count, false),
        escapeCsvCell(row.amount, false),
        escapeCsvCell(row.status),
      ].join(',')
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function pdfEscape(value: string): string {
  return value
    .replace(/[—–]/g, '-')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, '?');
}

function wrapPdfText(value: string, maxChars: number): string[] {
  const text = value.trim() || '—';
  if (text.length <= maxChars) return [text];
  const lines: string[] = [];
  let remaining = text;
  while (remaining.length > maxChars) {
    let splitAt = remaining.lastIndexOf(' ', maxChars);
    if (splitAt < Math.floor(maxChars / 2)) splitAt = maxChars;
    lines.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) lines.push(remaining);
  return lines;
}

interface PdfPageContent {
  commands: string[];
}

function drawText(
  page: PdfPageContent,
  text: string,
  x: number,
  y: number,
  size: number,
  bold = false
): void {
  page.commands.push(
    `BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`
  );
}

export function buildAdminAllTransactionsExportPdf(
  report: AdminAllTxnExportReport
): Uint8Array {
  const pageWidth = 842;
  const pageHeight = 595;
  const marginX = 28;
  const tableTop = 478;
  const rowLineHeight = 12;
  const footerY = 24;
  const colX = [28, 248, 372, 456, 536, 708];
  const colChars = [34, 20, 12, 12, 26, 16];
  const headerChars = [18, 12, 12, 12, 18, 14];
  const headers = [
    'Business',
    'Owner',
    'Registered Agents',
    report.countHeader,
    report.amountHeader,
    'Business Account Status',
  ];

  const pages: PdfPageContent[] = [];
  let page: PdfPageContent = { commands: [] };
  let y = tableTop;

  const startPage = () => {
    page = { commands: [] };
    pages.push(page);
    drawText(page, report.title, marginX, 562, 11, true);
    drawText(
      page,
      `Source: ${report.sourceLabel}`,
      marginX,
      546,
      9
    );
    drawText(
      page,
      `Dates: ${report.fromDate} to ${report.toDate} (${report.timeZone})`,
      360,
      546,
      9
    );
    drawText(page, `Type: ${report.typeLabel}`, marginX, 532, 9);
    drawText(
      page,
      `Business account status: ${report.statusLabel}`,
      250,
      532,
      9
    );
    drawText(page, `Businesses: ${report.businessCount}`, 560, 532, 9);
    const wrappedHeaders = headers.map((header, index) =>
      wrapPdfText(header, headerChars[index])
    );
    const headerLines = Math.max(...wrappedHeaders.map((header) => header.length));
    wrappedHeaders.forEach((header, index) => {
      header.forEach((line, lineIndex) => {
        drawText(page, line, colX[index], 512 - lineIndex * 10, 8, true);
      });
    });
    page.commands.push(
      `0.7 w 28 ${(512 - headerLines * 10).toFixed(2)} m 814 ${(512 - headerLines * 10).toFixed(2)} l S`
    );
    y = tableTop;
  };

  startPage();

  if (report.rows.length === 0) {
    drawText(page, '0 Businesses', marginX, y, 10, true);
  } else {
    for (const row of report.rows) {
      const cells = [
        wrapPdfText(row.business, colChars[0]),
        wrapPdfText(row.owner, colChars[1]),
        wrapPdfText(row.registeredAgents, colChars[2]),
        wrapPdfText(row.count, colChars[3]),
        wrapPdfText(row.amount, colChars[4]),
        wrapPdfText(row.status, colChars[5]),
      ];
      const lineCount = Math.max(...cells.map((cell) => cell.length));
      const needed = lineCount * rowLineHeight + 6;
      if (y - needed < footerY + 16) {
        startPage();
      }
      for (let line = 0; line < lineCount; line += 1) {
        cells.forEach((cell, index) => {
          if (cell[line]) {
            drawText(page, cell[line], colX[index], y, 8);
          }
        });
        y -= rowLineHeight;
      }
      y -= 4;
    }
  }

  pages.forEach((pdfPage, index) => {
    drawText(
      pdfPage,
      `Page ${index + 1} of ${pages.length}`,
      marginX,
      footerY,
      8
    );
  });

  const objects: string[] = [];
  const addObject = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegular = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBold = addObject(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
  );
  const pageIds: number[] = [];
  const contentIds: number[] = [];

  pages.forEach((pdfPage) => {
    const stream = pdfPage.commands.join('\n');
    contentIds.push(
      addObject(
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
      )
    );
  });

  const pagesId = objects.length + pages.length + 1;
  pages.forEach((_, index) => {
    pageIds.push(
      addObject(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentIds[index]} 0 R >>`
      )
    );
  });
  const actualPagesId = addObject(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  );
  if (actualPagesId !== pagesId) {
    throw new Error('PDF page tree allocation failed.');
  }
  const catalogId = addObject(`<< /Type /Catalog /Pages ${actualPagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

export function buildAdminAllTransactionsExportFile(
  report: AdminAllTxnExportReport,
  format: AdminAllTxnExportFormat
): AdminAllTxnExportFile {
  const stamp = `${report.fromDate}_to_${report.toDate}`;
  const sourceSlug = report.sourceLabel.replace(/[^A-Za-z0-9]+/g, '_');
  if (format === 'csv') {
    const csv = buildAdminAllTransactionsExportCsv(report);
    return {
      format,
      filename: `TellerBud_All_Transactions_${sourceSlug}_${stamp}.csv`,
      mimeType: 'text/csv;charset=utf-8;',
      bytes: new TextEncoder().encode(csv),
    };
  }
  return {
    format,
    filename: `TellerBud_All_Transactions_${sourceSlug}_${stamp}.pdf`,
    mimeType: 'application/pdf',
    bytes: buildAdminAllTransactionsExportPdf(report),
  };
}

export function downloadAdminAllTransactionsExportFile(
  file: AdminAllTxnExportFile
): void {
  const blob = new Blob([file.bytes], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
