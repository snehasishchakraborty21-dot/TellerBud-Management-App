import {
  LayoutDashboard,
  Activity,
  UserCheck,
  GitPullRequest,
  Users,
  Banknote,
  Repeat,
  Store,
  CreditCard,
  PlusCircle,
  ArrowUpRight,
  ArrowLeftRight,
  Wallet,
  BookOpen,
  CheckCheck,
  Receipt,
  Percent,
  Building2,
  Sliders,
  BellRing,
  Settings,
  MessageSquare,
  History,
  FileBarChart,
  FileSpreadsheet,
  ShieldCheck,
  UserCog,
  CalendarCheck,
  Compass,
  Bell,
  User,
  Scale,
  Smartphone,
  MessageSquareText,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import React from 'react';
import { AuthSource, UserRole } from '../types/auth';
import {
  isPathAllowedInProduction,
  isProductionBuild,
} from './productionSafety';

export interface NavSubItem {
  id: string;
  label: string;
  path: string;
  badge?: string | number;
}

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  badge?: string | number;
  children?: NavSubItem[];
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

/**
 * TellerBud Admin Navigation Configuration
 */
export const SUPER_ADMIN_NAVIGATION_CONFIG: NavGroup[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    items: [
      {
        id: 'dashboard-home',
        label: 'Dashboard',
        path: '/super-admin/dashboard',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: 'operations',
    title: 'Operations',
    items: [
      {
        id: 'customer-requests',
        label: 'Customer Requests',
        path: '/super-admin/operations/requests',
        icon: GitPullRequest,
      },
      {
        id: 'booth-receiving-numbers',
        label: 'Booth Receiving Numbers',
        path: '/super-admin/operations/booth-receiving-numbers',
        icon: Smartphone,
      },
      {
        id: 'transaction-verification-disputes',
        label: 'Transaction Verification & Disputes',
        path: '/super-admin/operations/transaction-verification',
        icon: ShieldAlert,
      },
      {
        id: 'agent-to-agent-liquidity',
        label: 'Agent-to-Agent Liquidity',
        path: '/super-admin/operations/agent-to-agent-liquidity',
        icon: Repeat,
      },
      {
        id: 'mobile-money-transactions',
        label: 'Mobile Money Transactions',
        path: '/super-admin/mobile-money-transactions',
        icon: ArrowLeftRight,
      },
      {
        id: 'all-transactions',
        label: 'All Transactions',
        path: '/super-admin/transactions/all',
        icon: Receipt,
      },
    ],
  },
  {
    id: 'people',
    title: 'People',
    items: [
      {
        id: 'customers',
        label: 'Customers',
        path: '/super-admin/people/customers',
        icon: Users,
      },
      {
        id: 'agents',
        label: 'TellerBud Employees',
        path: '/super-admin/people/agents',
        icon: UserCheck,
      },
      {
        id: 'businesses',
        label: 'Businesses',
        path: '/super-admin/people/businesses',
        icon: Building2,
        children: [
          {
            id: 'all-businesses',
            label: 'All Businesses',
            path: '/super-admin/people/businesses',
          },
          {
            id: 'business-onboarding',
            label: 'Business Onboarding',
            path: '/super-admin/people/business-onboarding',
            badge: 3,
          },
        ],
      },
    ],
  },
  {
    id: 'wallets-payments',
    title: 'Wallets & Payments',
    items: [
      {
        id: 'add-funds',
        label: 'Wallet Funding',
        path: '/super-admin/wallets/add-funds',
        icon: PlusCircle,
      },
      {
        id: 'customer-wallets',
        label: 'Customer Wallets',
        path: '/super-admin/wallets/customers',
        icon: Wallet,
      },
      {
        id: 'credit-customer-wallet',
        label: 'Credit Customer Wallet',
        path: '/super-admin/wallets/credit-customer-wallet',
        icon: Banknote,
      },
      {
        id: 'customer-withdrawals',
        label: 'Customer Withdrawals',
        path: '/super-admin/wallets/customer-withdrawals',
        icon: ArrowUpRight,
        badge: 9,
      },
      {
        id: 'business-agent-wallets',
        label: 'Business Global Wallets',
        path: '/super-admin/wallets/business-agent',
        icon: CreditCard,
      },
      {
        id: 'wallet-ledger',
        label: 'Wallet Ledger',
        path: '/super-admin/wallets/ledger',
        icon: BookOpen,
      },
      {
        id: 'api-ledger-reconciliation',
        label: 'API & Ledger Reconciliation',
        path: '/super-admin/wallets/reconciliation',
        icon: CheckCheck,
      },
      {
        id: 'charges-commissions',
        label: 'Charges & Revenue',
        path: '/super-admin/transactions/commissions',
        icon: Percent,
      },
    ],
  },
  {
    id: 'configuration',
    title: 'Configuration',
    items: [
      {
        id: 'vendors',
        label: 'Vendors',
        path: '/super-admin/configuration/vendors',
        icon: Building2,
      },
      {
        id: 'vendor-eligibility',
        label: 'Vendor Eligibility',
        path: '/super-admin/configuration/vendor-eligibility',
        icon: Sliders,
      },
      {
        id: 'cash-pickup-provider-configuration',
        label: 'Provider Configuration',
        path: '/super-admin/configuration/cash-pickup-providers',
        icon: Sliders,
      },
      {
        id: 'service-modes',
        label: 'Service Modes',
        path: '/super-admin/configuration/service-modes',
        icon: Compass,
      },
      {
        id: 'revenue-split-settings',
        label: 'Revenue Split Settings',
        path: '/super-admin/configuration/revenue-split',
        icon: Percent,
      },
      {
        id: 'notifications-config',
        label: 'Notifications',
        path: '/super-admin/configuration/notifications',
        icon: BellRing,
      },
      {
        id: 'system-settings',
        label: 'System Settings',
        path: '/super-admin/configuration/settings',
        icon: Settings,
      },
      {
        id: 'provinces-cities',
        label: 'Provinces & Cities',
        path: '/super-admin/configuration/provinces-cities',
        icon: MapPin,
      },
      {
        id: 'device-allocation',
        label: 'Device Allocation',
        path: '/super-admin/configuration/devices',
        icon: Smartphone,
      },
    ],
  },
];

/**
 * Business Owner Navigation Configuration
 */
export const BUSINESS_OWNER_NAVIGATION_CONFIG: NavGroup[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    items: [
      {
        id: 'dashboard-home',
        label: 'Dashboard',
        path: '/business-owner/dashboard',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: 'operations',
    title: 'Operations',
    items: [
      {
        id: 'live-operations',
        label: 'Live Operations',
        path: '/business-owner/operations/live',
        icon: Activity,
        badge: 4,
      },
      {
        id: 'transaction-verification-disputes',
        label: 'Transaction Verification & Disputes',
        path: '/business-owner/operations/transaction-verification',
        icon: ShieldAlert,
      },
      {
        id: 'agent-cash-float-requests',
        label: 'Cash / Float Requests',
        path: '/business-owner/operations/cash-float-requests',
        icon: Banknote,
        badge: 2,
      },
      {
        id: 'agent-to-agent-liquidity',
        label: 'Agent-to-Agent Liquidity',
        path: '/business-owner/operations/agent-to-agent-liquidity',
        icon: Repeat,
      },
      {
        id: 'mobile-money-transactions',
        label: 'Mobile Money Transactions',
        path: '/business-owner/mobile-money-transactions',
        icon: ArrowLeftRight,
      },
      {
        id: 'all-transactions',
        label: 'All Transactions',
        path: '/business-owner/transactions/all',
        icon: Receipt,
      },
    ],
  },
  {
    id: 'people',
    title: 'People',
    items: [
      {
        id: 'agents',
        label: 'Agents',
        path: '/business-owner/agents',
        icon: UserCheck,
      },
      {
        id: 'attendance-end-of-day',
        label: 'Attendance & End-of-Day',
        path: '/business-owner/people/attendance',
        icon: CalendarCheck,
      },
      {
        id: 'business-profile',
        label: 'Business Profile',
        path: '/business-owner/people/business-profile',
        icon: Building2,
      },
    ],
  },
  {
    id: 'organization-management',
    title: 'Organization Management',
    items: [
      {
        id: 'stores-booths',
        label: 'Stores & Booths',
        path: '/business-owner/organization/stores',
        icon: Store,
      },
      {
        id: 'receiving-numbers',
        label: 'Receiving Mobile Numbers',
        path: '/business-owner/organization/receiving-numbers',
        icon: Smartphone,
      },
      {
        id: 'users-roles',
        label: 'Users & Roles',
        path: '/business-owner/organization/users',
        icon: UserCog,
      },
      {
        id: 'balance-adjustments',
        label: 'Balance Adjustments',
        path: '/business-owner/organization/balance-adjustments',
        icon: Scale,
      },
      {
        id: 'device-management',
        label: 'Device Management',
        path: '/business-owner/organization/devices',
        icon: Smartphone,
      },
    ],
  },
  {
    id: 'wallets-transactions',
    title: 'Wallets & Transactions',
    items: [
      {
        id: 'global-wallet',
        label: 'Global Wallet',
        path: '/business-owner/wallets/global-wallet',
        icon: CreditCard,
      },
      {
        id: 'wallet-ledger',
        label: 'Wallet Ledger',
        path: '/business-owner/wallets/ledger',
        icon: BookOpen,
      },
      {
        id: 'charges-commissions',
        label: 'Charges & Revenue',
        path: '/business-owner/transactions/commissions',
        icon: Percent,
      },
    ],
  },
  {
    id: 'communication',
    title: 'Communication',
    items: [
      {
        id: 'notifications',
        label: 'Notifications',
        path: '/business-owner/communication/notifications',
        icon: Bell,
      },
      {
        id: 'chat-report',
        label: 'Chat Report',
        path: '/business-owner/communication/chat-report',
        icon: MessageSquareText,
      },
    ],
  },
];

function filterNavGroupsForProduction(groups: NavGroup[]): NavGroup[] {
  return groups
    .map((group) => {
      const items: NavItem[] = [];
      for (const item of group.items) {
        const allowedChildren = item.children?.filter((child) =>
          isPathAllowedInProduction(child.path, true)
        );
        const selfAllowed = isPathAllowedInProduction(item.path, true);
        if (!selfAllowed && (!allowedChildren || allowedChildren.length === 0)) {
          continue;
        }
        // Parent path may be mock/blocked while a live child (e.g. Business
        // Onboarding) is allowed — keep the item pointed at the first live child.
        if (!selfAllowed && allowedChildren && allowedChildren.length > 0) {
          items.push({
            ...item,
            path: allowedChildren[0].path,
            children: allowedChildren,
            badge: undefined,
          });
          continue;
        }
        items.push({
          ...item,
          children: allowedChildren,
        });
      }
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
}

/**
 * Live Firebase Business Owner nav: label Assigned Cash Pickup and Cash Pickup
 * Conversations accurately; drop fabricated Live Operations / Cash-Float badges.
 */
export function applyLiveBusinessOwnerNavigation(
  config: NavGroup[]
): NavGroup[] {
  return config.map((group) => ({
    ...group,
    items: group.items.map((item) => {
      if (item.id === 'live-operations') {
        return {
          ...item,
          label: 'Assigned Cash Pickup',
          badge: undefined,
        };
      }
      if (item.id === 'chat-report') {
        return {
          ...item,
          label: 'Cash Pickup Conversations',
        };
      }
      if (item.id === 'mobile-money-transactions') {
        return {
          ...item,
          label: 'Agent-Reported Walk-In Activity',
          path: '/business-owner/walk-in-transactions',
          badge: undefined,
        };
      }
      if (item.id === 'all-transactions') {
        return {
          ...item,
          label: 'Completed Transactions',
          badge: undefined,
        };
      }
      if (item.id === 'agent-to-agent-liquidity') {
        return {
          ...item,
          label: 'Completed Agent Liquidity',
          badge: undefined,
        };
      }
      if (item.id === 'charges-commissions') {
        return {
          ...item,
          label: 'Charges & Revenue (Unavailable)',
          badge: undefined,
        };
      }
      if (item.id === 'global-wallet') {
        return {
          ...item,
          label: 'Global Wallet',
          badge: undefined,
        };
      }
      if (item.id === 'wallet-ledger') {
        return {
          ...item,
          label: 'Wallet Ledger',
          badge: undefined,
        };
      }
      if (item.id === 'balance-adjustments') {
        return {
          ...item,
          label: 'Balance Adjustments (Unavailable)',
          badge: undefined,
        };
      }
      if (item.id === 'business-profile') {
        return {
          ...item,
          label: 'Business Profile',
          badge: undefined,
        };
      }
      if (item.id === 'agent-cash-float-requests') {
        return { ...item, badge: undefined };
      }
      return item;
    }),
  }));
}

export function getNavigationConfigForRole(
  role?: UserRole | null,
  isProd: boolean = isProductionBuild(),
  authSource?: AuthSource | null
): NavGroup[] {
  if (role === 'business_owner') {
    if (authSource === 'firebase' || isProd) {
      return applyLiveBusinessOwnerNavigation(BUSINESS_OWNER_NAVIGATION_CONFIG);
    }
    return BUSINESS_OWNER_NAVIGATION_CONFIG;
  }
  if (role === 'business_admin') {
    // Business Admin cannot perform balance adjustments and chat-report is restricted to Business Owners
    const adminNav = BUSINESS_OWNER_NAVIGATION_CONFIG.map((group) => {
      if (group.id === 'organization-management') {
        return {
          ...group,
          items: group.items.filter(
            (item) =>
              item.id !== 'balance-adjustments' && item.id !== 'receiving-numbers'
          ),
        };
      }
      if (group.id === 'communication') {
        return {
          ...group,
          items: group.items.filter((item) => item.id !== 'chat-report'),
        };
      }
      return group;
    });
    // Live BA: Owner-scoped callables are not reused — mark unavailable destinations.
    // Production hosts only live Firebase BA (demo BA nav stays development-only).
    if (authSource === 'firebase' || isProd) {
      return adminNav.map((group) => ({
        ...group,
        items: group.items.map((item) => {
          if (item.id === 'live-operations') {
            return {
              ...item,
              label: 'Assigned Cash Pickup',
              badge: undefined,
            };
          }
          if (item.id === 'attendance-end-of-day') {
            return {
              ...item,
              label: 'Attendance & End-of-Day',
              badge: undefined,
            };
          }
          if (item.id === 'stores-booths') {
            return {
              ...item,
              label: 'Stores & Booths',
              badge: undefined,
            };
          }
          if (item.id === 'users-roles') {
            return {
              ...item,
              label: 'Staff Directory',
              badge: undefined,
            };
          }
          if (item.id === 'device-management') {
            return {
              ...item,
              label: 'Device Management',
              badge: undefined,
            };
          }
          if (item.id === 'business-profile') {
            return {
              ...item,
              label: 'Business Profile',
              badge: undefined,
            };
          }
          if (item.id === 'agent-cash-float-requests') {
            return {
              ...item,
              label: 'Cash / Float Requests',
              badge: undefined,
            };
          }
          if (item.id === 'mobile-money-transactions') {
            return {
              ...item,
              label: 'Agent-Reported Walk-In Activity',
              path: '/business-owner/walk-in-transactions',
              badge: undefined,
            };
          }
          if (item.id === 'all-transactions') {
            return {
              ...item,
              label: 'Completed Transactions',
              badge: undefined,
            };
          }
          if (item.id === 'agent-to-agent-liquidity') {
            return {
              ...item,
              label: 'Agent-to-Agent Liquidity',
              badge: undefined,
            };
          }
          if (item.id === 'charges-commissions') {
            return {
              ...item,
              label: 'Charges & Revenue (Unavailable)',
              badge: undefined,
            };
          }
          if (item.id === 'global-wallet') {
            return {
              ...item,
              label: 'Global Wallet',
              badge: undefined,
            };
          }
          if (item.id === 'wallet-ledger') {
            return {
              ...item,
              label: 'Wallet Ledger',
              badge: undefined,
            };
          }
          if (item.id === 'notifications') {
            return {
              ...item,
              label: 'Notifications',
              badge: undefined,
            };
          }
          return item;
        }),
      }));
    }
    return adminNav;
  }

  if (role === 'executive') {
    return EXECUTIVE_NAVIGATION_CONFIG;
  }

  if (role === 'super_admin') {
    if (authSource === 'firebase') {
      const live = applyLiveSuperAdminNavigation(SUPER_ADMIN_NAVIGATION_CONFIG);
      return isProd ? filterNavGroupsForProduction(live) : live;
    }
    const saNav = isProd
      ? filterNavGroupsForProduction(SUPER_ADMIN_NAVIGATION_CONFIG)
      : SUPER_ADMIN_NAVIGATION_CONFIG;
    return saNav;
  }

  // Missing, auditor, agent and any unsupported role fail closed.
  // Super Admin destinations, including dispute administration, are never a fallback.
  return [];
}

/**
 * Live Firebase Super Admin nav: label Customer Requests as Cash Pickup Requests
 * when that route hosts platform Cash Pickup monitoring. Never invent badge counts.
 * Deferred Version 1.2 wallet modules stay out of live navigation.
 */
export function applyLiveSuperAdminNavigation(config: NavGroup[]): NavGroup[] {
  return config.map((group) => ({
    ...group,
    items: group.items
      .filter(
        (item) =>
          item.id !== 'add-funds' && item.id !== 'customer-withdrawals'
      )
      .map((item) => {
      if (item.id === 'businesses') {
        return {
          ...item,
          badge: undefined,
          children: item.children?.map((child) =>
            child.id === 'business-onboarding'
              ? { ...child, badge: undefined }
              : child
          ),
        };
      }
      if (item.id === 'agents') {
        return {
          ...item,
          label: 'TellerBud Employees',
          badge: undefined,
        };
      }
      if (item.id === 'customer-requests') {
        return {
          ...item,
          label: 'Cash Pickup Requests',
          badge: undefined,
        };
      }
      if (item.id === 'mobile-money-transactions') {
        return {
          ...item,
          label: 'Agent-Reported Walk-In Activity',
          path: '/super-admin/walk-in-transactions',
          badge: undefined,
        };
      }
      if (item.id === 'all-transactions') {
        return {
          ...item,
          label: 'Completed Transactions',
          badge: undefined,
        };
      }
      if (item.id === 'agent-to-agent-liquidity') {
        return {
          ...item,
          label: 'Agent Liquidity Ops (Unavailable)',
          badge: undefined,
        };
      }
      if (item.id === 'charges-commissions') {
        return {
          ...item,
          label: 'Charges & Revenue',
          badge: undefined,
        };
      }
      if (item.id === 'customers') {
        return {
          ...item,
          label: 'Customers',
          badge: undefined,
        };
      }
      if (item.id === 'customer-wallets') {
        return {
          ...item,
          label: 'Customer Wallets',
          badge: undefined,
        };
      }
      if (item.id === 'business-agent-wallets') {
        return {
          ...item,
          label: 'Business Global Wallets',
          badge: undefined,
        };
      }
      if (item.id === 'wallet-ledger') {
        return {
          ...item,
          label: 'Wallet Ledger',
          badge: undefined,
        };
      }
      if (item.id === 'api-ledger-reconciliation') {
        return {
          ...item,
          label: 'API & Ledger Reconciliation (Unavailable)',
          badge: undefined,
        };
      }
      if (item.id === 'vendors') {
        return {
          ...item,
          label: 'Vendors',
          badge: undefined,
        };
      }
      if (item.id === 'vendor-eligibility') {
        return {
          ...item,
          label: 'Vendor Eligibility',
          badge: undefined,
        };
      }
      if (item.id === 'service-modes') {
        return {
          ...item,
          label: 'Service Modes',
          badge: undefined,
        };
      }
      if (item.id === 'revenue-split-settings') {
        return {
          ...item,
          label: 'Cash Pickup Fee Configuration',
          badge: undefined,
        };
      }
      if (item.id === 'notifications-config') {
        return {
          ...item,
          label: 'Notifications',
          badge: undefined,
        };
      }
      if (item.id === 'system-settings') {
        return {
          ...item,
          label: 'System Settings',
          badge: undefined,
        };
      }
      if (item.id === 'provinces-cities') {
        return {
          ...item,
          label: 'Provinces & Cities',
          badge: undefined,
        };
      }
      if (item.id === 'device-allocation') {
        return {
          ...item,
          label: 'Device Allocation',
          badge: undefined,
        };
      }
      return item;
    }),
  }));
}

/**
 * Executive portal navigation. Dispute administration is never included.
 */
export const EXECUTIVE_NAVIGATION_CONFIG: NavGroup[] = [
  {
    id: 'executive-operations',
    title: 'Executive',
    items: [
      {
        id: 'executive-assignments',
        label: 'Field Assignments',
        path: '/executive/assignments',
        icon: Compass,
      },
    ],
  },
];

// Backwards compatibility export
export const NAVIGATION_CONFIG = SUPER_ADMIN_NAVIGATION_CONFIG;
