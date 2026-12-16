import { AuthenticatedUser } from '../types/auth';
import {
  LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
  refuseLiveBaMockOrganizationDirectoryRead,
  refuseLiveOwnerMockBalanceAdjustmentRead,
  refuseLiveOwnerMockMutation,
} from '../auth/liveOwnerSession';
import {
  refuseLiveSuperAdminMockOrgDevicesRead,
  refuseLiveSuperAdminMockOrgDevicesWrite,
} from '../auth/liveSuperAdminSession';
import {
  assertConfigurationReadable,
  type ConfigurationSession,
} from './configurationUnavailable';
import {
  Store,
  Booth,
  OrgUser,
  StaffBoothAssignment,
  Device,
  DeviceAssignment,
  BalanceAdjustment,
  OrganizationAuditLog,
  StoreWithStats,
  BoothWithDetails,
  DeviceWithDetails,
  BalanceType,
  AdjustmentDirection,
  OrgUserStatus,
  DeviceStatus,
  StoreStatus,
  BoothStatus,
  MaintenanceReason,
  DeviceMaintenanceRecord,
  DevicePreviousAllocation,
} from '../types/organization';
import {
  INITIAL_STORES,
  INITIAL_BOOTHS,
  INITIAL_USERS,
  INITIAL_STAFF_ASSIGNMENTS,
  INITIAL_DEVICES,
  INITIAL_DEVICE_ASSIGNMENTS,
  INITIAL_BALANCE_ADJUSTMENTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_DEVICE_MAINTENANCE_RECORDS,
  hashPasscode,
} from '../data/mockOrganizationData';
import { City, CENTRAL_CITY_MASTER_LIST, formatStoreLocation } from '../data/mockCityData';
import { MOCK_AGENTS } from '../data/mockAgentData';
import { sequenceService } from './sequenceService';
import { boNotificationService } from './notificationService';

const STORAGE_KEYS = {
  STORES: 'tellerbud_org_stores_v1',
  BOOTHS: 'tellerbud_org_booths_v1',
  USERS: 'tellerbud_org_users_v1',
  STAFF_ASSIGNMENTS: 'tellerbud_org_staff_assignments_v1',
  DEVICES: 'tellerbud_org_devices_v1',
  DEVICE_ASSIGNMENTS: 'tellerbud_org_device_assignments_v1',
  DEVICE_MAINTENANCE: 'tellerbud_org_device_maintenance_v1',
  ADJUSTMENTS: 'tellerbud_org_adjustments_v1',
  AUDIT_LOGS: 'tellerbud_org_audit_logs_v1',
};

function migrateStoreCode(code: string | undefined, fallbackIndex: number): string {
  if (code && /^TB-STR-\d{6}$/.test(code)) return code;
  if (code && /^STR-\d+$/.test(code)) {
    const num = parseInt(code.replace(/\D/g, ''), 10) || (fallbackIndex + 1);
    return `TB-STR-${String(num).padStart(6, '0')}`;
  }
  return `TB-STR-${String(fallbackIndex + 1).padStart(6, '0')}`;
}

function migrateBoothCode(code: string | undefined, fallbackIndex: number): string {
  if (code && /^TB-BTH-\d{6}$/.test(code)) return code;
  if (code && /^BTH-\d+$/.test(code)) {
    const num = parseInt(code.replace(/\D/g, ''), 10) || (fallbackIndex + 1);
    return `TB-BTH-${String(num).padStart(6, '0')}`;
  }
  return `TB-BTH-${String(fallbackIndex + 1).padStart(6, '0')}`;
}

function migrateDeviceCode(code: string | undefined, id: string | undefined, fallbackIndex: number): string {
  if (code && /^TB-DEV-\d{6}$/.test(code)) return code;
  if (id && /^TB-DEV-\d{6}$/.test(id)) return id;
  return `TB-DEV-${String(fallbackIndex + 1).padStart(6, '0')}`;
}

function migrateBusinessCode(code: string | null | undefined): string | null {
  if (!code || code === 'UNALLOCATED') return null;
  if (/^TB-BIZ-\d{6}$/.test(code)) return code;
  if (code === 'BIZ-LUS-001') return 'TB-BIZ-000001';
  if (code === 'BIZ-COP-002' || code === 'BIZ-NDO-002') return 'TB-BIZ-000007';
  if (code === 'BIZ-LIV-003') return 'TB-BIZ-000005';
  return code;
}

class OrganizationService {
  private stores: Store[] = [];
  private booths: Booth[] = [];
  private users: OrgUser[] = [];
  private staffAssignments: StaffBoothAssignment[] = [];
  private devices: Device[] = [];
  private deviceAssignments: DeviceAssignment[] = [];
  private deviceMaintenanceRecords: DeviceMaintenanceRecord[] = [];
  private balanceAdjustments: BalanceAdjustment[] = [];
  private auditLogs: OrganizationAuditLog[] = [];
  private listeners: Array<() => void> = [];
  private idempotencyKeys: Set<string> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const sStores = localStorage.getItem(STORAGE_KEYS.STORES);
      const rawStores: Store[] = sStores ? JSON.parse(sStores) : [...INITIAL_STORES];
      this.stores = rawStores.map((s, idx) => {
        const cityId = s.cityId || 'CITY-LUS';
        const cityName = s.cityName || 'Lusaka';
        const physicalAddress = s.physicalAddress || s.location || 'Plot 4821, Cairo Road';
        const storeCode = migrateStoreCode(s.storeCode || s.storeNumber, idx);
        return {
          ...s,
          storeNumber: storeCode,
          storeCode: storeCode,
          cityId,
          cityName,
          physicalAddress,
          location: formatStoreLocation(physicalAddress, cityName),
        };
      });

      const sBooths = localStorage.getItem(STORAGE_KEYS.BOOTHS);
      const rawBooths: Booth[] = sBooths ? JSON.parse(sBooths) : [...INITIAL_BOOTHS];
      this.booths = rawBooths.map((b, idx) => ({
        ...b,
        boothNumber: migrateBoothCode(b.boothNumber, idx),
      }));

      const sUsers = localStorage.getItem(STORAGE_KEYS.USERS);
      const rawUsers: OrgUser[] = sUsers ? JSON.parse(sUsers) : [...INITIAL_USERS];
      this.users = rawUsers.map((u) => {
        if (u.role === 'business_admin' || u.role === 'business_owner') {
          return { ...u, storeId: undefined, boothId: undefined };
        }
        return u;
      });

      const sStaff = localStorage.getItem(STORAGE_KEYS.STAFF_ASSIGNMENTS);
      this.staffAssignments = sStaff ? JSON.parse(sStaff) : [...INITIAL_STAFF_ASSIGNMENTS];

      const sDevices = localStorage.getItem(STORAGE_KEYS.DEVICES);
      const rawDevices: Device[] = sDevices ? JSON.parse(sDevices) : [...INITIAL_DEVICES];
      this.devices = rawDevices.map((d, idx) => {
        const stdId = migrateDeviceCode(d.deviceId, d.id, idx);
        const stdBizId = migrateBusinessCode(d.allocatedBusinessId);
        return {
          ...d,
          id: stdId,
          deviceId: stdId,
          allocatedBusinessId: stdBizId,
        };
      });

      const sDevAss = localStorage.getItem(STORAGE_KEYS.DEVICE_ASSIGNMENTS);
      this.deviceAssignments = sDevAss ? JSON.parse(sDevAss) : [...INITIAL_DEVICE_ASSIGNMENTS];

      const sMnt = localStorage.getItem(STORAGE_KEYS.DEVICE_MAINTENANCE);
      const rawMnt: DeviceMaintenanceRecord[] = sMnt ? JSON.parse(sMnt) : [...INITIAL_DEVICE_MAINTENANCE_RECORDS];
      this.deviceMaintenanceRecords = rawMnt;

      const sAdj = localStorage.getItem(STORAGE_KEYS.ADJUSTMENTS);
      const rawAdj: BalanceAdjustment[] = sAdj ? JSON.parse(sAdj) : [];
      if (!sAdj || rawAdj.length < INITIAL_BALANCE_ADJUSTMENTS.length) {
        this.balanceAdjustments = [...INITIAL_BALANCE_ADJUSTMENTS];
      } else {
        this.balanceAdjustments = rawAdj;
      }

      const sAudit = localStorage.getItem(STORAGE_KEYS.AUDIT_LOGS);
      this.auditLogs = sAudit ? JSON.parse(sAudit) : [...INITIAL_AUDIT_LOGS];
    } catch (e) {
      console.error('Failed to load organization data from storage:', e);
      this.resetToDefaults();
    }
  }

  private saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(this.stores));
      localStorage.setItem(STORAGE_KEYS.BOOTHS, JSON.stringify(this.booths));
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(this.users));
      localStorage.setItem(STORAGE_KEYS.STAFF_ASSIGNMENTS, JSON.stringify(this.staffAssignments));
      localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(this.devices));
      localStorage.setItem(STORAGE_KEYS.DEVICE_ASSIGNMENTS, JSON.stringify(this.deviceAssignments));
      localStorage.setItem(STORAGE_KEYS.DEVICE_MAINTENANCE, JSON.stringify(this.deviceMaintenanceRecords));
      localStorage.setItem(STORAGE_KEYS.ADJUSTMENTS, JSON.stringify(this.balanceAdjustments));
      localStorage.setItem(STORAGE_KEYS.AUDIT_LOGS, JSON.stringify(this.auditLogs));
    } catch (e) {
      console.error('Failed to save organization data to storage:', e);
    }
    this.notify();
  }

  private resetToDefaults() {
    this.stores = [...INITIAL_STORES];
    this.booths = [...INITIAL_BOOTHS];
    this.users = [...INITIAL_USERS];
    this.staffAssignments = [...INITIAL_STAFF_ASSIGNMENTS];
    this.devices = [...INITIAL_DEVICES];
    this.deviceAssignments = [...INITIAL_DEVICE_ASSIGNMENTS];
    this.deviceMaintenanceRecords = [...INITIAL_DEVICE_MAINTENANCE_RECORDS];
    this.balanceAdjustments = [...INITIAL_BALANCE_ADJUSTMENTS];
    this.auditLogs = [...INITIAL_AUDIT_LOGS];
    this.saveToStorage();
  }

  public subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  // Multi-tenant resolver
  private getTenantBusinessId(actor: AuthenticatedUser | null): string {
    if (!actor) throw new Error('Unauthorized: Authentication required.');
    if (actor.role === 'super_admin') {
      return actor.businessId || 'BIZ-LUS-001';
    }
    if (!actor.businessId) throw new Error('Unauthorized: No business affiliation found for user.');
    return actor.businessId;
  }

  // Audit logger
  private logAuditEvent(params: {
    businessId: string;
    eventType: string;
    entityType: OrganizationAuditLog['entityType'];
    entityId: string;
    affectedName?: string;
    previousValue?: string;
    newValue?: string;
    reason?: string;
    actor: AuthenticatedUser;
    storeId?: string;
    storeName?: string;
    boothId?: string;
    boothName?: string;
  }) {
    const auditRef = `AUD-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newEntry: OrganizationAuditLog = {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      auditReference: auditRef,
      businessId: params.businessId,
      eventType: params.eventType,
      entityType: params.entityType,
      entityId: params.entityId,
      affectedName: params.affectedName,
      previousValue: params.previousValue,
      newValue: params.newValue,
      reason: params.reason,
      actorUserId: params.actor.uid,
      actorName: params.actor.fullName,
      actorRole: params.actor.roleLabel || params.actor.role,
      createdAt: new Date().toISOString(),
      storeId: params.storeId,
      storeName: params.storeName,
      boothId: params.boothId,
      boothName: params.boothName,
    };
    this.auditLogs.unshift(newEntry);
  }

  // ==========================================
  // STORES MANAGEMENT
  // ==========================================

  public getStores(actor: AuthenticatedUser | null): StoreWithStats[] {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const businessId = this.getTenantBusinessId(actor);
    const tenantStores = this.stores.filter((s) => s.businessId === businessId);

    return tenantStores.map((store) => {
      const boothsInStore = this.booths.filter(
        (b) => b.storeId === store.id && b.status !== 'Archived'
      );
      const activeStaff = this.staffAssignments.filter(
        (sa) => sa.storeId === store.id && sa.isActive
      );
      const activeDevices = this.deviceAssignments.filter(
        (da) => da.storeId === store.id && da.isActive
      );

      return {
        ...store,
        boothCount: boothsInStore.length,
        assignedStaffCount: activeStaff.length,
        assignedDeviceCount: activeDevices.length,
      };
    });
  }

  public getSupportedCities(
    actor: AuthenticatedUser | null,
    businessId?: string
  ): { success: boolean; cities: City[]; error?: string } {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return {
        success: false,
        cities: [],
        error: LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
      };
    }
    try {
      const targetBusinessId = businessId || (actor ? this.getTenantBusinessId(actor) : undefined);
      const activeCities = CENTRAL_CITY_MASTER_LIST.filter((city) => {
        if (!city.isActive) return false;
        if (
          targetBusinessId &&
          city.permittedBusinessIds &&
          city.permittedBusinessIds.length > 0 &&
          !city.permittedBusinessIds.includes(targetBusinessId)
        ) {
          return false;
        }
        return true;
      }).sort((a, b) => a.cityName.localeCompare(b.cityName));

      return { success: true, cities: activeCities };
    } catch (error: any) {
      return {
        success: false,
        cities: [],
        error: error.message || 'Cities could not be loaded. Please refresh and try again.',
      };
    }
  }

  public getStoreById(actor: AuthenticatedUser | null, storeId: string): Store | null {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return null;
    }
    const businessId = this.getTenantBusinessId(actor);
    const store = this.stores.find((s) => s.id === storeId && s.businessId === businessId);
    return store || null;
  }

  public createStore(
    actor: AuthenticatedUser,
    data: {
      storeName: string;
      storeNumber?: string;
      storeCode?: string;
      cityId: string;
      cityName?: string;
      province?: string;
      physicalAddress: string;
    }
  ): { success: boolean; error?: string; store?: Store } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only Business Owner can create stores.' };
    }
    const businessId = this.getTenantBusinessId(actor);

    if (!data.cityId?.trim()) {
      return { success: false, error: 'Please select a city.' };
    }
    if (!data.storeName?.trim()) {
      return { success: false, error: 'Store name is required.' };
    }
    if (!data.physicalAddress?.trim()) {
      return { success: false, error: 'Physical address is required.' };
    }

    // Validate city from centralized master list
    const cityMatch = CENTRAL_CITY_MASTER_LIST.find((c) => c.cityId === data.cityId && c.isActive);
    if (!cityMatch) {
      return { success: false, error: 'Selected city is invalid or unsupported.' };
    }
    if (
      cityMatch.permittedBusinessIds &&
      cityMatch.permittedBusinessIds.length > 0 &&
      !cityMatch.permittedBusinessIds.includes(businessId)
    ) {
      return { success: false, error: `Operating in ${cityMatch.cityName} is not permitted for your business.` };
    }

    const resolvedCityName = data.cityName?.trim() || cityMatch.cityName;
    const resolvedProvince = data.province?.trim() || cityMatch.province;
    const combinedLocation = formatStoreLocation(data.physicalAddress, resolvedCityName);

    // Atomically generate unique 6-digit TellerBud Store Code: TB-STR-000001
    let storeNum = sequenceService.nextStoreCode();
    while (this.stores.some((s) => s.storeNumber === storeNum || s.storeCode === storeNum)) {
      storeNum = sequenceService.nextStoreCode();
    }

    const newStore: Store = {
      id: `STR-LUS-${Date.now().toString().slice(-4)}`,
      businessId,
      storeName: data.storeName.trim(),
      storeNumber: storeNum,
      storeCode: storeNum,
      cityId: data.cityId,
      cityName: resolvedCityName,
      province: resolvedProvince,
      physicalAddress: data.physicalAddress.trim(),
      location: combinedLocation,
      status: 'Active',
      createdAt: new Date().toISOString(),
      createdBy: actor.uid,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    this.stores.push(newStore);
    this.logAuditEvent({
      businessId,
      eventType: 'Store Created',
      entityType: 'Store',
      entityId: newStore.id,
      affectedName: `${newStore.storeName} (${newStore.storeNumber})`,
      previousValue: 'None',
      newValue: `Store Name: ${newStore.storeName}, Store Code: ${newStore.storeNumber}, City: ${newStore.cityName}${newStore.province ? ` (${newStore.province})` : ''}, Physical Location: ${newStore.physicalAddress}`,
      reason: 'New store branch registered in organization',
      actor,
      storeId: newStore.id,
      storeName: newStore.storeName,
    });

    this.saveToStorage();
    return { success: true, store: newStore };
  }

  public updateStore(
    actor: AuthenticatedUser,
    storeId: string,
    data: {
      storeName: string;
      storeNumber?: string;
      storeCode?: string;
      cityId: string;
      cityName?: string;
      province?: string;
      physicalAddress: string;
      status?: StoreStatus;
    }
  ): { success: boolean; error?: string; store?: Store } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only Business Owner can update stores.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const index = this.stores.findIndex((s) => s.id === storeId && s.businessId === businessId);
    if (index === -1) {
      return { success: false, error: 'Store not found in your business.' };
    }

    const current = this.stores[index];

    if (!data.cityId?.trim()) {
      return { success: false, error: 'Please select a city.' };
    }
    if (!data.storeName?.trim()) {
      return { success: false, error: 'Store name is required.' };
    }
    if (!data.physicalAddress?.trim()) {
      return { success: false, error: 'Physical address is required.' };
    }

    // Validate city
    const cityMatch = CENTRAL_CITY_MASTER_LIST.find((c) => c.cityId === data.cityId && c.isActive);
    if (!cityMatch) {
      return { success: false, error: 'Selected city is invalid or unsupported.' };
    }
    if (
      cityMatch.permittedBusinessIds &&
      cityMatch.permittedBusinessIds.length > 0 &&
      !cityMatch.permittedBusinessIds.includes(businessId)
    ) {
      return { success: false, error: `Operating in ${cityMatch.cityName} is not permitted for your business.` };
    }

    const resolvedCityName = data.cityName?.trim() || cityMatch.cityName;
    const resolvedProvince = data.province?.trim() || cityMatch.province;
    const combinedLocation = formatStoreLocation(data.physicalAddress, resolvedCityName);

    const cityChanged = current.cityId !== data.cityId || current.cityName !== resolvedCityName;
    const addressChanged = current.physicalAddress?.trim() !== data.physicalAddress.trim();

    // Store Code is system-generated and strictly read-only after creation
    const storeNum = current.storeNumber || current.storeCode || 'TB-STR-000001';

    let previousValue = `Name: ${current.storeName}, Code: ${current.storeNumber}, Status: ${current.status}`;
    let newValue = `Name: ${data.storeName.trim()}, Code: ${storeNum}, Status: ${data.status || current.status}`;

    if (cityChanged) {
      previousValue += `, City: ${current.cityName || 'None'}`;
      newValue += `, City: ${resolvedCityName}${resolvedProvince ? ` (${resolvedProvince})` : ''}`;
    }
    if (addressChanged) {
      previousValue += `, Address: ${current.physicalAddress || current.location || 'None'}`;
      newValue += `, Address: ${data.physicalAddress.trim()}`;
    }

    const updatedStore: Store = {
      ...current,
      storeName: data.storeName.trim(),
      storeNumber: storeNum,
      storeCode: storeNum,
      cityId: data.cityId,
      cityName: resolvedCityName,
      province: resolvedProvince,
      physicalAddress: data.physicalAddress.trim(),
      location: combinedLocation,
      status: data.status || current.status,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    this.stores[index] = updatedStore;

    const eventType = cityChanged ? 'Store City & Location Updated' : 'Store Updated';
    const reason = cityChanged
      ? `Store city changed from ${current.cityName || 'None'} to ${resolvedCityName}`
      : 'Store details updated by Business Owner';

    this.logAuditEvent({
      businessId,
      eventType,
      entityType: 'Store',
      entityId: updatedStore.id,
      affectedName: `${updatedStore.storeName} (${updatedStore.storeNumber})`,
      previousValue,
      newValue,
      reason,
      actor,
      storeId: updatedStore.id,
      storeName: updatedStore.storeName,
    });

    this.saveToStorage();
    return { success: true, store: updatedStore };
  }

  public deleteStore(
    actor: AuthenticatedUser,
    storeId: string,
    reason?: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    // 1. Check authorization: Must be Business Owner
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only an authorized Business Owner can delete stores.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const store = this.stores.find((s) => s.id === storeId && s.businessId === businessId);
    if (!store) {
      return { success: false, error: 'Store not found or does not belong to your authorized business.' };
    }

    // 2. Collect store booths
    const storeBooths = this.booths.filter((b) => b.storeId === storeId);
    const storeBoothIds = storeBooths.map((b) => b.id);

    // 3. Operational dependency checks: pending adjustments
    const pendingAdjustments = this.balanceAdjustments.filter(
      (a) =>
        a.businessId === businessId &&
        (a.storeId === storeId || storeBoothIds.includes(a.boothId)) &&
        (a.status as string) === 'Pending'
    );
    if (pendingAdjustments.length > 0) {
      return {
        success: false,
        error: `Cannot delete store: There are ${pendingAdjustments.length} pending balance adjustment(s) in this store. Please complete or reverse them before deletion.`,
      };
    }

    // Check active assigned staff
    const assignedStaffAssignments = this.staffAssignments.filter(
      (sa) => (sa.storeId === storeId || storeBoothIds.includes(sa.boothId)) && sa.isActive
    );
    const assignedStaffIds = Array.from(new Set(assignedStaffAssignments.map((sa) => sa.userId)));
    const unassignedStaff = this.users.filter((u) => assignedStaffIds.includes(u.id));
    const unassignedStaffNames = unassignedStaff.map((u) => `${u.firstName} ${u.lastName}`);

    // Check active devices mapped
    const activeDeviceAssignments = this.deviceAssignments.filter(
      (da) => (da.storeId === storeId || storeBoothIds.includes(da.boothId)) && da.isActive
    );
    const assignedDeviceIds = Array.from(new Set(activeDeviceAssignments.map((da) => da.deviceId)));
    const unmappedDevices = this.devices.filter((d) => assignedDeviceIds.includes(d.id));
    const unmappedDeviceNames = unmappedDevices.map((d) => `${d.deviceName} (${d.serialNumber})`);

    const now = new Date().toISOString();

    // 4. Create immutable audit entry BEFORE removing the operational record
    this.logAuditEvent({
      businessId,
      eventType: 'Store Deleted',
      entityType: 'Store',
      entityId: store.id,
      affectedName: `${store.storeName} (${store.storeNumber})`,
      previousValue: `City: ${store.cityName || 'N/A'}${store.province ? ` (${store.province})` : ''}, Booths: ${storeBooths.length}, Staff: ${unassignedStaffNames.join(', ') || 'None'}, Devices: ${unmappedDeviceNames.join(', ') || 'None'}`,
      newValue: 'Permanently Deleted (Booths removed, staff unassigned, devices unmapped)',
      reason: reason || 'Store permanently deleted by Business Owner',
      actor,
      storeId: store.id,
      storeName: store.storeName,
    });

    // 5. Unassign staff without deleting user accounts
    this.staffAssignments.forEach((sa) => {
      if ((sa.storeId === storeId || storeBoothIds.includes(sa.boothId)) && sa.isActive) {
        sa.isActive = false;
        sa.effectiveTo = now;
        sa.updatedAt = now;
        sa.updatedBy = actor.uid;
      }
    });

    this.users.forEach((u) => {
      if (u.storeId === storeId || storeBoothIds.includes(u.boothId || '')) {
        u.storeId = undefined;
        u.boothId = undefined;
        u.updatedAt = now;
        u.updatedBy = actor.uid;
      }
    });

    // 6. Unmap devices without decommissioning or deleting
    this.deviceAssignments.forEach((da) => {
      if ((da.storeId === storeId || storeBoothIds.includes(da.boothId)) && da.isActive) {
        da.isActive = false;
        da.effectiveTo = now;
        da.updatedAt = now;
        da.updatedBy = actor.uid;
      }
    });

    this.devices.forEach((d) => {
      if (assignedDeviceIds.includes(d.id)) {
        d.status = 'Available';
        d.updatedAt = now;
        d.updatedBy = actor.uid;
      }
    });

    // 7. Delete all booths belonging to this store in same transaction
    this.booths = this.booths.filter((b) => b.storeId !== storeId);

    // 8. Permanently remove store record from backend
    this.stores = this.stores.filter((s) => s.id !== storeId);

    this.saveToStorage();
    return { success: true };
  }

  public archiveStore(
    actor: AuthenticatedUser,
    storeId: string,
    reason: string
  ): { success: boolean; error?: string } {
    return this.deleteStore(actor, storeId, reason);
  }

  // ==========================================
  // BOOTHS MANAGEMENT
  // ==========================================

  public getBooths(actor: AuthenticatedUser | null, storeId?: string): BoothWithDetails[] {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const businessId = this.getTenantBusinessId(actor);
    let tenantBooths = this.booths.filter((b) => b.businessId === businessId);
    if (storeId) {
      tenantBooths = tenantBooths.filter((b) => b.storeId === storeId);
    }

    return tenantBooths.map((booth) => {
      const store = this.stores.find((s) => s.id === booth.storeId);
      const activeStaff = this.staffAssignments.filter(
        (sa) => sa.boothId === booth.id && sa.isActive
      );
      const staffMembers = activeStaff
        .map((sa) => this.users.find((u) => u.id === sa.userId))
        .filter((u): u is OrgUser => !!u);

      const activeDevices = this.deviceAssignments.filter(
        (da) => da.boothId === booth.id && da.isActive
      );
      const devices = activeDevices
        .map((da) => this.devices.find((d) => d.id === da.deviceId))
        .filter((d): d is Device => !!d);

      return {
        ...booth,
        storeName: store?.storeName || 'Unknown Store',
        assignedStaffNames: staffMembers.map((u) => `${u.firstName} ${u.lastName}`),
        assignedStaffIds: staffMembers.map((u) => u.id),
        assignedDeviceNames: devices.map((d) => d.deviceName),
        assignedDeviceIds: devices.map((d) => d.deviceId),
      };
    });
  }

  public createBooth(
    actor: AuthenticatedUser,
    data: { storeId: string; boothName: string; boothNumber?: string }
  ): { success: boolean; error?: string; booth?: Booth } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only Business Owner can create booths.' };
    }
    const businessId = this.getTenantBusinessId(actor);

    if (!data.storeId) {
      return { success: false, error: 'Store must be selected.' };
    }
    if (!data.boothName.trim()) {
      return { success: false, error: 'Booth Name is required.' };
    }

    const store = this.stores.find((s) => s.id === data.storeId && s.businessId === businessId);
    if (!store) {
      return { success: false, error: 'Selected Store not found.' };
    }

    // Atomically generate unique 6-digit TellerBud Booth Code: TB-BTH-000001
    let boothNum = sequenceService.nextBoothCode();
    while (this.booths.some((b) => b.boothNumber === boothNum)) {
      boothNum = sequenceService.nextBoothCode();
    }

    const newBooth: Booth = {
      id: `BTH-LUS-${Date.now().toString().slice(-4)}`,
      businessId,
      storeId: data.storeId,
      boothName: data.boothName.trim(),
      boothNumber: boothNum,
      status: 'Active',
      createdAt: new Date().toISOString(),
      createdBy: actor.uid,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    this.booths.push(newBooth);
    this.logAuditEvent({
      businessId,
      eventType: 'Booth Created',
      entityType: 'Booth',
      entityId: newBooth.id,
      affectedName: `${newBooth.boothName} (${newBooth.boothNumber})`,
      previousValue: 'None',
      newValue: `Booth: ${newBooth.boothName}, Number: ${newBooth.boothNumber} in ${store.storeName}`,
      reason: 'New service till created in store',
      actor,
      storeId: store.id,
      storeName: store.storeName,
      boothId: newBooth.id,
      boothName: newBooth.boothName,
    });

    this.saveToStorage();
    return { success: true, booth: newBooth };
  }

  public updateBooth(
    actor: AuthenticatedUser,
    boothId: string,
    data: { boothName: string; boothNumber?: string; status?: BoothStatus }
  ): { success: boolean; error?: string; booth?: Booth } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only Business Owner can update booths.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const index = this.booths.findIndex((b) => b.id === boothId && b.businessId === businessId);
    if (index === -1) {
      return { success: false, error: 'Booth not found.' };
    }

    const current = this.booths[index];
    const store = this.stores.find((s) => s.id === current.storeId);

    // Booth code is system-generated and immutable after creation
    const boothNum = current.boothNumber || 'TB-BTH-000001';

    const previousValue = `Name: ${current.boothName}, Number: ${current.boothNumber}, Status: ${current.status}`;
    const updatedBooth: Booth = {
      ...current,
      boothName: data.boothName.trim() || current.boothName,
      boothNumber: boothNum,
      status: data.status || current.status,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    this.booths[index] = updatedBooth;
    this.logAuditEvent({
      businessId,
      eventType: 'Booth Updated',
      entityType: 'Booth',
      entityId: updatedBooth.id,
      affectedName: `${updatedBooth.boothName} (${updatedBooth.boothNumber})`,
      previousValue,
      newValue: `Name: ${updatedBooth.boothName}, Number: ${updatedBooth.boothNumber}, Status: ${updatedBooth.status}`,
      reason: 'Booth configuration updated',
      actor,
      storeId: store?.id,
      storeName: store?.storeName,
      boothId: updatedBooth.id,
      boothName: updatedBooth.boothName,
    });

    this.saveToStorage();
    return { success: true, booth: updatedBooth };
  }

  public deleteBooth(
    actor: AuthenticatedUser,
    boothId: string,
    reason?: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    // 1. Check authorization: Must be Business Owner
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only an authorized Business Owner can delete booths.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const booth = this.booths.find((b) => b.id === boothId && b.businessId === businessId);
    if (!booth) {
      return { success: false, error: 'Booth not found or does not belong to your authorized business.' };
    }

    const store = this.stores.find((s) => s.id === booth.storeId);

    // 2. Operational dependency checks: pending adjustments
    const pendingAdjustments = this.balanceAdjustments.filter(
      (a) => a.businessId === businessId && a.boothId === boothId && (a.status as string) === 'Pending'
    );
    if (pendingAdjustments.length > 0) {
      return {
        success: false,
        error: `Cannot delete booth: There are ${pendingAdjustments.length} pending balance adjustment(s) for this booth. Please complete or reverse them before deletion.`,
      };
    }

    // Check active assigned staff
    const activeStaffAssignments = this.staffAssignments.filter(
      (sa) => sa.boothId === boothId && sa.isActive
    );
    const assignedStaffIds = Array.from(new Set(activeStaffAssignments.map((sa) => sa.userId)));
    const unassignedStaff = this.users.filter((u) => assignedStaffIds.includes(u.id));
    const unassignedStaffNames = unassignedStaff.map((u) => `${u.firstName} ${u.lastName}`);

    // Check active devices mapped
    const activeDeviceAssignments = this.deviceAssignments.filter(
      (da) => da.boothId === boothId && da.isActive
    );
    const assignedDeviceIds = Array.from(new Set(activeDeviceAssignments.map((da) => da.deviceId)));
    const unmappedDevices = this.devices.filter((d) => assignedDeviceIds.includes(d.id));
    const unmappedDeviceNames = unmappedDevices.map((d) => `${d.deviceName} (${d.serialNumber})`);

    const now = new Date().toISOString();

    // 3. Create immutable audit entry BEFORE removing the operational record
    this.logAuditEvent({
      businessId,
      eventType: 'Booth Deleted',
      entityType: 'Booth',
      entityId: booth.id,
      affectedName: `${booth.boothName} (${booth.boothNumber})`,
      previousValue: `Store: ${store?.storeName || 'Unknown Store'}, Staff: ${unassignedStaffNames.join(', ') || 'None'}, Devices: ${unmappedDeviceNames.join(', ') || 'None'}`,
      newValue: 'Permanently Deleted (Staff unassigned, devices unmapped)',
      reason: reason || 'Booth permanently deleted by Business Owner',
      actor,
      storeId: store?.id,
      storeName: store?.storeName,
      boothId: booth.id,
      boothName: booth.boothName,
    });

    // 4. Unassign staff without deleting user accounts
    this.staffAssignments.forEach((sa) => {
      if (sa.boothId === boothId && sa.isActive) {
        sa.isActive = false;
        sa.effectiveTo = now;
        sa.updatedAt = now;
        sa.updatedBy = actor.uid;
      }
    });

    this.users.forEach((u) => {
      if (u.boothId === boothId) {
        u.boothId = undefined;
        u.updatedAt = now;
        u.updatedBy = actor.uid;
      }
    });

    // 5. Unmap devices without decommissioning or deleting
    this.deviceAssignments.forEach((da) => {
      if (da.boothId === boothId && da.isActive) {
        da.isActive = false;
        da.effectiveTo = now;
        da.updatedAt = now;
        da.updatedBy = actor.uid;
      }
    });

    this.devices.forEach((d) => {
      if (assignedDeviceIds.includes(d.id)) {
        d.status = 'Available';
        d.updatedAt = now;
        d.updatedBy = actor.uid;
      }
    });

    // 6. Permanently remove booth record from backend
    this.booths = this.booths.filter((b) => b.id !== boothId);

    this.saveToStorage();
    return { success: true };
  }

  public archiveBooth(
    actor: AuthenticatedUser,
    boothId: string,
    reason: string
  ): { success: boolean; error?: string } {
    return this.deleteBooth(actor, boothId, reason);
  }

  // ==========================================
  // STAFF-TO-BOOTH ASSIGNMENT
  // ==========================================

  public assignOrMoveStaff(
    actor: AuthenticatedUser,
    params: {
      userId: string;
      newStoreId?: string | null;
      newBoothId?: string | null;
      effectiveDate?: string;
      reason: string;
    }
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Only Business Owner can assign or move staff.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const user = this.users.find((u) => u.id === params.userId && u.businessId === businessId);
    if (!user) {
      return { success: false, error: 'Staff member not found.' };
    }

    // Close any previous active assignment
    const previousAssignment = this.staffAssignments.find(
      (sa) => sa.userId === params.userId && sa.isActive
    );

    const prevStore = previousAssignment
      ? this.stores.find((s) => s.id === previousAssignment.storeId)?.storeName
      : 'Unassigned';
    const prevBooth = previousAssignment
      ? this.booths.find((b) => b.id === previousAssignment.boothId)?.boothName
      : 'Unassigned';
    const previousValue = `${prevStore} > ${prevBooth}`;

    if (previousAssignment) {
      previousAssignment.isActive = false;
      previousAssignment.effectiveTo = new Date().toISOString();
    }

    let newValue = 'Unassigned';
    let destStoreName: string | undefined;
    let destBoothName: string | undefined;

    if (params.newStoreId && params.newBoothId) {
      const destStore = this.stores.find(
        (s) => s.id === params.newStoreId && s.businessId === businessId
      );
      const destBooth = this.booths.find(
        (b) => b.id === params.newBoothId && b.businessId === businessId
      );
      if (!destStore || !destBooth) {
        return { success: false, error: 'Destination store or booth not found.' };
      }
      destStoreName = destStore.storeName;
      destBoothName = destBooth.boothName;
      newValue = `${destStore.storeName} > ${destBooth.boothName}`;

      // Create new active assignment
      const newAssignment: StaffBoothAssignment = {
        id: `SBA-${Date.now()}`,
        businessId,
        userId: params.userId,
        storeId: params.newStoreId,
        boothId: params.newBoothId,
        effectiveFrom: params.effectiveDate || new Date().toISOString(),
        effectiveTo: null,
        isActive: true,
        reason: params.reason || 'Staff assignment updated',
        assignedBy: actor.uid,
      };
      this.staffAssignments.push(newAssignment);

      user.storeId = params.newStoreId;
      user.boothId = params.newBoothId;
    } else {
      // Unassigning
      user.storeId = undefined;
      user.boothId = undefined;
    }

    user.updatedAt = new Date().toISOString();
    user.updatedBy = actor.uid;

    const eventType = !params.newBoothId
      ? 'Staff Unassigned'
      : previousAssignment
      ? 'Staff Moved'
      : 'Staff Assigned';

    this.logAuditEvent({
      businessId,
      eventType,
      entityType: 'StaffAssignment',
      entityId: user.id,
      affectedName: `${user.firstName} ${user.lastName} (${user.id})`,
      previousValue,
      newValue,
      reason: params.reason || 'Staff booth location updated',
      actor,
      storeId: params.newStoreId || undefined,
      storeName: destStoreName,
      boothId: params.newBoothId || undefined,
      boothName: destBoothName,
    });

    this.saveToStorage();
    return { success: true };
  }

  public getStaffAssignmentHistory(actor: AuthenticatedUser | null, userId?: string) {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const businessId = this.getTenantBusinessId(actor);
    let list = this.staffAssignments.filter((sa) => sa.businessId === businessId);
    if (userId) {
      list = list.filter((sa) => sa.userId === userId);
    }
    return list.sort(
      (a, b) => new Date(b.effectiveFrom).getTime() - new Date(a.effectiveFrom).getTime()
    );
  }

  // ==========================================
  // USERS & ROLES MANAGEMENT
  // ==========================================

  public getUsers(actor: AuthenticatedUser | null): OrgUser[] {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const businessId = this.getTenantBusinessId(actor);
    return this.users.filter((u) => u.businessId === businessId);
  }

  public createUser(
    actor: AuthenticatedUser,
    data: {
      firstName: string;
      lastName: string;
      username: string;
      email: string;
      phone?: string;
      role: 'business_admin' | 'agent';
      passcode: string;
      storeId?: string;
      boothId?: string;
      status?: OrgUserStatus;
    }
  ): { success: boolean; error?: string; user?: OrgUser } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    // Permission checks
    if (actor.role === 'business_admin') {
      if (data.role !== 'agent') {
        return { success: false, error: 'Forbidden: Business Admins can only create Agent accounts.' };
      }
    } else if (actor.role !== 'business_owner' && actor.role !== 'super_admin') {
      return { success: false, error: 'Forbidden: Insufficient privileges to create users.' };
    }
    if (data.role !== 'business_admin' && data.role !== 'agent') {
      return { success: false, error: 'Invalid role. Auditor is reserved for a future release.' };
    }

    const businessId = this.getTenantBusinessId(actor);

    if (!data.firstName.trim() || !data.lastName.trim()) {
      return { success: false, error: 'First Name and Last Name are required.' };
    }
    if (!data.username.trim()) {
      return { success: false, error: 'Username is required.' };
    }
    if (!data.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      return { success: false, error: 'A valid email address is required.' };
    }
    if (!data.passcode || data.passcode.length < 5) {
      return { success: false, error: 'Passcode must be at least 5 digits.' };
    }

    // Check unique username
    const usernameTaken = this.users.some(
      (u) => u.username.toLowerCase() === data.username.trim().toLowerCase()
    );
    if (usernameTaken) {
      return { success: false, error: `Username "${data.username}" is already registered.` };
    }

    // Check unique email
    const emailTaken = this.users.some(
      (u) => u.email.toLowerCase() === data.email.trim().toLowerCase()
    );
    if (emailTaken) {
      return { success: false, error: `Email "${data.email}" is already registered.` };
    }

    const userId =
      data.role === 'business_admin'
        ? `USR-BA-${Date.now().toString().slice(-4)}`
        : `TB-AGT-${Math.floor(1000 + Math.random() * 9000)}`;

    const isBA = data.role === 'business_admin';
    const storeId = isBA ? undefined : (data.storeId || undefined);
    const boothId = isBA ? undefined : (data.boothId || undefined);

    const newUser: OrgUser = {
      id: userId,
      businessId,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      username: data.username.trim(),
      email: data.email.trim(),
      phone: data.phone?.trim(),
      role: data.role,
      passcodeHash: hashPasscode(data.passcode),
      status: data.status || 'Active',
      storeId,
      boothId,
      createdAt: new Date().toISOString(),
      createdBy: actor.uid,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.uid,
    };

    this.users.push(newUser);

    // If assigned to a booth at creation (Agents only)
    if (!isBA && storeId && boothId) {
      const assignment: StaffBoothAssignment = {
        id: `SBA-${Date.now()}`,
        businessId,
        userId: newUser.id,
        storeId,
        boothId,
        effectiveFrom: new Date().toISOString(),
        effectiveTo: null,
        isActive: true,
        reason: 'Initial assignment upon user onboarding',
        assignedBy: actor.uid,
      };
      this.staffAssignments.push(assignment);
    }

    const store = storeId ? this.stores.find((s) => s.id === storeId) : undefined;
    const booth = boothId ? this.booths.find((b) => b.id === boothId) : undefined;

    this.logAuditEvent({
      businessId,
      eventType: 'User Created',
      entityType: 'User',
      entityId: newUser.id,
      affectedName: `${newUser.firstName} ${newUser.lastName} (${newUser.username})`,
      previousValue: 'None',
      newValue: `Role: ${data.role === 'business_admin' ? 'Business Admin (All Stores & Booths)' : 'Agent'}, Status: ${newUser.status}`,
      reason: 'New organization user profile provisioned',
      actor,
      storeId: store?.id,
      storeName: store?.storeName,
      boothId: booth?.id,
      boothName: booth?.boothName,
    });

    this.saveToStorage();
    return { success: true, user: newUser };
  }

  public updateUser(
    actor: AuthenticatedUser,
    data: {
      userId: string;
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      role?: 'business_admin' | 'agent';
      storeId?: string;
      boothId?: string;
      status?: OrgUserStatus;
    }
  ): { success: boolean; error?: string; user?: OrgUser } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role === 'business_admin') {
      const target = this.users.find((u) => u.id === data.userId);
      if (target && target.role !== 'agent') {
        return { success: false, error: 'Forbidden: Business Admins can only edit Agents.' };
      }
      if (data.role && data.role !== 'agent') {
        return { success: false, error: 'Forbidden: Business Admins cannot change user roles.' };
      }
    } else if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Insufficient privileges.' };
    }

    const businessId = this.getTenantBusinessId(actor);
    const user = this.users.find((u) => u.id === data.userId && u.businessId === businessId);
    if (!user) {
      return { success: false, error: 'User not found.' };
    }
    if (user.role === 'business_owner') {
      return { success: false, error: 'The Business Owner account cannot be modified from this page.' };
    }

    if (!data.firstName.trim() || !data.lastName.trim()) {
      return { success: false, error: 'First Name and Last Name are required.' };
    }
    if (!data.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
      return { success: false, error: 'A valid email address is required.' };
    }

    // Check duplicate email (excluding self)
    const emailTaken = this.users.some(
      (u) => u.id !== user.id && u.email.toLowerCase() === data.email.trim().toLowerCase()
    );
    if (emailTaken) {
      return { success: false, error: `Email "${data.email}" is already registered.` };
    }

    // Check duplicate phone if provided (excluding self)
    if (data.phone?.trim()) {
      const phoneTaken = this.users.some(
        (u) => u.id !== user.id && u.phone && u.phone.trim() === data.phone?.trim()
      );
      if (phoneTaken) {
        return { success: false, error: `Phone number "${data.phone}" is already registered.` };
      }
    }

    const prevStoreId = user.storeId;
    const prevBoothId = user.boothId;
    const prevRole = user.role;

    if (data.role) {
      user.role = data.role;
    }

    const isBA = user.role === 'business_admin';

    user.firstName = data.firstName.trim();
    user.lastName = data.lastName.trim();
    user.email = data.email.trim();
    user.phone = data.phone?.trim();
    if (data.status) user.status = data.status;

    // Business Admins must NEVER have storeId or boothId
    if (isBA) {
      user.storeId = undefined;
      user.boothId = undefined;
    } else {
      user.storeId = data.storeId || undefined;
      user.boothId = data.boothId || undefined;
    }
    user.updatedAt = new Date().toISOString();
    user.updatedBy = actor.uid;

    // Handle staff booth assignment changes
    if (isBA || prevStoreId !== user.storeId || prevBoothId !== user.boothId) {
      const prevAssignment = this.staffAssignments.find(
        (sa) => sa.userId === user.id && sa.isActive
      );
      if (prevAssignment) {
        prevAssignment.isActive = false;
        prevAssignment.effectiveTo = new Date().toISOString();
      }
      if (!isBA && user.storeId && user.boothId) {
        this.staffAssignments.push({
          id: `SBA-${Date.now()}`,
          businessId,
          userId: user.id,
          storeId: user.storeId,
          boothId: user.boothId,
          effectiveFrom: new Date().toISOString(),
          effectiveTo: null,
          isActive: true,
          reason: 'Booth assignment updated during user edit',
          assignedBy: actor.uid,
        });
      }
    }

    this.logAuditEvent({
      businessId,
      eventType: 'User Updated',
      entityType: 'User',
      entityId: user.id,
      affectedName: `${user.firstName} ${user.lastName} (${user.username})`,
      previousValue: `Role: ${prevRole}`,
      newValue: `Updated details for ${user.firstName} ${user.lastName} (Role: ${user.role})`,
      reason: 'User profile details edited',
      actor,
    });

    this.saveToStorage();
    return { success: true, user };
  }

  public setUserStatus(
    actor: AuthenticatedUser,
    userId: string,
    newStatus: OrgUserStatus,
    reason?: string
  ): { success: boolean; error?: string; activeDevicesToUnmap?: Device[] } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    const businessId = this.getTenantBusinessId(actor);
    const targetUser = this.users.find((u) => u.id === userId && u.businessId === businessId);
    if (!targetUser) {
      return { success: false, error: 'User not found in your business.' };
    }

    // Role enforcement
    if (actor.role === 'business_admin') {
      if (targetUser.role !== 'agent') {
        return {
          success: false,
          error: 'Forbidden: Business Admins can only activate or deactivate Agents.',
        };
      }
    } else if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Insufficient privileges to change user status.' };
    }

    const previousStatus = targetUser.status;
    targetUser.status = newStatus;
    targetUser.updatedAt = new Date().toISOString();
    targetUser.updatedBy = actor.uid;

    // If deactivating, check active devices
    let activeDevicesToUnmap: Device[] = [];
    if (newStatus !== 'Active') {
      const activeAssignments = this.deviceAssignments.filter(
        (da) => da.staffUserId === userId && da.isActive
      );
      activeDevicesToUnmap = activeAssignments
        .map((da) => this.devices.find((d) => d.id === da.deviceId))
        .filter((d): d is Device => !!d);
    }

    this.logAuditEvent({
      businessId,
      eventType: newStatus === 'Active' ? 'User Activated' : 'User Deactivated',
      entityType: 'User',
      entityId: targetUser.id,
      affectedName: `${targetUser.firstName} ${targetUser.lastName} (${targetUser.username})`,
      previousValue: `Status: ${previousStatus}`,
      newValue: `Status: ${newStatus}`,
      reason: reason || `Status set to ${newStatus} by ${actor.fullName}`,
      actor,
    });

    this.saveToStorage();
    return { success: true, activeDevicesToUnmap };
  }

  public resetPasscode(
    actor: AuthenticatedUser,
    params: {
      userId: string;
      newPasscode: string;
      reason: string;
    }
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    const businessId = this.getTenantBusinessId(actor);
    const targetUser = this.users.find((u) => u.id === params.userId && u.businessId === businessId);
    if (!targetUser) {
      return { success: false, error: 'User not found.' };
    }

    // Permission check
    if (actor.role === 'business_admin') {
      if (targetUser.role !== 'agent') {
        return {
          success: false,
          error: 'Forbidden: Business Admins can only reset passcodes for Agents.',
        };
      }
    } else if (actor.role !== 'business_owner') {
      return { success: false, error: 'Forbidden: Insufficient permissions to reset passcodes.' };
    }

    if (!params.newPasscode || params.newPasscode.length < 5) {
      return { success: false, error: 'New Passcode must be at least 5 digits.' };
    }
    if (!params.reason.trim()) {
      return { success: false, error: 'Reason for passcode reset is required.' };
    }

    // Securely hash passcode - never store plain text
    targetUser.passcodeHash = hashPasscode(params.newPasscode);
    targetUser.updatedAt = new Date().toISOString();
    targetUser.updatedBy = actor.uid;

    // Never record the actual passcode in the audit log
    this.logAuditEvent({
      businessId,
      eventType: 'Passcode Reset',
      entityType: 'Passcode',
      entityId: targetUser.id,
      affectedName: `${targetUser.firstName} ${targetUser.lastName} (${targetUser.id})`,
      previousValue: '[PROTECTED HASH]',
      newValue: '[PROTECTED HASH UPDATED]',
      reason: params.reason.trim(),
      actor,
    });

    this.saveToStorage();
    return { success: true };
  }

  public deleteUser(
    actor: AuthenticatedUser,
    userId: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    // Only Business Owner or Super Admin can delete users
    if (actor.role !== 'business_owner' && actor.role !== 'super_admin') {
      return {
        success: false,
        error: 'Forbidden: Only the Business Owner has permission to delete staff accounts.',
      };
    }

    const businessId = this.getTenantBusinessId(actor);
    const targetIndex = this.users.findIndex((u) => u.id === userId && u.businessId === businessId);
    if (targetIndex === -1) {
      return { success: false, error: 'User not found in your business.' };
    }

    const targetUser = this.users[targetIndex];

    // The Business Owner account must never be deletable, including through direct API calls
    if (targetUser.role === 'business_owner') {
      return {
        success: false,
        error: 'Security Violation: The primary Business Owner account cannot be deleted.',
      };
    }

    // Inactivate any active staff booth assignments
    this.staffAssignments = this.staffAssignments.map((sa) => {
      if (sa.userId === userId && sa.isActive) {
        return {
          ...sa,
          isActive: false,
          effectiveTo: new Date().toISOString(),
        };
      }
      return sa;
    });

    // Unmap any active device assignments
    this.deviceAssignments = this.deviceAssignments.map((da) => {
      if (da.staffUserId === userId && da.isActive) {
        return {
          ...da,
          isActive: false,
          unmappedAt: new Date().toISOString(),
          unmappedBy: actor.uid,
          unmapReason: 'User account deleted',
        };
      }
      return da;
    });

    // Remove user
    this.users.splice(targetIndex, 1);

    // Audit log
    this.logAuditEvent({
      businessId,
      eventType: 'User Deleted',
      entityType: 'User',
      entityId: targetUser.id,
      affectedName: `${targetUser.firstName} ${targetUser.lastName} (${targetUser.username})`,
      previousValue: `Role: ${targetUser.role}, Status: ${targetUser.status}`,
      newValue: 'Deleted from system',
      reason: `Staff user deleted by Business Owner (${actor.fullName})`,
      actor,
    });

    this.saveToStorage();
    return { success: true };
  }

  // ==========================================
  // BALANCE ADJUSTMENTS (Business Owner Only)
  // ==========================================

  public getBalanceAdjustments(actor: AuthenticatedUser | null): BalanceAdjustment[] {
    if (refuseLiveOwnerMockBalanceAdjustmentRead(actor)) {
      return [];
    }
    const businessId = this.getTenantBusinessId(actor);
    return this.balanceAdjustments
      .filter((a) => a.businessId === businessId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Live-gated single adjustment lookup. Returns undefined for Firebase Owner
   * portal sessions — never substitutes a seeded row from a reference/id.
   */
  public getBalanceAdjustmentById(
    actor: AuthenticatedUser | null,
    adjustmentIdOrRef: string
  ): BalanceAdjustment | undefined {
    if (refuseLiveOwnerMockBalanceAdjustmentRead(actor)) {
      return undefined;
    }
    const clean = adjustmentIdOrRef.trim();
    const businessId = this.getTenantBusinessId(actor);
    return this.balanceAdjustments.find(
      (a) =>
        a.businessId === businessId &&
        (a.id === clean || a.adjustmentReference === clean)
    );
  }

  public getAgentCurrentBalance(
    actor: AuthenticatedUser | null,
    staffUserId: string,
    balanceType: BalanceType,
    providerId?: string | null
  ): number {
    if (refuseLiveOwnerMockBalanceAdjustmentRead(actor)) {
      return 0;
    }
    const user = this.users.find((u) => u.id === staffUserId);
    if (!user) return 0;

    // Check mock agent data if matched
    const agent = MOCK_AGENTS.find((a) => a.id === staffUserId || a.name.includes(user.lastName));
    if (balanceType === 'Cash Balance') {
      return agent?.cashPosition ?? 12400.0;
    } else if (balanceType === 'MNO Balance') {
      if (providerId === 'MTN') return 15000.0;
      if (providerId === 'Airtel') return 9500.0;
      return 6000.0;
    } else {
      // Bank Balance
      if (providerId === 'Zanaco') return 23000.0;
      if (providerId === 'Stanbic') return 18500.0;
      return 12000.0;
    }
  }

  public createBalanceAdjustment(
    actor: AuthenticatedUser,
    params: {
      idempotencyKey?: string;
      staffUserId: string;
      balanceType: BalanceType;
      providerId?: string | null;
      direction: AdjustmentDirection;
      amount: number;
      reason: string;
      supportingReference?: string;
    }
  ): { success: boolean; error?: string; adjustment?: BalanceAdjustment } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    // Only Business Owner can make adjustments
    if (actor.role !== 'business_owner') {
      return {
        success: false,
        error: 'Forbidden: Only the Business Owner is authorized to make balance adjustments.',
      };
    }

    const businessId = this.getTenantBusinessId(actor);

    // Idempotency check
    if (params.idempotencyKey) {
      if (this.idempotencyKeys.has(params.idempotencyKey)) {
        return { success: false, error: 'Duplicate request: This adjustment has already been processed.' };
      }
      this.idempotencyKeys.add(params.idempotencyKey);
    }

    if (params.amount <= 0 || isNaN(params.amount)) {
      return { success: false, error: 'Adjustment amount must be strictly greater than zero.' };
    }

    if (!params.reason.trim()) {
      return { success: false, error: 'Adjustment reason is mandatory.' };
    }

    if ((params.balanceType === 'MNO Balance' || params.balanceType === 'Bank Balance') && !params.providerId) {
      return { success: false, error: `Please select the applicable ${params.balanceType === 'MNO Balance' ? 'MNO Provider' : 'Bank'}.` };
    }

    const staff = this.users.find((u) => u.id === params.staffUserId && u.businessId === businessId);
    if (!staff) {
      return { success: false, error: 'Staff member not found.' };
    }

    const store = staff.storeId ? this.stores.find((s) => s.id === staff.storeId) : undefined;
    const booth = staff.boothId ? this.booths.find((b) => b.id === staff.boothId) : undefined;

    const previousBalance = this.getAgentCurrentBalance(
      actor,
      staff.id,
      params.balanceType,
      params.providerId
    );

    const delta = params.direction === 'Increase' ? params.amount : -params.amount;
    const newBalance = previousBalance + delta;

    if (newBalance < 0) {
      return {
        success: false,
        error: `Adjustment rejected: Resulting balance (ZMW ${newBalance.toFixed(
          2
        )}) cannot be negative. Current balance is ZMW ${previousBalance.toFixed(2)}.`,
      };
    }

    const adjRef = `ADJ-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newAdjustment: BalanceAdjustment = {
      id: `ADJ-${Date.now()}`,
      adjustmentReference: adjRef,
      businessId,
      staffUserId: staff.id,
      staffName: `${staff.firstName} ${staff.lastName}`,
      storeId: store?.id || 'UNASSIGNED',
      storeName: store?.storeName || 'Unassigned Store',
      boothId: booth?.id || 'UNASSIGNED',
      boothName: booth?.boothName || 'Unassigned Booth',
      balanceType: params.balanceType,
      providerId: params.providerId || null,
      direction: params.direction,
      amount: params.amount,
      previousBalance,
      newBalance,
      reason: params.reason.trim(),
      supportingReference: params.supportingReference?.trim() || undefined,
      status: 'Completed',
      createdAt: new Date().toISOString(),
      createdBy: actor.fullName,
    };

    // Atomic ledger entry addition
    this.balanceAdjustments.unshift(newAdjustment);

    // Update MOCK_AGENTS cashPosition if it's cash balance
    const ag = MOCK_AGENTS.find((a) => a.id === staff.id);
    if (ag && params.balanceType === 'Cash Balance') {
      ag.cashPosition = newBalance;
    }

    this.logAuditEvent({
      businessId,
      eventType: 'Balance Adjustment Created',
      entityType: 'BalanceAdjustment',
      entityId: newAdjustment.id,
      affectedName: `${staff.firstName} ${staff.lastName} (${staff.id})`,
      previousValue: `${params.balanceType}: ZMW ${previousBalance.toLocaleString('en-ZM', {
        minimumFractionDigits: 2,
      })}`,
      newValue: `${params.balanceType}: ZMW ${newBalance.toLocaleString('en-ZM', {
        minimumFractionDigits: 2,
      })} (${params.direction === 'Increase' ? '+' : '-'}ZMW ${params.amount.toLocaleString('en-ZM', {
        minimumFractionDigits: 2,
      })})`,
      reason: params.reason.trim(),
      actor,
      storeId: store?.id,
      storeName: store?.storeName,
      boothId: booth?.id,
      boothName: booth?.boothName,
    });

    this.saveToStorage();
    return { success: true, adjustment: newAdjustment };
  }

  // ==========================================
  // DEVICE MANAGEMENT (Business Owner & Business Admin)
  // ==========================================

  public getDevices(actor: AuthenticatedUser | null): DeviceWithDetails[] {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const isSuperAdmin = actor?.role === 'super_admin';
    let targetDevices = [...this.devices];

    if (!isSuperAdmin) {
      const businessId = this.getTenantBusinessId(actor);
      targetDevices = targetDevices.filter(
        (d) => d.allocatedBusinessId === businessId && d.status !== 'Decommissioned'
      );
    }

    return targetDevices.map((device) => {
      const activeAssignment = this.deviceAssignments.find(
        (da) => da.deviceId === device.id && da.isActive
      );
      const staff = activeAssignment?.staffUserId
        ? this.users.find((u) => u.id === activeAssignment.staffUserId)
        : undefined;
      const store = activeAssignment?.storeId
        ? this.stores.find((s) => s.id === activeAssignment.storeId)
        : undefined;
      const booth = activeAssignment?.boothId
        ? this.booths.find((b) => b.id === activeAssignment.boothId)
        : undefined;

      return {
        ...device,
        businessName: device.allocatedBusinessId
          ? 'Lusaka Central Express Agency'
          : 'Unallocated (Platform Inventory)',
        assignedStaffName: staff ? `${staff.firstName} ${staff.lastName}` : undefined,
        assignedStaffId: staff?.id,
        storeName: store?.storeName,
        storeId: store?.id,
        boothName: booth?.boothName,
        boothId: booth?.id,
        lastActivity: 'Today, 11:15 AM',
      };
    });
  }

  public assignDevice(
    actor: AuthenticatedUser,
    params: {
      deviceId: string;
      staffUserId: string;
      storeId: string;
      boothId: string;
      reason: string;
    }
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Insufficient privileges to assign devices.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const device = this.devices.find(
      (d) => d.id === params.deviceId && d.allocatedBusinessId === businessId
    );
    if (!device) {
      return { success: false, error: 'Device not found or not allocated to your business.' };
    }
    if (device.status === 'Decommissioned') {
      return { success: false, error: 'Cannot assign a decommissioned device.' };
    }
    if (device.status === 'Under Maintenance') {
      return { success: false, error: 'Cannot assign a device currently Under Maintenance. Return device to service first.' };
    }

    const staff = this.users.find((u) => u.id === params.staffUserId && u.businessId === businessId);
    if (!staff) {
      return { success: false, error: 'Staff member not found in your business.' };
    }

    const store = this.stores.find((s) => s.id === params.storeId && s.businessId === businessId);
    const booth = this.booths.find((b) => b.id === params.boothId && b.businessId === businessId);
    if (!store || !booth) {
      return { success: false, error: 'Store or Booth not found.' };
    }

    // Check device doesn't have active assignment already
    const prevAssignment = this.deviceAssignments.find(
      (da) => da.deviceId === device.id && da.isActive
    );
    const prevStaff = prevAssignment?.staffUserId
      ? this.users.find((u) => u.id === prevAssignment.staffUserId)
      : null;
    const previousValue = prevAssignment
      ? `Assigned to ${prevStaff?.firstName || 'Staff'} at Booth ${prevAssignment.boothId}`
      : `Status: ${device.status}`;

    if (prevAssignment) {
      prevAssignment.isActive = false;
      prevAssignment.effectiveTo = new Date().toISOString();
    }

    // Create new active device assignment
    const newAssignment: DeviceAssignment = {
      id: `DA-${Date.now()}`,
      deviceId: device.id,
      businessId,
      staffUserId: staff.id,
      storeId: store.id,
      boothId: booth.id,
      effectiveFrom: new Date().toISOString(),
      effectiveTo: null,
      isActive: true,
      reason: params.reason || 'Device mapped to staff and booth',
      assignedBy: actor.uid,
    };
    this.deviceAssignments.push(newAssignment);

    device.status = 'Assigned';

    this.logAuditEvent({
      businessId,
      eventType: prevAssignment ? 'Device Reassigned' : 'Device Assigned',
      entityType: 'DeviceAssignment',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId})`,
      previousValue,
      newValue: `Assigned to ${staff.firstName} ${staff.lastName} at ${store.storeName} > ${booth.boothName}`,
      reason: params.reason || 'Device deployment',
      actor,
      storeId: store.id,
      storeName: store.storeName,
      boothId: booth.id,
      boothName: booth.boothName,
    });

    this.saveToStorage();
    return { success: true };
  }

  public moveDevice(
    actor: AuthenticatedUser,
    params: {
      deviceId: string;
      newStoreId: string;
      newBoothId: string;
      reason: string;
    }
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Insufficient privileges to move devices.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const device = this.devices.find(
      (d) => d.id === params.deviceId && d.allocatedBusinessId === businessId
    );
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }
    if (device.status === 'Decommissioned') {
      return { success: false, error: 'Cannot move a decommissioned device.' };
    }
    if (device.status === 'Under Maintenance') {
      return { success: false, error: 'Cannot move a device currently Under Maintenance.' };
    }

    const currentAssignment = this.deviceAssignments.find(
      (da) => da.deviceId === device.id && da.isActive
    );
    if (!currentAssignment) {
      return { success: false, error: 'Device is not currently assigned to any booth.' };
    }

    const destStore = this.stores.find((s) => s.id === params.newStoreId && s.businessId === businessId);
    const destBooth = this.booths.find((b) => b.id === params.newBoothId && b.businessId === businessId);
    if (!destStore || !destBooth) {
      return { success: false, error: 'Destination store or booth not found.' };
    }

    const prevStore = this.stores.find((s) => s.id === currentAssignment.storeId)?.storeName || 'Store';
    const prevBooth = this.booths.find((b) => b.id === currentAssignment.boothId)?.boothName || 'Booth';
    const previousValue = `${prevStore} > ${prevBooth}`;

    // Close old assignment
    currentAssignment.isActive = false;
    currentAssignment.effectiveTo = new Date().toISOString();

    // Create new assignment at destination booth with same staff or updated
    const newAssignment: DeviceAssignment = {
      id: `DA-${Date.now()}`,
      deviceId: device.id,
      businessId,
      staffUserId: currentAssignment.staffUserId,
      storeId: destStore.id,
      boothId: destBooth.id,
      effectiveFrom: new Date().toISOString(),
      effectiveTo: null,
      isActive: true,
      reason: params.reason || 'Device relocated between booths',
      assignedBy: actor.uid,
    };
    this.deviceAssignments.push(newAssignment);

    device.status = 'Assigned';

    this.logAuditEvent({
      businessId,
      eventType: 'Device Moved',
      entityType: 'DeviceAssignment',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId})`,
      previousValue,
      newValue: `${destStore.storeName} > ${destBooth.boothName}`,
      reason: params.reason || 'Device moved between booths',
      actor,
      storeId: destStore.id,
      storeName: destStore.storeName,
      boothId: destBooth.id,
      boothName: destBooth.boothName,
    });

    this.saveToStorage();
    return { success: true };
  }

  public unmapDevice(
    actor: AuthenticatedUser,
    deviceId: string,
    reason: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveOwnerMockMutation(actor);
    if (liveBlock) return liveBlock;
    if (actor.role !== 'business_owner' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Insufficient privileges to unmap devices.' };
    }
    const businessId = this.getTenantBusinessId(actor);
    const device = this.devices.find(
      (d) => d.id === deviceId && d.allocatedBusinessId === businessId
    );
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }

    const currentAssignment = this.deviceAssignments.find(
      (da) => da.deviceId === device.id && da.isActive
    );
    if (currentAssignment) {
      currentAssignment.isActive = false;
      currentAssignment.effectiveTo = new Date().toISOString();
    }

    device.status = 'Unmapped';

    this.logAuditEvent({
      businessId,
      eventType: 'Device Unmapped',
      entityType: 'DeviceAssignment',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId})`,
      previousValue: 'Status: Assigned',
      newValue: 'Status: Unmapped',
      reason: reason || 'Device unmapped from station',
      actor,
    });

    this.saveToStorage();
    return { success: true };
  }

  private getBusinessNameById(bizId: string): string {
    const map: Record<string, string> = {
      'TB-BIZ-000001': 'Lusaka Central Express Agency',
      'TB-BIZ-000002': 'Kabwata Market Agency',
      'TB-BIZ-000003': 'Copperbelt Financial Services',
      'TB-BIZ-000004': 'Copperbelt Liquidity Hub',
      'TB-BIZ-000005': 'Livingstone Victoria Falls Agency',
      'TB-BIZ-000006': 'Chipata Eastern Gateway',
      'TB-BIZ-000007': 'Ndola Broadway Financial Branch',
      'TB-BIZ-000008': 'Solwezi Mining District Agency',
      'BIZ-LUS-001': 'Lusaka Central Express Agency',
    };
    return map[bizId] || bizId;
  }

  // ==========================================
  // DEVICE MAINTENANCE WORKFLOW
  // ==========================================

  public markDeviceUnderMaintenance(
    actor: AuthenticatedUser,
    data: {
      deviceId: string;
      reason: MaintenanceReason | string;
      notes?: string;
      expectedReturnDate?: string | null;
    }
  ): { success: boolean; error?: string; maintenanceRecord?: DeviceMaintenanceRecord } {
    const liveBlock = refuseLiveSuperAdminMockOrgDevicesWrite(actor);
    if (liveBlock) {
      return { success: false, error: liveBlock.error };
    }
    if (actor.role !== 'super_admin' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Only authorized administrators can place devices under maintenance.' };
    }

    const device = this.devices.find((d) => d.id === data.deviceId || d.deviceId === data.deviceId);
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }
    if (device.status === 'Decommissioned') {
      return { success: false, error: 'Cannot place a decommissioned device under maintenance.' };
    }
    if (device.status === 'Under Maintenance') {
      return { success: false, error: 'Device is already under maintenance.' };
    }
    if (!data.reason || !data.reason.trim()) {
      return { success: false, error: 'Maintenance reason is required.' };
    }
    if (data.reason === 'Other' && (!data.notes || data.notes.trim().length < 5)) {
      return { success: false, error: 'Notes are mandatory (at least 5 characters) when reason is "Other".' };
    }

    const previousStatus = device.status;
    const previousBizId = device.allocatedBusinessId || null;
    const activeAss = this.deviceAssignments.find((da) => da.deviceId === device.id && da.isActive);

    let storeName: string | undefined;
    let boothName: string | undefined;
    let staffName: string | undefined;

    if (activeAss) {
      if (activeAss.storeId) {
        const s = this.stores.find((st) => st.id === activeAss.storeId);
        storeName = s?.storeName;
      }
      if (activeAss.boothId) {
        const b = this.booths.find((bt) => bt.id === activeAss.boothId);
        boothName = b?.boothName;
      }
      if (activeAss.staffUserId) {
        const u = this.users.find((usr) => usr.id === activeAss.staffUserId);
        staffName = u ? `${u.firstName} ${u.lastName}` : activeAss.staffUserId;
      }
    }

    const prevAllocation: DevicePreviousAllocation = {
      businessId: previousBizId,
      businessName: previousBizId ? this.getBusinessNameById(previousBizId) : undefined,
      storeId: activeAss?.storeId || null,
      storeName,
      boothId: activeAss?.boothId || null,
      boothName,
      staffUserId: activeAss?.staffUserId || null,
      staffName,
    };

    const now = new Date().toISOString();
    if (activeAss) {
      activeAss.isActive = false;
      activeAss.effectiveTo = now;
      activeAss.updatedAt = now;
      activeAss.updatedBy = actor.uid;
    }

    const mntId = `MNT-DEV-${String(this.deviceMaintenanceRecords.length + 1).padStart(6, '0')}`;
    const newRecord: DeviceMaintenanceRecord = {
      id: mntId,
      deviceId: device.deviceId || device.id,
      deviceName: device.deviceName,
      serialNumber: device.serialNumber,
      previousStatus,
      maintenanceStatus: 'In Progress',
      reason: data.reason.trim(),
      notes: data.notes?.trim() || undefined,
      startDate: now,
      expectedReturnDate: data.expectedReturnDate || null,
      previousAllocation: prevAllocation,
      performedBy: actor.fullName || 'TellerBud Admin',
      performedByUserId: actor.uid || 'USR-ADM-001',
      createdAt: now,
    };

    this.deviceMaintenanceRecords.unshift(newRecord);

    device.status = 'Under Maintenance';
    device.currentMaintenanceRecordId = mntId;
    device.maintenanceReason = data.reason.trim();
    device.maintenanceNotes = data.notes?.trim() || undefined;
    device.maintenanceStartDate = now;
    device.expectedReturnDate = data.expectedReturnDate || null;
    device.previousAllocationBeforeMaintenance = prevAllocation;
    device.updatedAt = now;
    device.updatedBy = actor.uid;

    this.logAuditEvent({
      businessId: device.allocatedBusinessId || 'PLATFORM',
      eventType: 'Device Marked Under Maintenance',
      entityType: 'Device',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId || device.id})`,
      previousValue: `Status: ${previousStatus}`,
      newValue: 'Status: Under Maintenance',
      reason: `Maintenance Reason: ${data.reason}${data.notes ? ` - Notes: ${data.notes}` : ''}`,
      actor,
    });

    if (previousBizId) {
      const bizName = this.getBusinessNameById(previousBizId);
      boNotificationService.addNotification({
        id: `notif-mnt-${Date.now()}`,
        title: `Device Placed Under Maintenance: ${device.deviceName}`,
        message: `Device ${device.deviceName} (${device.deviceId || device.id}, S/N: ${device.serialNumber}) was marked Under Maintenance by TellerBud Admin. Reason: ${data.reason}.${data.expectedReturnDate ? ` Expected Return: ${data.expectedReturnDate}.` : ''}`,
        category: 'System',
        priority: 'Important',
        read: false,
        timeAgo: 'Just now',
        rawDate: now.slice(0, 10),
        createdAt: now,
        actionRequired: false,
        actionType: 'View System',
        businessId: previousBizId,
        businessName: bizName,
        relatedReference: device.deviceId || device.id,
        actionUrl: '/business-owner/organization/devices',
      });
    }

    this.saveToStorage();
    return { success: true, maintenanceRecord: newRecord };
  }

  public returnDeviceToService(
    actor: AuthenticatedUser,
    data: {
      deviceId: string;
      resolutionNotes: string;
      returnOption: 'AVAILABLE_DEPOT' | 'RESTORE_PREVIOUS';
    }
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveSuperAdminMockOrgDevicesWrite(actor);
    if (liveBlock) {
      return { success: false, error: liveBlock.error };
    }
    if (actor.role !== 'super_admin' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Only authorized administrators can return devices to service.' };
    }

    const device = this.devices.find((d) => d.id === data.deviceId || d.deviceId === data.deviceId);
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }
    if (device.status !== 'Under Maintenance') {
      return { success: false, error: 'Device is not currently under maintenance.' };
    }
    if (!data.resolutionNotes || !data.resolutionNotes.trim()) {
      return { success: false, error: 'Resolution or work completed notes are required.' };
    }

    const now = new Date().toISOString();
    const prevAllocation = device.previousAllocationBeforeMaintenance;

    let resultingStatus: DeviceStatus = 'Available';
    let resultingBizId: string | null = null;
    let resultingAllocation: DevicePreviousAllocation | undefined;

    if (data.returnOption === 'RESTORE_PREVIOUS') {
      if (!prevAllocation?.businessId) {
        return { success: false, error: 'No previous business allocation exists to restore.' };
      }
      resultingBizId = prevAllocation.businessId;
      resultingStatus = 'Assigned';
      resultingAllocation = { ...prevAllocation };

      if (prevAllocation.storeId && prevAllocation.boothId) {
        const boothExists = this.booths.some(
          (b) => b.id === prevAllocation.boothId && b.status === 'Active'
        );
        if (boothExists) {
          const newAssignment: DeviceAssignment = {
            id: `DA-${Date.now()}`,
            deviceId: device.id,
            businessId: resultingBizId,
            storeId: prevAllocation.storeId,
            boothId: prevAllocation.boothId,
            staffUserId: prevAllocation.staffUserId || null,
            effectiveFrom: now,
            effectiveTo: null,
            isActive: true,
            reason: 'Restored after maintenance completion',
            assignedBy: actor.fullName || 'TellerBud Admin',
            updatedAt: now,
            updatedBy: actor.uid,
          };
          this.deviceAssignments.push(newAssignment);
        }
      }
    } else {
      resultingBizId = null;
      resultingStatus = 'Available';
      resultingAllocation = {
        businessId: null,
        businessName: 'Central Depot Inventory',
      };
    }

    const mntRecord = this.deviceMaintenanceRecords.find(
      (m) =>
        m.id === device.currentMaintenanceRecordId ||
        (m.deviceId === (device.deviceId || device.id) && m.maintenanceStatus === 'In Progress')
    );

    if (mntRecord) {
      mntRecord.maintenanceStatus = 'Completed';
      mntRecord.completionDate = now;
      mntRecord.resolutionNotes = data.resolutionNotes.trim();
      mntRecord.resultingAllocation = resultingAllocation;
      mntRecord.resultingStatus = resultingStatus;
      mntRecord.updatedAt = now;
    }

    device.status = resultingStatus;
    device.allocatedBusinessId = resultingBizId;
    device.currentMaintenanceRecordId = undefined;
    device.maintenanceReason = undefined;
    device.maintenanceNotes = undefined;
    device.maintenanceStartDate = undefined;
    device.expectedReturnDate = undefined;
    device.previousAllocationBeforeMaintenance = undefined;
    device.updatedAt = now;
    device.updatedBy = actor.uid;

    this.logAuditEvent({
      businessId: resultingBizId || prevAllocation?.businessId || 'PLATFORM',
      eventType: 'Device Returned to Service',
      entityType: 'Device',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId || device.id})`,
      previousValue: 'Status: Under Maintenance',
      newValue: `Status: ${resultingStatus} (${resultingBizId ? this.getBusinessNameById(resultingBizId) : 'Central Depot Inventory'})`,
      reason: `Maintenance Completed: ${data.resolutionNotes.trim()}`,
      actor,
    });

    const notifiedBizId = resultingBizId || prevAllocation?.businessId;
    if (notifiedBizId) {
      const bizName = this.getBusinessNameById(notifiedBizId);
      boNotificationService.addNotification({
        id: `notif-mnt-ret-${Date.now()}`,
        title: `Device Returned to Service: ${device.deviceName}`,
        message: `Device ${device.deviceName} (${device.deviceId || device.id}) has completed maintenance and was returned to service (${resultingStatus === 'Assigned' ? `Restored to ${bizName}` : 'Central Depot Inventory'}). Resolution: ${data.resolutionNotes.trim()}`,
        category: 'System',
        priority: 'Normal',
        read: false,
        timeAgo: 'Just now',
        rawDate: now.slice(0, 10),
        createdAt: now,
        actionRequired: false,
        actionType: 'View System',
        businessId: notifiedBizId,
        businessName: bizName,
        relatedReference: device.deviceId || device.id,
        actionUrl: '/business-owner/organization/devices',
      });
    }

    this.saveToStorage();
    return { success: true };
  }

  public updateMaintenanceExpectedReturnDate(
    actor: AuthenticatedUser,
    deviceId: string,
    expectedReturnDate: string | null
  ): { success: boolean; error?: string } {
    if (actor.role !== 'super_admin' && actor.role !== 'business_admin') {
      return { success: false, error: 'Forbidden: Insufficient privileges.' };
    }
    const device = this.devices.find((d) => d.id === deviceId || d.deviceId === deviceId);
    if (!device) return { success: false, error: 'Device not found.' };

    device.expectedReturnDate = expectedReturnDate;
    const mntRecord = this.deviceMaintenanceRecords.find(
      (m) =>
        m.id === device.currentMaintenanceRecordId ||
        (m.deviceId === (device.deviceId || device.id) && m.maintenanceStatus === 'In Progress')
    );
    if (mntRecord) {
      mntRecord.expectedReturnDate = expectedReturnDate;
    }

    if (device.allocatedBusinessId) {
      const nowStr = new Date().toISOString();
      const bizName = this.getBusinessNameById(device.allocatedBusinessId);
      boNotificationService.addNotification({
        id: `notif-mnt-exp-${Date.now()}`,
        title: `Maintenance Schedule Updated: ${device.deviceName}`,
        message: `Expected return date for device ${device.deviceName} (${device.deviceId || device.id}) was updated to ${expectedReturnDate || 'TBD'}.`,
        category: 'System',
        priority: 'Normal',
        read: false,
        timeAgo: 'Just now',
        rawDate: nowStr.slice(0, 10),
        createdAt: nowStr,
        actionRequired: false,
        actionType: 'View System',
        businessId: device.allocatedBusinessId,
        businessName: bizName,
        relatedReference: device.deviceId || device.id,
        actionUrl: '/business-owner/organization/devices',
      });
    }

    this.saveToStorage();
    return { success: true };
  }

  public getDeviceMaintenanceHistory(
    deviceId: string,
    session?: ConfigurationSession
  ): DeviceMaintenanceRecord[] {
    assertConfigurationReadable(refuseLiveSuperAdminMockOrgDevicesRead(session));
    const dev = this.devices.find((d) => d.id === deviceId || d.deviceId === deviceId);
    const targetId = dev ? dev.deviceId || dev.id : deviceId;
    return this.deviceMaintenanceRecords
      .filter((m) => m.deviceId === targetId || (dev && m.deviceId === dev.id))
      .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
  }

  public getAllMaintenanceRecords(
    session?: ConfigurationSession
  ): DeviceMaintenanceRecord[] {
    assertConfigurationReadable(refuseLiveSuperAdminMockOrgDevicesRead(session));
    return [...this.deviceMaintenanceRecords].sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    );
  }

  public decommissionDevice(
    actor: AuthenticatedUser,
    deviceId: string,
    reason: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveSuperAdminMockOrgDevicesWrite(actor);
    if (liveBlock) {
      return { success: false, error: liveBlock.error };
    }
    if (actor.role !== 'super_admin') {
      return { success: false, error: 'Forbidden: Only TellerBud Platform Administrators can decommission devices.' };
    }
    if (!reason.trim()) {
      return { success: false, error: 'Decommissioning reason is required.' };
    }

    const device = this.devices.find((d) => d.id === deviceId || d.deviceId === deviceId);
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }

    const activeAssignments = this.deviceAssignments.filter(
      (da) => da.deviceId === device.id && da.isActive
    );
    const now = new Date().toISOString();
    activeAssignments.forEach((da) => {
      da.isActive = false;
      da.effectiveTo = now;
      da.updatedAt = now;
      da.updatedBy = actor.uid;
    });

    if (device.status === 'Under Maintenance' || device.currentMaintenanceRecordId) {
      const mntRecord = this.deviceMaintenanceRecords.find(
        (m) =>
          m.id === device.currentMaintenanceRecordId ||
          (m.deviceId === (device.deviceId || device.id) && m.maintenanceStatus === 'In Progress')
      );
      if (mntRecord) {
        mntRecord.maintenanceStatus = 'Completed';
        mntRecord.completionDate = now;
        mntRecord.resolutionNotes = `Device decommissioned while under maintenance: ${reason.trim()}`;
        mntRecord.resultingStatus = 'Decommissioned';
        mntRecord.updatedAt = now;
      }
    }

    const previousStatus = device.status;
    const prevBizId = device.allocatedBusinessId;
    device.status = 'Decommissioned';
    device.decommissionReason = reason.trim();
    device.decommissionedAt = now;
    device.decommissionedBy = actor.fullName || 'TellerBud Admin';
    device.currentMaintenanceRecordId = undefined;
    device.updatedAt = now;
    device.updatedBy = actor.uid;

    this.logAuditEvent({
      businessId: device.allocatedBusinessId || 'PLATFORM',
      eventType: 'Device Decommissioned',
      entityType: 'Device',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId || device.id})`,
      previousValue: `Status: ${previousStatus}`,
      newValue: 'Status: Decommissioned',
      reason: reason.trim(),
      actor,
    });

    if (prevBizId) {
      const bizName = this.getBusinessNameById(prevBizId);
      boNotificationService.addNotification({
        id: `notif-dcm-${Date.now()}`,
        title: `Device Decommissioned: ${device.deviceName}`,
        message: `Device ${device.deviceName} (${device.deviceId || device.id}) has been permanently decommissioned. Reason: ${reason.trim()}`,
        category: 'System',
        priority: 'Important',
        read: false,
        timeAgo: 'Just now',
        rawDate: now.slice(0, 10),
        createdAt: now,
        actionRequired: false,
        actionType: 'View System',
        businessId: prevBizId,
        businessName: bizName,
        relatedReference: device.deviceId || device.id,
        actionUrl: '/business-owner/organization/devices',
      });
    }

    this.saveToStorage();
    return { success: true };
  }

  // ==========================================
  // TELLERBUD ADMIN ALLOCATION
  // ==========================================

  public registerDevice(
    actor: AuthenticatedUser,
    data: {
      deviceName: string;
      deviceType: string;
      serialNumber: string;
      allocatedBusinessId?: string | null;
    }
  ): { success: boolean; error?: string; device?: Device } {
    const liveBlock = refuseLiveSuperAdminMockOrgDevicesWrite(actor);
    if (liveBlock) {
      return { success: false, error: liveBlock.error };
    }
    if (actor.role !== 'super_admin') {
      return { success: false, error: 'Forbidden: Only TellerBud Admin can register devices.' };
    }
    if (!data.deviceName.trim() || !data.serialNumber.trim() || !data.deviceType.trim()) {
      return { success: false, error: 'Device Name, Device Type and Serial Number are required.' };
    }

    const duplicateSN = this.devices.some(
      (d) => d.serialNumber.toLowerCase() === data.serialNumber.trim().toLowerCase()
    );
    if (duplicateSN) {
      return { success: false, error: `Serial Number "${data.serialNumber}" is already registered.` };
    }

    const devCode = sequenceService.nextReference('DEVICE');
    const newDevice: Device = {
      id: devCode,
      deviceId: devCode,
      deviceName: data.deviceName.trim(),
      deviceType: data.deviceType.trim(),
      serialNumber: data.serialNumber.trim(),
      allocatedBusinessId: data.allocatedBusinessId || null,
      status: data.allocatedBusinessId ? 'Assigned' : 'Available',
      registeredAt: new Date().toISOString(),
      registeredBy: actor.fullName || 'TellerBud Admin',
    };

    this.devices.push(newDevice);

    this.logAuditEvent({
      businessId: newDevice.allocatedBusinessId || 'PLATFORM',
      eventType: 'Device Registered',
      entityType: 'Device',
      entityId: newDevice.id,
      affectedName: `${newDevice.deviceName} (${newDevice.deviceId})`,
      previousValue: 'None',
      newValue: `Registered serial ${newDevice.serialNumber}. Allocated to: ${
        newDevice.allocatedBusinessId || 'Platform Inventory'
      }`,
      reason: 'New device terminal cataloged by TellerBud Admin',
      actor,
    });

    this.saveToStorage();
    return { success: true, device: newDevice };
  }

  public allocateDeviceToBusiness(
    actor: AuthenticatedUser,
    deviceId: string,
    businessId: string | null,
    reason?: string
  ): { success: boolean; error?: string } {
    const liveBlock = refuseLiveSuperAdminMockOrgDevicesWrite(actor);
    if (liveBlock) {
      return { success: false, error: liveBlock.error };
    }
    if (actor.role !== 'super_admin') {
      return { success: false, error: 'Forbidden: Only TellerBud Admin can allocate devices to businesses.' };
    }

    const device = this.devices.find((d) => d.id === deviceId);
    if (!device) {
      return { success: false, error: 'Device not found.' };
    }
    if (device.status === 'Decommissioned') {
      return { success: false, error: 'Cannot allocate a decommissioned device.' };
    }
    if (device.status === 'Under Maintenance') {
      return { success: false, error: 'Cannot allocate or reallocate a device currently Under Maintenance. Return device to service first.' };
    }

    const prevBiz = device.allocatedBusinessId || 'Platform Inventory (Unallocated)';
    const newBiz = businessId || 'Platform Inventory (Unallocated)';

    // Close any previous booth/staff assignments
    const activeAss = this.deviceAssignments.find((da) => da.deviceId === device.id && da.isActive);
    if (activeAss) {
      activeAss.isActive = false;
      activeAss.effectiveTo = new Date().toISOString();
    }

    device.allocatedBusinessId = businessId;
    device.status = 'Available';

    this.logAuditEvent({
      businessId: businessId || 'PLATFORM',
      eventType: 'Device Allocated',
      entityType: 'Device',
      entityId: device.id,
      affectedName: `${device.deviceName} (${device.deviceId})`,
      previousValue: `Business: ${prevBiz}`,
      newValue: `Business: ${newBiz}`,
      reason: reason || 'Device allocation updated by TellerBud Admin',
      actor,
    });

    this.saveToStorage();
    return { success: true };
  }

  // ==========================================
  // ORGANIZATION AUDIT TRAIL
  // ==========================================

  public getAuditTrail(actor: AuthenticatedUser | null): OrganizationAuditLog[] {
    if (refuseLiveBaMockOrganizationDirectoryRead(actor)) {
      return [];
    }
    const isSuperAdmin = actor?.role === 'super_admin';
    if (isSuperAdmin) {
      return [...this.auditLogs].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    const businessId = this.getTenantBusinessId(actor);
    return this.auditLogs
      .filter((l) => l.businessId === businessId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getAuditLogs(actor: AuthenticatedUser | null): OrganizationAuditLog[] {
    return this.getAuditTrail(actor);
  }

  public getAllUsers(): OrgUser[] {
    return [...this.users];
  }

  public getAllGlobalDevices(session?: ConfigurationSession): Device[] {
    assertConfigurationReadable(refuseLiveSuperAdminMockOrgDevicesRead(session));
    return [...this.devices];
  }

  public registerGlobalDevice(
    device: Device,
    session?: ConfigurationSession
  ): void {
    assertConfigurationReadable(
      refuseLiveSuperAdminMockOrgDevicesWrite(session)
    );
    this.devices.push(device);
    this.saveToStorage();
  }
}

export const organizationService = new OrganizationService();
