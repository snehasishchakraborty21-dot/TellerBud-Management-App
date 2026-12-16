import { CustomerWalletRecord, WalletAccountState } from '../types/customerWallet';
import { MOCK_CUSTOMER_WALLETS } from '../data/mockCustomerWalletData';
import { assertDemoOperationalActionsAllowed } from '../config/productionSafety';
import {
  refuseLiveFirebaseMockCustomerWalletRead,
  refuseLiveFirebaseMockFinancialMutation,
} from '../auth/liveFinancialSession';
import type { AuthSource } from '../types/auth';

const STORAGE_KEY = 'tellerbud_customer_wallets_v1';

export interface WalletAuditEntry {
  id: string;
  walletId: string;
  customerId: string;
  customerName: string;
  action: 'SUSPEND' | 'REACTIVATE';
  actor: string;
  timestamp: string;
  reason?: string;
}

class CustomerWalletService {
  private wallets: CustomerWalletRecord[] = [];
  private auditLogs: WalletAuditEntry[] = [];
  private listeners: Array<() => void> = [];

  constructor() {
    this.init();
  }

  private init() {
    // Production: do not load or persist mock wallet operational state.
    if (!assertDemoOperationalActionsAllowed()) {
      this.wallets = [];
      return;
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const uniqueMap = new Map<string, CustomerWalletRecord>();
          for (const item of parsed) {
            if (item && item.walletId && !uniqueMap.has(item.walletId)) {
              uniqueMap.set(item.walletId, item);
            }
          }
          this.wallets = Array.from(uniqueMap.values());
          this.saveToStorage();
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load customer wallets from storage:', e);
    }
    
    // Fallback to deduplicated mock data
    const uniqueMap = new Map<string, CustomerWalletRecord>();
    for (const item of MOCK_CUSTOMER_WALLETS) {
      if (item && item.walletId && !uniqueMap.has(item.walletId)) {
        uniqueMap.set(item.walletId, item);
      }
    }
    this.wallets = Array.from(uniqueMap.values());
    this.saveToStorage();
  }

  private saveToStorage() {
    if (!assertDemoOperationalActionsAllowed()) {
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.wallets));
    } catch (e) {
      console.warn('Failed to save customer wallets to storage:', e);
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  public getWallets(
    session?: { authSource?: AuthSource } | null
  ): CustomerWalletRecord[] {
    if (refuseLiveFirebaseMockCustomerWalletRead(session)) {
      return [];
    }
    return [...this.wallets];
  }

  public getWalletById(
    walletId: string,
    session?: { authSource?: AuthSource } | null
  ): CustomerWalletRecord | undefined {
    if (refuseLiveFirebaseMockCustomerWalletRead(session)) {
      return undefined;
    }
    const clean = (walletId || '').trim().toUpperCase();
    return this.wallets.find(
      (w) => w.walletId.toUpperCase() === clean || w.customerId.toUpperCase() === clean
    );
  }

  public suspendWallet(
    walletId: string,
    reason: string,
    actingAdmin: string = 'Sililo Lubinda (Admin)',
    session?: { authSource?: AuthSource } | null
  ): boolean {
    if (refuseLiveFirebaseMockFinancialMutation(session)) {
      return false;
    }
    if (!assertDemoOperationalActionsAllowed()) {
      return false;
    }
    const index = this.wallets.findIndex(
      (w) => w.walletId === walletId || w.customerId === walletId
    );
    if (index === -1) return false;

    const wallet = this.wallets[index];
    const updatedWallet: CustomerWalletRecord = {
      ...wallet,
      walletState: 'Suspended',
      lastUpdated: 'Just now',
      lastUpdatedTimestamp: new Date().toISOString(),
      reviewReason: reason ? `Suspended by Admin: ${reason}` : wallet.reviewReason,
    };

    this.wallets[index] = updatedWallet;

    this.auditLogs.unshift({
      id: `AUD-WAL-${Date.now()}`,
      walletId: wallet.walletId,
      customerId: wallet.customerId,
      customerName: wallet.customerName,
      action: 'SUSPEND',
      actor: actingAdmin,
      timestamp: new Date().toLocaleString(),
      reason: reason.trim(),
    });

    this.notify();
    return true;
  }

  public reactivateWallet(
    walletId: string,
    actingAdmin: string = 'Sililo Lubinda (Admin)',
    session?: { authSource?: AuthSource } | null
  ): boolean {
    if (refuseLiveFirebaseMockFinancialMutation(session)) {
      return false;
    }
    if (!assertDemoOperationalActionsAllowed()) {
      return false;
    }
    const index = this.wallets.findIndex(
      (w) => w.walletId === walletId || w.customerId === walletId
    );
    if (index === -1) return false;

    const wallet = this.wallets[index];
    const updatedWallet: CustomerWalletRecord = {
      ...wallet,
      walletState: 'Active',
      lastUpdated: 'Just now',
      lastUpdatedTimestamp: new Date().toISOString(),
    };

    this.wallets[index] = updatedWallet;

    this.auditLogs.unshift({
      id: `AUD-WAL-${Date.now()}`,
      walletId: wallet.walletId,
      customerId: wallet.customerId,
      customerName: wallet.customerName,
      action: 'REACTIVATE',
      actor: actingAdmin,
      timestamp: new Date().toLocaleString(),
    });

    this.notify();
    return true;
  }
}

export const customerWalletService = new CustomerWalletService();
