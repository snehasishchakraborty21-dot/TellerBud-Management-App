import {
  buildBusinessWalletStatementFilename,
  mapBusinessWalletStatementError,
} from '../auth/businessWalletStatement';
import type {
  BusinessWalletStatementFile,
  BusinessWalletStatementFormat,
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';
import { buildBusinessWalletStatementCsv } from './businessWalletStatementCsv';
import type { BusinessWalletStatementPdfAssets } from './businessWalletStatementPdf';

let activeGenerationToken: symbol | null = null;

export function isStatementGenerationActive(): boolean {
  return activeGenerationToken !== null;
}

export function beginStatementGeneration(): symbol {
  if (activeGenerationToken) {
    throw {
      kind: 'invalid_request',
      message: 'A statement download is already in progress.',
    };
  }
  activeGenerationToken = Symbol('statement-generation');
  return activeGenerationToken;
}

export function endStatementGeneration(token: symbol): void {
  if (activeGenerationToken === token) {
    activeGenerationToken = null;
  }
}

export function resetStatementGenerationLockForTests(): void {
  activeGenerationToken = null;
}

export async function renderBusinessWalletStatementFile(
  statement: BusinessWalletStatementSuccess,
  role: BusinessWalletStatementRole,
  fallbackBusinessName: string,
  format: BusinessWalletStatementFormat,
  pdfAssets?: BusinessWalletStatementPdfAssets
): Promise<BusinessWalletStatementFile> {
  try {
    if (format === 'csv') {
      const csv = buildBusinessWalletStatementCsv(
        statement,
        role,
        fallbackBusinessName
      );
      return {
        format,
        filename: buildBusinessWalletStatementFilename(
          statement.businessId,
          statement.fromDate,
          statement.toDate,
          'csv'
        ),
        mimeType: 'text/csv;charset=utf-8;',
        bytes: new TextEncoder().encode(csv),
      };
    }
    const pdf = await import('./businessWalletStatementPdf');
    const bytes = await pdf.buildBusinessWalletStatementPdf(
      statement,
      role,
      fallbackBusinessName,
      pdfAssets
    );
    return {
      format: 'pdf',
      filename: buildBusinessWalletStatementFilename(
        statement.businessId,
        statement.fromDate,
        statement.toDate,
        'pdf'
      ),
      mimeType: 'application/pdf',
      bytes,
    };
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      ((err as { kind?: string }).kind === 'pdf_page_limit' ||
        (err as { kind?: string }).kind === 'pdf_render' ||
        (err as { kind?: string }).kind === 'csv_render')
    ) {
      throw err;
    }
    throw {
      kind: format === 'csv' ? 'csv_render' : 'pdf_render',
      message:
        format === 'csv'
          ? 'The CSV statement could not be generated.'
          : 'The PDF statement could not be generated.',
    };
  }
}

export function downloadBusinessWalletStatementFile(
  file: BusinessWalletStatementFile
): () => void {
  const copy = new Uint8Array(file.bytes);
  const blob = new Blob([copy], { type: file.mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  const revoke = () => {
    URL.revokeObjectURL(url);
  };
  window.setTimeout(revoke, 1500);
  return revoke;
}

export function assertStatementDownloadStillAuthorised(input: {
  cancelled: boolean;
  expectedUid: string;
  expectedRole: BusinessWalletStatementRole;
  expectedBusinessId: string;
  currentUid: string | undefined;
  currentRole: BusinessWalletStatementRole | null;
  currentBusinessId: string | null;
}): void {
  if (
    input.cancelled ||
    !input.currentUid ||
    input.currentUid !== input.expectedUid ||
    input.currentRole !== input.expectedRole ||
    input.currentBusinessId !== input.expectedBusinessId
  ) {
    throw mapBusinessWalletStatementError({
      kind: 'stale_session',
      message: 'Statement download was cancelled because the session changed.',
    });
  }
}
