import {
  describeBusinessWalletStatementPresentation,
  formatBusinessWalletStatementCatDateTime,
  formatBusinessWalletStatementNgweePlain,
  statementDisplayName,
} from '../auth/businessWalletStatement';
import type {
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function protectStatementSpreadsheetText(value: string): string {
  const stripped = value.replace(/^[\s\u0000-\u001F\u007F\uFEFF]+/, '');
  if (FORMULA_PREFIX.test(value) || FORMULA_PREFIX.test(stripped)) {
    return `'${value}`;
  }
  return value;
}

export function escapeStatementCsvCell(
  value: string,
  protectFormula = true
): string {
  const text = protectFormula ? protectStatementSpreadsheetText(value) : value;
  return `"${text.replace(/"/g, '""')}"`;
}

function csvRow(cells: string[]): string {
  return cells.join(',');
}

function padRow(cells: string[], width: number): string[] {
  const next = cells.slice();
  while (next.length < width) next.push('');
  return next;
}

function metaRow(
  label: string,
  value: string,
  width: number,
  protect = true
): string {
  return csvRow(
    padRow(
      [escapeStatementCsvCell(label, false), escapeStatementCsvCell(value, protect)],
      width
    ).map((cell, index) => (index < 2 ? cell : escapeStatementCsvCell(cell, false)))
  );
}

export function buildBusinessWalletStatementCsv(
  statement: BusinessWalletStatementSuccess,
  role: BusinessWalletStatementRole,
  fallbackBusinessName: string
): string {
  const includeReason = role === 'super_admin';
  const presentation = describeBusinessWalletStatementPresentation(
    statement,
    fallbackBusinessName
  );
  const headers = [
    'Date and Time',
    'Transaction Timestamp',
    'Transaction Reference',
    'Transaction Type',
    'Direction',
    'Credit',
    'Debit Applicability',
    'Settled Balance After',
    'Held Balance After',
    'Available Balance After',
  ];
  if (includeReason) headers.push('Reason');
  const width = headers.length;

  const lines: string[] = [
    metaRow('Statement Reference', statement.generationId, width, false),
    metaRow(
      'Business Name',
      statementDisplayName(statement, fallbackBusinessName),
      width
    ),
    metaRow('Business ID', statement.businessId, width, false),
    metaRow('Statement Period', presentation.statementPeriod, width, false),
    metaRow('Statement Period From', statement.fromDate, width, false),
    metaRow('Statement Period To', statement.toDate, width, false),
    metaRow(
      'Effective Start',
      presentation.effectiveStartNote
        ? presentation.effectiveStartNote.replace(/^Effective start /, '')
        : formatBusinessWalletStatementCatDateTime(statement.effectiveFromAt) +
          ' CAT',
      width,
      false
    ),
    metaRow('Effective Start Timestamp', statement.effectiveFromAt, width, false),
    metaRow(
      'Effective End Timestamp',
      statement.effectiveToAt,
      width,
      false
    ),
    metaRow(
      'Effective End Inclusive',
      statement.effectiveToInclusive ? 'yes' : 'no',
      width,
      false
    ),
    metaRow('Financial Snapshot', presentation.financialSnapshot, width, false),
    metaRow(
      'Financial Snapshot Timestamp',
      statement.financialCutoffAt,
      width,
      false
    ),
    metaRow('Generation Started', presentation.generationStarted, width, false),
    metaRow('Generation Started Timestamp', statement.generatedAt, width, false),
    metaRow(
      'Partial Current Day',
      statement.partialCurrentDay ? 'yes' : 'no',
      width,
      false
    ),
    metaRow('Currency', statement.currency, width, false),
    metaRow(
      'Opening Settled Balance',
      formatBusinessWalletStatementNgweePlain(statement.openingSettledBalanceNgwee),
      width,
      false
    ),
    metaRow(
      'Opening Held Balance',
      formatBusinessWalletStatementNgweePlain(statement.openingHeldBalanceNgwee),
      width,
      false
    ),
    metaRow(
      'Opening Available Balance',
      formatBusinessWalletStatementNgweePlain(
        statement.openingAvailableBalanceNgwee
      ),
      width,
      false
    ),
    metaRow(
      'Total Credits',
      formatBusinessWalletStatementNgweePlain(statement.totalCreditsNgwee),
      width,
      false
    ),
    metaRow('Debit Total Applicability', 'not_applicable', width, false),
    metaRow('Hold Movement Applicability', 'not_applicable', width, false),
    metaRow('Release Movement Applicability', 'not_applicable', width, false),
    metaRow('Transaction Count', String(statement.transactionCount), width, false),
    metaRow(
      'Closing Settled Balance',
      formatBusinessWalletStatementNgweePlain(statement.closingSettledBalanceNgwee),
      width,
      false
    ),
    metaRow(
      'Closing Held Balance',
      formatBusinessWalletStatementNgweePlain(statement.closingHeldBalanceNgwee),
      width,
      false
    ),
    metaRow(
      'Closing Available Balance',
      formatBusinessWalletStatementNgweePlain(
        statement.closingAvailableBalanceNgwee
      ),
      width,
      false
    ),
  ];

  if (statement.legalBusinessName) {
    lines.splice(
      2,
      0,
      metaRow('Legal Business Name', statement.legalBusinessName, width)
    );
  }
  if (presentation.includedThroughNote) {
    lines.splice(
      11,
      0,
      metaRow(
        'Included Through',
        presentation.includedThroughNote.replace(/^Included through /, ''),
        width,
        false
      )
    );
  }

  lines.push(csvRow(padRow([], width).map(() => escapeStatementCsvCell('', false))));
  lines.push(csvRow(headers.map((header) => escapeStatementCsvCell(header, false))));

  for (const entry of statement.entries) {
    const row = [
      escapeStatementCsvCell(
        `${formatBusinessWalletStatementCatDateTime(entry.createdAt)} CAT`,
        false
      ),
      escapeStatementCsvCell(entry.createdAt, false),
      escapeStatementCsvCell(entry.entryId),
      escapeStatementCsvCell('Manual Credit', false),
      escapeStatementCsvCell('Credit', false),
      escapeStatementCsvCell(
        formatBusinessWalletStatementNgweePlain(entry.amountNgwee),
        false
      ),
      escapeStatementCsvCell('not_applicable', false),
      escapeStatementCsvCell(
        formatBusinessWalletStatementNgweePlain(entry.settledBalanceNgweeAfter),
        false
      ),
      escapeStatementCsvCell(
        formatBusinessWalletStatementNgweePlain(entry.heldBalanceNgweeAfter),
        false
      ),
      escapeStatementCsvCell(
        formatBusinessWalletStatementNgweePlain(entry.availableBalanceNgweeAfter),
        false
      ),
    ];
    if (includeReason) {
      row.push(escapeStatementCsvCell(entry.reason || ''));
    }
    lines.push(csvRow(row));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
