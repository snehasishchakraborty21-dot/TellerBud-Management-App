import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { getNavigationConfigForRole, NavGroup, NavItem } from '../../config/navigation';
import { TellerBudLogo } from '../shared/TellerBudLogo';
import { adminService } from '../../services/mockAdminService';
import { businessOnboardingService } from '../../services/businessOnboardingService';
import { useAuth } from '../../context/AuthContext';
import { isLiveFirebaseOwnerPortalSession } from '../../auth/liveOwnerSession';
import { isLiveFirebaseSuperAdminSession } from '../../auth/liveSuperAdminSession';

interface AdminSidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isDesktopCollapsed?: boolean;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  isMobileOpen,
  onCloseMobile,
  isDesktopCollapsed = false,
}) => {
  const location = useLocation();
  const { currentUser } = useAuth();
  const liveOwnerPortal = isLiveFirebaseOwnerPortalSession(currentUser);
  const liveSuperAdmin = isLiveFirebaseSuperAdminSession(currentUser);
  const [pendingWithdrawalsBadge, setPendingWithdrawalsBadge] = useState<number>(
    () =>
      liveOwnerPortal || liveSuperAdmin || currentUser?.authSource === 'firebase'
        ? 0
        : 9
  );
  // Derive initial CF badge from live session so mock counts never flash before effects.
  const [pendingCashFloatBadge, setPendingCashFloatBadge] = useState<number>(() =>
    liveOwnerPortal || liveSuperAdmin ? 0 : 5
  );
  const [onboardingAttentionBadge, setOnboardingAttentionBadge] = useState<number>(
    () =>
      liveOwnerPortal || liveSuperAdmin
        ? 0
        : businessOnboardingService.getSummary().attentionCount
  );

  const navigationConfig = getNavigationConfigForRole(
    currentUser?.role,
    undefined,
    currentUser?.authSource
  );

  // State to track which navigation groups are expanded (all expanded by default)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navigationConfig.forEach((g) => {
      initial[g.id] = true;
    });
    return initial;
  });

  // State to track which submenus are expanded (Businesses expanded by default)
  const [expandedSubmenus, setExpandedSubmenus] = useState<Record<string, boolean>>({
    businesses: true,
  });

  // Keep businesses submenu expanded when viewing Businesses list, Details, or Business Onboarding
  const isBusinessesPath =
    (location.pathname.includes('/businesses') ||
      location.pathname.includes('/people/businesses') ||
      location.pathname.includes('/business-onboarding') ||
      location.pathname.includes('/people/business-onboarding')) &&
    !location.pathname.includes('business-global-wallets');

  const isChargesRevenuePath =
    location.pathname.includes('/commissions') ||
    location.pathname.includes('/charges') ||
    location.pathname.includes('charges-revenue') ||
    location.pathname.includes('charges-commissions');

  const isWalletsPath =
    location.pathname.includes('/wallets') ||
    isChargesRevenuePath;

  const isConfigurationPath =
    location.pathname.includes('/configuration') ||
    location.pathname.includes('/vendors') ||
    location.pathname.includes('/vendor-eligibility') ||
    location.pathname.includes('/service-modes') ||
    location.pathname.includes('/revenue-split') ||
    location.pathname.includes('/notifications') ||
    location.pathname.includes('/settings');

  const isTransactionOrOperationsPath =
    (!isChargesRevenuePath && location.pathname.includes('/transactions')) ||
    location.pathname.includes('/operations');

  useEffect(() => {
    if (isBusinessesPath) {
      setExpandedSubmenus((prev) => ({ ...prev, businesses: true }));
    }
  }, [isBusinessesPath]);

  useEffect(() => {
    if (isTransactionOrOperationsPath) {
      setExpandedGroups((prev) => ({ ...prev, operations: true }));
    }
  }, [isTransactionOrOperationsPath]);

  useEffect(() => {
    if (isWalletsPath) {
      setExpandedGroups((prev) => ({ ...prev, 'wallets-payments': true }));
    }
  }, [isWalletsPath]);

  useEffect(() => {
    if (isConfigurationPath) {
      setExpandedGroups((prev) => ({ ...prev, configuration: true }));
    }
  }, [isConfigurationPath]);

  // Re-initialize expanded groups if role changes
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    navigationConfig.forEach((g) => {
      initial[g.id] = true;
    });
    setExpandedGroups(initial);
  }, [currentUser?.role]);

  useEffect(() => {
    const updateBadges = async () => {
      // Live Firebase Owner / BA / SA: never seed badges from mock counts.
      if (
        ((currentUser?.role === 'business_owner' ||
          currentUser?.role === 'business_admin') &&
          currentUser.authSource === 'firebase') ||
        isLiveFirebaseSuperAdminSession(currentUser)
      ) {
        setPendingCashFloatBadge(0);
        setPendingWithdrawalsBadge(0);
        setOnboardingAttentionBadge(0);
        return;
      }
      if (currentUser?.role === 'business_owner') {
        const cfSummary = await adminService.getCashFloatStatusSummary(
          currentUser.businessName,
          {
            role: currentUser.role,
            authSource: currentUser.authSource,
          }
        );
        setPendingCashFloatBadge(cfSummary.pendingReview);
      } else {
        // Live Firebase sessions: never seed Customer Withdrawals badge from mock.
        if (currentUser?.authSource === 'firebase') {
          setPendingWithdrawalsBadge(0);
        } else {
          const wSummary = await adminService.getWithdrawalStatusSummary(
            currentUser
          );
          setPendingWithdrawalsBadge(wSummary.pendingReview);
        }

        const cfSummary = await adminService.getCashFloatStatusSummary(
          undefined,
          currentUser
            ? { role: currentUser.role, authSource: currentUser.authSource }
            : null
        );
        setPendingCashFloatBadge(cfSummary.pendingReview);

        setOnboardingAttentionBadge(
          businessOnboardingService.getSummary().attentionCount
        );
      }
    };

    void updateBadges();
    if (isLiveFirebaseSuperAdminSession(currentUser) || liveOwnerPortal) {
      return;
    }
    const unsubscribeAdmin = adminService.subscribe(updateBadges);
    const unsubscribeOnboarding = businessOnboardingService.subscribe(() => {
      setOnboardingAttentionBadge(
        businessOnboardingService.getSummary().attentionCount
      );
    });
    return () => {
      unsubscribeAdmin();
      unsubscribeOnboarding();
    };
  }, [currentUser, liveOwnerPortal]);

  // Handle closing drawer on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileOpen) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const renderNavGroup = (group: NavGroup, index: number) => {
    if (!group.items || group.items.length === 0) return null;
    const isExpanded = !!expandedGroups[group.id];

    return (
      <div key={group.id} className={index === 0 ? 'mt-1' : 'mt-4'}>
        {/* Group Header Button */}
        {!isDesktopCollapsed && (
          <button
            type="button"
            onClick={() => toggleGroup(group.id)}
            className="w-full flex items-center justify-between px-3 py-1 text-[13px] font-bold text-[#111827] leading-[18px] tracking-normal mb-2 hover:text-[#0D93AA] transition-colors cursor-pointer rounded-md"
            aria-expanded={isExpanded}
          >
            <span className="truncate">{group.title}</span>
            {isExpanded ? (
              <ChevronDown size={15} className="text-[#111827] flex-shrink-0 ml-2" />
            ) : (
              <ChevronRight size={15} className="text-[#111827] flex-shrink-0 ml-2" />
            )}
          </button>
        )}

        {/* Group Items */}
        {(isExpanded || isDesktopCollapsed) && (
          <nav className="space-y-[3px]">
            {group.items.map((item: NavItem) => {
              const Icon = item.icon;
              const isDashboard = item.id === 'dashboard-home';

              // If item has children (e.g. Businesses -> All Businesses, Add Business)
              if (item.children && item.children.length > 0) {
                const isSubmenuOpen = !isDesktopCollapsed && (expandedSubmenus[item.id] ?? false);
                const isParentActive =
                  (location.pathname.includes('/businesses') ||
                    location.pathname.includes('/people/businesses')) &&
                  !location.pathname.includes('business-global-wallets');

                return (
                  <div key={item.id} className="space-y-[2px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (isDesktopCollapsed) return;
                        setExpandedSubmenus((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }));
                      }}
                      className={`w-full group flex items-center justify-between px-3 min-h-[35px] py-1 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        isParentActive
                          ? 'bg-[#0D93AA]/10 text-[#0D93AA] font-semibold'
                          : 'text-[#334155] hover:bg-gray-50/80 hover:text-[#111827] font-medium'
                      } ${isDesktopCollapsed ? 'justify-center px-2 h-9' : ''}`}
                      title={item.label}
                      aria-expanded={isSubmenuOpen}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={16}
                          className={`flex-shrink-0 transition-colors ${
                            isParentActive ? 'text-[#0D93AA]' : 'text-slate-500 group-hover:text-slate-700'
                          }`}
                        />
                        {!isDesktopCollapsed && (
                          <span className="leading-tight text-left whitespace-normal break-words">{item.label}</span>
                        )}
                      </div>

                      {!isDesktopCollapsed && (
                        <div className="flex items-center ml-auto pl-1">
                          {isSubmenuOpen ? (
                            <ChevronDown size={14} className={isParentActive ? 'text-[#0D93AA]' : 'text-slate-400'} />
                          ) : (
                            <ChevronRight size={14} className={isParentActive ? 'text-[#0D93AA]' : 'text-slate-400'} />
                          )}
                        </div>
                      )}
                    </button>

                    {/* Submenu Dropdown Items */}
                    {isSubmenuOpen && !isDesktopCollapsed && (
                      <div className="pl-6 pr-1 space-y-[2px] pt-0.5 pb-1">
                        {item.children.map((sub) => {
                          const isOnboarding = sub.id === 'business-onboarding';
                          const isSubActive = isOnboarding
                            ? location.pathname.includes('/business-onboarding')
                            : !location.pathname.includes('/business-onboarding') &&
                              (location.pathname.includes('/businesses') ||
                                location.pathname.includes('/people/businesses')) &&
                              !location.pathname.includes('business-global-wallets');

                          const subBadge = isOnboarding ? onboardingAttentionBadge : sub.badge;

                          return (
                            <NavLink
                              key={sub.id}
                              to={sub.path}
                              onClick={() => {
                                if (isMobileOpen) {
                                  onCloseMobile();
                                }
                              }}
                              className={`flex items-center justify-between px-3 h-[32px] rounded-md text-[12.5px] transition-colors ${
                                isSubActive
                                  ? 'bg-[#0D93AA]/10 text-[#0D93AA] font-semibold'
                                  : 'text-slate-600 hover:bg-gray-50 hover:text-slate-900 font-medium'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="truncate">{sub.label}</span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                {subBadge !== undefined && Number(subBadge) > 0 && (
                                  <span className="px-1.5 py-0.2 rounded-full text-[10.5px] font-bold bg-amber-500 text-white min-w-[18px] text-center leading-tight">
                                    {subBadge}
                                  </span>
                                )}
                                {isSubActive && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D93AA] shrink-0" />
                                )}
                              </div>
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const isActive =
                location.pathname === item.path ||
                (!isDashboard && location.pathname.startsWith(item.path + '/')) ||
                (item.id === 'business-agent-wallets' &&
                  (location.pathname.includes('/business-global-wallets') ||
                   location.pathname.includes('/wallets/business-agent'))) ||
                (item.id === 'add-funds' &&
                  (location.pathname.includes('/wallets/add-funds') ||
                   location.pathname.includes('/wallets/funding'))) ||
                (item.id === 'business-profile' &&
                  location.pathname.includes('/business-profile')) ||
                ((item.id === 'agent-cash-float-requests' || item.id === 'cash-float-requests') &&
                  location.pathname.includes('/cash-float-requests')) ||
                (item.id === 'wallet-ledger' &&
                  (location.pathname.includes('/wallet-ledger') ||
                   location.pathname.includes('/wallets/ledger'))) ||
                ((item.id === 'agent-to-agent-liquidity' || item.id === 'agent-liquidity') &&
                  location.pathname.includes('/agent-to-agent-liquidity')) ||
                (item.id === 'all-transactions' &&
                  !location.pathname.includes('commissions') &&
                  !location.pathname.includes('charges') &&
                  (location.pathname.includes('/transactions/all') ||
                   location.pathname.startsWith('/transactions/') ||
                   location.pathname.startsWith('/super-admin/transactions/') ||
                   location.pathname.startsWith('/business-owner/transactions/all') ||
                   location.pathname === '/transactions')) ||
                (item.id === 'charges-commissions' &&
                  (location.pathname.includes('/commissions') ||
                   location.pathname.includes('charges-commissions') ||
                   location.pathname.startsWith('/charges-commissions'))) ||
                (item.id === 'vendor-eligibility' &&
                  (location.pathname.includes('/configuration/vendor-eligibility') ||
                   location.pathname.includes('/vendor-eligibility'))) ||
                (item.id === 'service-modes' &&
                  (location.pathname.includes('/configuration/service-modes') ||
                   location.pathname.includes('/service-modes'))) ||
                (item.id === 'revenue-split-settings' &&
                  (location.pathname.includes('/configuration/revenue-split') ||
                   location.pathname.includes('/revenue-split'))) ||
                (item.id === 'vendors' &&
                  !location.pathname.includes('vendor-eligibility') &&
                  !location.pathname.includes('service-modes') &&
                  (location.pathname.includes('/configuration/vendors') ||
                   location.pathname.includes('/vendors'))) ||
                (item.id === 'system-settings' &&
                  (location.pathname.includes('/configuration/settings') ||
                   location.pathname.includes('/settings'))) ||
                (item.id === 'provinces-cities' &&
                  location.pathname.includes('/provinces-cities')) ||
                (item.id === 'notifications-config' &&
                  (location.pathname.includes('/configuration/notifications') ||
                   location.pathname.includes('/notifications')));

              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={isDashboard}
                  onClick={() => {
                    if (isMobileOpen) {
                      onCloseMobile();
                    }
                  }}
                  className={`group flex items-center justify-between px-3 min-h-[35px] py-1 rounded-lg text-[13px] transition-colors ${
                    isActive
                      ? 'bg-[#0D93AA]/10 text-[#0D93AA] font-semibold'
                      : 'text-[#334155] hover:bg-gray-50/80 hover:text-[#111827] font-medium'
                  } ${isDesktopCollapsed ? 'justify-center px-2 h-9' : ''}`}
                  title={item.label}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={16}
                      className={`flex-shrink-0 transition-colors ${
                        isActive ? 'text-[#0D93AA]' : 'text-slate-500 group-hover:text-slate-700'
                      }`}
                    />
                    {!isDesktopCollapsed && (
                      <span className="leading-tight text-left whitespace-normal break-words">{item.label}</span>
                    )}
                  </div>

                  {!isDesktopCollapsed && (() => {
                    const cashFloatBadgeIds =
                      item.id === 'agent-cash-float-requests' ||
                      item.id === 'cash-float-requests';
                    const showCashFloatBadge =
                      cashFloatBadgeIds && pendingCashFloatBadge > 0;
                    const showWithdrawalBadge =
                      item.id === 'customer-withdrawals' &&
                      pendingWithdrawalsBadge > 0;
                    const showStaticBadge = item.badge !== undefined;
                    if (
                      !showStaticBadge &&
                      !showCashFloatBadge &&
                      !showWithdrawalBadge
                    ) {
                      return null;
                    }
                    return (
                      <span
                        className={`ml-auto pl-2.5 min-w-[20px] h-[18px] px-1.5 inline-flex items-center justify-center text-[10px] font-bold rounded-full flex-shrink-0 leading-none ${
                          isActive
                            ? 'bg-[#0D93AA] text-white'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {item.id === 'customer-withdrawals'
                          ? pendingWithdrawalsBadge
                          : cashFloatBadgeIds
                            ? pendingCashFloatBadge
                            : item.badge}
                      </span>
                    );
                  })()}
                </NavLink>
              );
            })}
          </nav>
        )}
      </div>
    );
  };

  const sidebarContent = (
    <div className="h-full flex flex-col min-h-0 bg-white border-r border-gray-100 select-none overflow-hidden">
      {/* Top Brand Area */}
      <div
        className={`h-14 border-b border-gray-100 flex items-center justify-between flex-shrink-0 bg-white ${
          isDesktopCollapsed ? 'px-2 justify-center' : 'px-4'
        }`}
      >
        <TellerBudLogo
          size="md"
          showAdminBadge={!isDesktopCollapsed}
          collapsed={isDesktopCollapsed}
          subtitle={currentUser?.role === 'business_owner' ? 'BUSINESS OWNER' : 'TELLERBUD ADMIN'}
        />
        {/* Mobile Close Button */}
        {isMobileOpen && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-gray-500 hover:text-[#102025] hover:bg-gray-100 rounded-md cursor-pointer"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Navigation Scroll Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 pt-3.5 pb-4 custom-sidebar-scroll">
        {navigationConfig.map((group, index) => renderNavGroup(group, index))}
      </div>

      {/* Footer info: Country & Environment mode indicator */}
      {!isDesktopCollapsed && (
        <div className="py-2.5 px-3.5 border-t border-gray-100 bg-[#F8FAFB] flex-shrink-0">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-gray-600 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D93AA] flex-shrink-0" />
            <span>Zambia (ZM) · ZMW Mode</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col h-screen h-[100dvh] sticky top-0 flex-shrink-0 z-40 transition-all duration-200 ${
          isDesktopCollapsed ? 'w-20' : 'w-[272px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px] transition-opacity"
            aria-hidden="true"
          />

          {/* Drawer container */}
          <div
            className="relative flex-1 flex flex-col max-w-[275px] w-full bg-white h-full h-[100dvh] shadow-xl z-10 animate-in slide-in-from-left duration-200 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
