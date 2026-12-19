import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';
import { MOCK_CUSTOMER_WITHDRAWALS } from './mockWithdrawalData';
import { MOCK_AUTHORITATIVE_LEDGER, MOCK_LEDGER_KPIS } from './mockWalletLedgerData';
import {
  MOCK_AGENT_TRANSACTION_REVENUE_RECORDS,
  MOCK_BUSINESS_AGENTS,
  MOCK_CHARGE_RECORDS,
  REGISTERED_BUSINESSES,
} from './mockChargesCommissionsData';
import { MOCK_WALLET_FUNDING_RECORDS } from './mockWalletFundingData';
import { MOCK_VENDOR_RECORDS } from './mockVendorData';
import { INITIAL_SERVICE_MODES } from './mockServiceModes';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const DEMO_NEEDLES = [
  'Mwamba Mulenga',
  'TB-WDL-008812',
  'TB-CUS-001052',
  '+260 97 123 9012',
  'TB-WAL-1052',
  '15450',
];

async function compileProduction(
  entry: string,
  options?: { evaluate?: boolean; platform?: 'node' | 'browser' }
): Promise<{ js: string; exports: Record<string, any> }> {
  const evaluate = options?.evaluate ?? true;
  const platform = options?.platform ?? 'node';
  const result = await esbuild.build({
    absWorkingDir: repoRoot,
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform,
    format: platform === 'browser' ? 'esm' : 'cjs',
    minify: true,
    define: {
      'import.meta.env.PROD': 'true',
      'import.meta.env.DEV': 'false',
      'import.meta.env': JSON.stringify({ PROD: true, DEV: false }),
    },
  });
  const js = result.outputFiles[0].text;
  if (!evaluate) {
    return { js, exports: {} };
  }
  const module: { exports: Record<string, any> } = { exports: {} };
  new Function('module', 'exports', js)(module, module.exports);
  return { js, exports: module.exports };
}

describe('local demo Super Admin seed rows', () => {
  it('keeps demo withdrawals, charges, ledger, funding, vendors, and service modes', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_CUSTOMER_WITHDRAWALS.length).toBe(9);
    expect(MOCK_CUSTOMER_WITHDRAWALS[0]?.reference).toBe('TB-WDL-008812');
    expect(MOCK_CHARGE_RECORDS.length).toBeGreaterThan(0);
    expect(REGISTERED_BUSINESSES.length).toBe(8);
    expect(MOCK_BUSINESS_AGENTS.length).toBeGreaterThan(0);
    expect(MOCK_AGENT_TRANSACTION_REVENUE_RECORDS.length).toBeGreaterThan(0);
    expect(MOCK_AUTHORITATIVE_LEDGER.length).toBeGreaterThan(0);
    expect(MOCK_LEDGER_KPIS.totalLedgerEntries).toBe(1248);
    expect(MOCK_WALLET_FUNDING_RECORDS.length).toBeGreaterThan(0);
    expect(MOCK_VENDOR_RECORDS.length).toBeGreaterThan(0);
    expect(INITIAL_SERVICE_MODES.length).toBeGreaterThan(0);
  });
});

describe('production elimination of this demo batch seeds', () => {
  it('compiles empty production rows and drops exclusive demo literals from gated modules', async () => {
    const withdrawals = await compileProduction('src/data/mockWithdrawalData.ts');
    expect(withdrawals.exports.MOCK_CUSTOMER_WITHDRAWALS).toEqual([]);
    expect(withdrawals.exports.MOCK_WITHDRAWAL_STATUS_SUMMARY).toEqual({
      all: 0,
      pendingReview: 0,
      approved: 0,
      processing: 0,
      paid: 0,
      rejected: 0,
      cancelled: 0,
    });
    expect(withdrawals.js.includes('TB-WDL-008812')).toBe(false);
    expect(withdrawals.js.includes('Lombe Kasonde')).toBe(false);
    expect(withdrawals.js.includes('+260 96 612 9901')).toBe(false);

    const ledger = await compileProduction('src/data/mockWalletLedgerData.ts');
    expect(ledger.exports.MOCK_AUTHORITATIVE_LEDGER).toEqual([]);
    expect(ledger.exports.MOCK_LEDGER_KPIS.totalLedgerEntries).toBe(0);
    expect(ledger.exports.listMockAuthoritativeLedger()).toEqual([]);
    expect(ledger.js.includes('Mwamba Mulenga')).toBe(false);

    const charges = await compileProduction('src/data/mockChargesCommissionsData.ts');
    expect(charges.exports.MOCK_CHARGE_RECORDS).toEqual([]);
    expect(charges.exports.REGISTERED_BUSINESSES).toEqual([]);
    expect(charges.exports.MOCK_BUSINESS_AGENTS).toEqual([]);
    expect(charges.exports.MOCK_AGENT_TRANSACTION_REVENUE_RECORDS).toEqual([]);
    expect(charges.exports.MOCK_CHARGES_COMMISSIONS).toEqual([]);
    expect(charges.exports.MOCK_CHARGES_COMMISSIONS_KPIS.reservationCharges).toBe(0);
    expect(charges.exports.calculateBusinessSummaries([])).toEqual([]);
    expect(charges.exports.calculateAgentRevenueBreakdown([], 'BIZ-LUS-001').breakdown).toEqual([]);
    expect(charges.js.includes('Mwamba Mulenga')).toBe(false);
    expect(charges.js.includes('TB-CUS-001052')).toBe(false);

    const funding = await compileProduction('src/data/mockWalletFundingData.ts');
    expect(funding.exports.MOCK_WALLET_FUNDING_RECORDS).toEqual([]);
    expect(funding.js.includes('Mwamba Mulenga')).toBe(false);
    expect(funding.js.includes('TB-WAL-1052')).toBe(false);
    expect(funding.js.includes('+260 97 778 9012')).toBe(false);

    const walletDetails = await compileProduction('src/data/mockCustomerWalletDetailsData.ts');
    expect(walletDetails.exports.getCustomerWalletReservations('TB-WAL-1052')).toEqual([]);
    expect(walletDetails.exports.getCustomerWalletLedger('TB-WAL-1052')).toEqual([]);
    expect(walletDetails.exports.getCustomerWalletAddFunds('TB-WAL-1052')).toEqual([]);
    expect(walletDetails.exports.getCustomerWalletWithdrawals('TB-WAL-1052')).toEqual([]);
    expect(walletDetails.js.includes('TB-WAL-1052')).toBe(false);

    const vendors = await compileProduction('src/data/mockVendorData.ts');
    expect(vendors.exports.MOCK_VENDOR_RECORDS).toEqual([]);
    expect(vendors.exports.MOCK_VENDOR_SUMMARY.totalVendors).toBe(0);

    const vendorDetails = await compileProduction('src/data/mockVendorDetailData.ts');
    expect(vendorDetails.exports.MOCK_VENDOR_DETAILS_MAP).toEqual({});

    const serviceModes = await compileProduction('src/data/mockServiceModes.ts');
    expect(serviceModes.exports.INITIAL_SERVICE_MODES).toEqual([]);
    expect(serviceModes.exports.INITIAL_CHANGE_HISTORY).toEqual([]);
    expect(serviceModes.exports.getStoredServiceModes()).toEqual([]);
    expect(serviceModes.exports.getServiceModeHistory()).toEqual([]);

    const profile = await compileProduction('src/data/mockCustomerProfileData.ts');
    expect(profile.exports.getCustomerProfileData('TB-CUS-001021')).toBeNull();
    expect(
      profile.exports.getCustomerRequestsList({
        id: 'TB-CUS-001021',
      })
    ).toEqual([]);
    expect(
      profile.exports.getCustomerTransactionsList({
        id: 'TB-CUS-001021',
      })
    ).toEqual([]);
    expect(profile.js.includes('Bupe Chileshe')).toBe(false);
    expect(profile.js.includes('+260 96 223 5588')).toBe(false);

    const admin = await compileProduction('src/data/mockAdminData.ts');
    expect(admin.exports.MOCK_OPERATIONAL_METRICS.activePickupRequests).toBe(0);
    expect(admin.exports.MOCK_REQUIRES_ATTENTION).toEqual([]);
    expect(admin.exports.MOCK_NOTIFICATIONS).toEqual([]);
    expect(admin.exports.MOCK_AGENT_AVAILABILITY.online).toBe(0);

    for (const needle of DEMO_NEEDLES) {
      expect(withdrawals.js.includes(needle)).toBe(false);
    }
  });

  it('compiles dependent modules against empty production seeds without throwing', async () => {
    const evaluableDependents = [
      'src/data/mockCustomerWalletData.ts',
      'src/data/mockCustomerWalletDetailsData.ts',
      'src/data/mockCustomerRequestsData.ts',
      'src/data/mockMobileMoneyData.ts',
    ];
    for (const entry of evaluableDependents) {
      await expect(compileProduction(entry)).resolves.toEqual(
        expect.objectContaining({ js: expect.any(String) })
      );
    }

    const compileOnlyDependents = [
      'src/services/mockAdminService.ts',
      'src/services/customerDirectoryService.ts',
      'src/context/VendorContext.tsx',
      'src/pages/AgentRevenueDetailPage.tsx',
      'src/pages/BusinessChargesRevenueDetailPage.tsx',
      'src/pages/ChargeCommissionDetailPage.tsx',
      'src/pages/ChargesCommissionsPage.tsx',
      'src/pages/WalletLedgerPage.tsx',
      'src/pages/WalletFundingPage.tsx',
      'src/pages/CustomerWalletsPage.tsx',
      'src/pages/DashboardPage.tsx',
      'src/pages/VendorsPage.tsx',
      'src/pages/ServiceModesPage.tsx',
      'src/pages/CustomerProfilePage.tsx',
      'src/pages/CustomerWithdrawalsPage.tsx',
      'src/pages/WalletLedgerPage.tsx',
      'src/components/notifications/NotificationDetailsRelatedRecordCard.tsx',
    ];
    for (const entry of compileOnlyDependents) {
      const compiled = await compileProduction(entry, {
        evaluate: false,
        platform: 'browser',
      });
      expect(compiled.js.length).toBeGreaterThan(0);
    }

    const wallets = await compileProduction('src/data/mockCustomerWalletData.ts');
    expect(wallets.exports.MOCK_CUSTOMER_WALLETS).toEqual([]);
  }, 60000);
});
