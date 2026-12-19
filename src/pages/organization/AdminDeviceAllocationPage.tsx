import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Plus,
  Search,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowRightLeft,
  XCircle,
  RefreshCw,
  Download,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Eye,
  Wrench,
  RotateCcw,
  Clock,
  Calendar,
  History,
  Info,
  Building2,
  ShieldCheck,
  Check,
  Smartphone,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { organizationService } from '../../services/organizationService';
import { businessService } from '../../services/businessService';
import {
  allocateGlobalDevicesToBusiness,
  createDeviceAllocationIdempotencyKey,
  decommissionGlobalDevice,
  listActiveBusinessesForDeviceAllocation,
  listAllGlobalDevices,
  listGlobalDeviceMaintenanceRecordsPage,
  markGlobalDeviceUnderMaintenance,
  registerGlobalDevice,
  returnGlobalDeviceToService,
} from '../../services/globalDevicesService';
import {
  isDeviceAvailableInGlobalDepot,
  isStaleDeviceStatusError,
  isStaleMaintenanceRecordError,
  isUncertainDeviceAllocationError,
  mapGlobalDevicesError,
} from '../../auth/globalDevices';
import type {
  ActiveBusinessOption,
  AdminDeviceListItem,
  AdminDeviceMaintenanceRecord,
  DeviceMaintenanceReturnOption,
} from '../../types/globalDevices';
import {
  DEVICE_MAINTENANCE_ID_PATTERN,
  DEVICE_MAINTENANCE_RETURN_OPTIONS,
  DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION,
  DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE,
  GLOBAL_MAINTENANCE_REASONS,
  MAX_DEVICE_ALLOCATION_QUANTITY,
  MIN_OTHER_MAINTENANCE_NOTES_LENGTH,
} from '../../types/globalDevices';
import {
  Device,
  DeviceType,
  DeviceStatus,
  MaintenanceReason,
  DeviceMaintenanceRecord,
} from '../../types/organization';
import { getZambiaTodayString } from '../../utils/dateUtils';
import { resolveAllocatedBusinessNames } from '../../services/deviceBusinessNameLookup';

type LiveDeviceView = Device & {
  imei2?: string | null;
  headwindMdmDeviceId?: string | null;
};

function mapLiveDeviceToUi(device: AdminDeviceListItem): LiveDeviceView {
  const prev = device.previousAllocationBeforeMaintenance;
  return {
    id: device.deviceId,
    deviceId: device.deviceId,
    deviceName: device.deviceModel || device.deviceName,
    deviceType: device.deviceType,
    serialNumber: device.imei1,
    imei2: device.imei2,
    headwindMdmDeviceId: device.headwindMdmDeviceId,
    allocatedBusinessId: device.allocatedBusinessId,
    status: (device.status as DeviceStatus) || 'Available',
    registeredAt: device.registeredAt || '',
    registeredBy: device.registeredByAdminId || '',
    updatedAt: device.updatedAt || undefined,
    currentMaintenanceRecordId:
      device.currentMaintenanceRecordId || undefined,
    maintenanceReason: device.maintenanceReason || undefined,
    maintenanceNotes: device.maintenanceNotes || undefined,
    maintenanceStartDate: device.maintenanceStartDate || undefined,
    expectedReturnDate: device.expectedReturnDate,
    previousAllocationBeforeMaintenance: prev
      ? {
          businessId: prev.businessId,
          storeId: prev.storeId,
          storeName: prev.storeName || undefined,
          boothId: prev.boothId,
          boothName: prev.boothName || undefined,
          staffUserId: prev.staffId,
          staffName: prev.staffName || undefined,
        }
      : undefined,
    decommissionReason: device.decommissionReason || undefined,
    decommissionedAt: device.decommissionedAt || undefined,
    decommissionedByAdminId: device.decommissionedByAdminId || undefined,
  };
}

const MAINTENANCE_REASONS: MaintenanceReason[] = [
  ...GLOBAL_MAINTENANCE_REASONS,
];

export const AdminDeviceAllocationPage: React.FC = () => {
  const { currentUser } = useAuth();
  const liveSuperAdmin =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.role || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const liveDevicesRequestIdRef = useRef(0);
  const liveBusinessesRequestIdRef = useRef(0);

  const [devices, setDevices] = useState<Device[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | DeviceStatus>('All');
  const [businessFilter, setBusinessFilter] = useState<string>('All');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const [devicesHaveLoaded, setDevicesHaveLoaded] = useState(false);
  const [devicesLoadError, setDevicesLoadError] = useState<string | null>(null);
  const [refreshFailedAfterWrite, setRefreshFailedAfterWrite] = useState(false);
  const [isRetryRefreshingDevices, setIsRetryRefreshingDevices] =
    useState(false);

  const [activeBusinesses, setActiveBusinesses] = useState<
    ActiveBusinessOption[]
  >([]);
  const [isLoadingBusinesses, setIsLoadingBusinesses] = useState(false);
  const [businessesLoadError, setBusinessesLoadError] = useState<string | null>(
    null
  );
  const allocationBusinessesSessionRef = useRef(sessionKey);
  const [allocatedBusinessNames, setAllocatedBusinessNames] = useState<
    Record<string, string | null>
  >({});
  const businessNameLookupIdRef = useRef(0);

  // Pagination state (default: 10 rows per page)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  // Export menu
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const todayStr = getZambiaTodayString() || new Date().toISOString().split('T')[0];

  // Modals
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    deviceName: '',
    deviceType: 'POS Terminal' as DeviceType,
    serialNumber: '',
    businessId: 'UNALLOCATED',
    imei1: '',
    imei2: '',
    headwindMdmDeviceId: '',
  });
  const [registerFormError, setRegisterFormError] = useState<string | null>(
    null
  );
  const [isSubmittingRegister, setIsSubmittingRegister] = useState(false);
  const [nextGeneratedDevId, setNextGeneratedDevId] = useState('');

  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [targetBusinessId, setTargetBusinessId] = useState('UNALLOCATED');
  const [allocationReason, setAllocationReason] = useState('');
  const [isSubmittingAllocation, setIsSubmittingAllocation] = useState(false);
  const [allocateQuantity, setAllocateQuantity] = useState(1);
  const [allocateFormError, setAllocateFormError] = useState<string | null>(
    null
  );
  const [allocationIdempotencyKey, setAllocationIdempotencyKey] = useState('');
  const [allocationUncertain, setAllocationUncertain] = useState(false);

  // Maintenance Modals
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [selectedDeviceForMaintenance, setSelectedDeviceForMaintenance] = useState<Device | null>(null);
  const [maintenanceExpectedStatus, setMaintenanceExpectedStatus] =
    useState('');
  const [maintenanceReason, setMaintenanceReason] = useState<MaintenanceReason | string>('Hardware Fault');
  const [maintenanceNotes, setMaintenanceNotes] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [maintenanceFormError, setMaintenanceFormError] = useState<
    string | null
  >(null);
  const [maintenanceStaleNotice, setMaintenanceStaleNotice] = useState<
    string | null
  >(null);
  const [isSubmittingMaintenance, setIsSubmittingMaintenance] = useState(false);

  // Return to Service Modal
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [selectedDeviceForReturn, setSelectedDeviceForReturn] = useState<Device | null>(null);
  const [expectedMaintenanceRecordId, setExpectedMaintenanceRecordId] =
    useState('');
  const [returnResolutionNotes, setReturnResolutionNotes] = useState('');
  const [returnOption, setReturnOption] =
    useState<DeviceMaintenanceReturnOption>(
      DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
    );
  const [returnFormError, setReturnFormError] = useState<string | null>(null);
  const [returnStaleNotice, setReturnStaleNotice] = useState<string | null>(
    null
  );
  const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);

  // Decommission Modal
  const [showDecommissionModal, setShowDecommissionModal] = useState(false);
  const [selectedDeviceForDecommission, setSelectedDeviceForDecommission] = useState<Device | null>(null);
  const [decommissionExpectedStatus, setDecommissionExpectedStatus] =
    useState('');
  const [decommissionReason, setDecommissionReason] = useState('');
  const [decommissionFormError, setDecommissionFormError] = useState<
    string | null
  >(null);
  const [decommissionStaleNotice, setDecommissionStaleNotice] = useState<
    string | null
  >(null);
  const [isDecommissioning, setIsDecommissioning] = useState(false);

  // View Details & Maintenance History Modal
  const [viewingDevice, setViewingDevice] = useState<Device | null>(null);
  const [viewingDeviceHistory, setViewingDeviceHistory] = useState<DeviceMaintenanceRecord[]>([]);
  const [liveHistoryRecords, setLiveHistoryRecords] = useState<
    AdminDeviceMaintenanceRecord[]
  >([]);
  const [liveHistoryLoading, setLiveHistoryLoading] = useState(false);
  const [liveHistoryError, setLiveHistoryError] = useState<string | null>(null);
  const [liveHistoryNextPageToken, setLiveHistoryNextPageToken] = useState<
    string | null
  >(null);
  const [liveHistoryPageIndex, setLiveHistoryPageIndex] = useState(0);
  const historyRequestIdRef = useRef(0);
  const viewingDeviceIdRef = useRef<string | null>(null);
  const liveHistoryTokensRef = useRef<Array<string | null>>([null]);
  const liveHistoryRetryRef = useRef<{
    deviceId: string;
    pageIndex: number;
    pageToken: string | null;
  } | null>(null);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const hasAdminPermission =
    currentUser?.role === 'super_admin' ||
    currentUser?.role === 'business_admin';

  const isProcessingAction =
    isSubmittingAllocation ||
    isSubmittingMaintenance ||
    isSubmittingReturn ||
    isDecommissioning ||
    isSubmittingRegister;

  const loadLiveDevices = useCallback(async (quiet = false) => {
    const requestId = ++liveDevicesRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === liveDevicesRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    if (!quiet) {
      setIsLoadingDevices(true);
      setDevicesHaveLoaded(false);
      setDevicesLoadError(null);
    }
    try {
      const rows = await listAllGlobalDevices();
      if (!isCurrent()) return false;
      setDevices(rows.map(mapLiveDeviceToUi));
      setDevicesHaveLoaded(true);
      setDevicesLoadError(null);
      setRefreshFailedAfterWrite(false);
      return true;
    } catch (err) {
      if (!quiet && isCurrent()) {
        setDevicesLoadError(mapGlobalDevicesError(err).message);
      }
      return false;
    } finally {
      if (!quiet && isCurrent()) setIsLoadingDevices(false);
    }
  }, []);

  const loadLiveActiveBusinesses = useCallback(async () => {
    const requestId = ++liveBusinessesRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === liveBusinessesRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    if (allocationBusinessesSessionRef.current !== keyAtStart) {
      allocationBusinessesSessionRef.current = keyAtStart;
      setActiveBusinesses([]);
      setTargetBusinessId('');
    }
    setIsLoadingBusinesses(true);
    setBusinessesLoadError(null);
    try {
      const rows = await listActiveBusinessesForDeviceAllocation();
      if (!isCurrent()) return;
      setActiveBusinesses(rows);
      setBusinessesLoadError(null);
      setTargetBusinessId((current) => {
        if (current && rows.some((row) => row.businessId === current)) {
          return current;
        }
        return rows[0]?.businessId || '';
      });
    } catch (err) {
      if (!isCurrent()) return;
      setActiveBusinesses([]);
      setTargetBusinessId('');
      const message =
        err &&
        typeof err === 'object' &&
        'message' in err &&
        typeof (err as { message: unknown }).message === 'string' &&
        (err as { message: string }).message.trim() !== ''
          ? (err as { message: string }).message
          : 'Unable to load Active Businesses.';
      setBusinessesLoadError(message);
    } finally {
      if (isCurrent()) setIsLoadingBusinesses(false);
    }
  }, []);

  const loadMockData = useCallback(() => {
    setDevices(organizationService.getAllGlobalDevices(currentUser));
    setDevicesLoadError(null);
    setIsLoadingDevices(false);
  }, [currentUser]);

  useEffect(() => {
    if (liveSuperAdmin) {
      void loadLiveDevices();
      void loadLiveActiveBusinesses();
      return;
    }
    loadMockData();
    const unsubscribe = organizationService.subscribe(() => {
      loadMockData();
    });
    return () => unsubscribe();
  }, [
    liveSuperAdmin,
    sessionKey,
    loadLiveDevices,
    loadLiveActiveBusinesses,
    loadMockData,
  ]);

  const loadData = () => {
    if (liveSuperAdmin) {
      void loadLiveDevices();
      return;
    }
    loadMockData();
  };

  // Close export dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Registered Businesses — live Active TB-BIZ from the Business Directory when Super Admin Firebase
  const registeredBusinesses = useMemo(() => {
    if (liveSuperAdmin) {
      return activeBusinesses.map((b) => ({
        id: b.businessId,
        name: b.businessName,
      }));
    }
    const fromBizService = businessService.getBusinesses();
    if (fromBizService && fromBizService.length > 0) {
      return fromBizService.map((b) => ({
        id: b.id,
        name: b.name,
      }));
    }
    return [
      { id: 'TB-BIZ-000001', name: 'Lusaka Central Express Agency' },
      { id: 'TB-BIZ-000002', name: 'Kabwata Market Agency' },
      { id: 'TB-BIZ-000003', name: 'Copperbelt Financial Services' },
      { id: 'TB-BIZ-000004', name: 'Copperbelt Liquidity Hub' },
      { id: 'TB-BIZ-000005', name: 'Livingstone Victoria Falls Agency' },
      { id: 'TB-BIZ-000006', name: 'Chipata Eastern Gateway' },
      { id: 'TB-BIZ-000007', name: 'Ndola Broadway Financial Branch' },
      { id: 'TB-BIZ-000008', name: 'Solwezi Mining District Agency' },
    ];
  }, [liveSuperAdmin, activeBusinesses]);

  useEffect(() => {
    if (!liveSuperAdmin) {
      setAllocatedBusinessNames({});
      return;
    }
    const requestId = ++businessNameLookupIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === businessNameLookupIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    setAllocatedBusinessNames({});
    const ids = devices.map((device) => device.allocatedBusinessId);
    void resolveAllocatedBusinessNames(ids, isCurrent)
      .then((names) => {
        if (!isCurrent()) return;
        setAllocatedBusinessNames(names);
      })
      .catch(() => {
        if (!isCurrent()) return;
        setAllocatedBusinessNames({});
      });
    return () => {
      businessNameLookupIdRef.current += 1;
    };
  }, [devices, liveSuperAdmin, sessionKey]);

  const getBusinessName = (bizId: string | null | undefined) => {
    if (!bizId || bizId === 'UNALLOCATED') return null;
    if (liveSuperAdmin) {
      const confirmed = allocatedBusinessNames[bizId];
      return confirmed || bizId;
    }
    const found = registeredBusinesses.find((b) => b.id === bizId);
    return found ? found.name : bizId;
  };

  // KPIs — Global depot Available only when status Available and unallocated
  const totalDevices = devices.length;
  const allocatedCount = devices.filter((d) => {
    const allocated =
      Boolean(d.allocatedBusinessId) && d.allocatedBusinessId !== 'UNALLOCATED';
    if (!allocated) return false;
    if (liveSuperAdmin) {
      return (
        d.status === 'Available' ||
        d.status === 'Assigned' ||
        d.status === 'Unmapped' ||
        d.status === 'Inactive'
      );
    }
    return d.status !== 'Decommissioned' && d.status !== 'Under Maintenance';
  }).length;
  const showKpiPlaceholder = liveSuperAdmin && !devicesHaveLoaded;
  const depotCount = devices.filter((d) =>
    liveSuperAdmin
      ? isDeviceAvailableInGlobalDepot(d)
      : (!d.allocatedBusinessId || d.allocatedBusinessId === 'UNALLOCATED') &&
        d.status !== 'Decommissioned' &&
        d.status !== 'Under Maintenance'
  ).length;
  const maintenanceCount = devices.filter((d) => d.status === 'Under Maintenance').length;
  const decommissionedCount = devices.filter((d) => d.status === 'Decommissioned').length;

  const hasActiveFilters = searchQuery.trim() !== '' || statusFilter !== 'All' || businessFilter !== 'All';

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('All');
    setBusinessFilter('All');
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    setFeedback(null);
    if (liveSuperAdmin) {
      void (async () => {
        await loadLiveDevices();
        await loadLiveActiveBusinesses();
        setIsRefreshing(false);
      })();
      return;
    }
    loadData();
    setTimeout(() => {
      setIsRefreshing(false);
    }, 400);
  };

  const handleRetryDevicesRefresh = async () => {
    if (!liveSuperAdmin || isRetryRefreshingDevices) return;
    setIsRetryRefreshingDevices(true);
    try {
      const ok = await loadLiveDevices(true);
      if (ok) {
        setRefreshFailedAfterWrite(false);
        setFeedback({
          type: 'success',
          message: 'Device registry refreshed.',
        });
      } else {
        setFeedback({
          type: 'error',
          message:
            'Refresh failed. Retry refresh without repeating the write.',
        });
      }
    } finally {
      setIsRetryRefreshingDevices(false);
    }
  };

  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      // 1. Status Filter
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;

      // 2. Business Allocation Filter
      if (businessFilter !== 'All') {
        if (businessFilter === 'UNALLOCATED') {
          if (d.allocatedBusinessId && d.allocatedBusinessId !== 'UNALLOCATED') return false;
        } else {
          if (d.allocatedBusinessId !== businessFilter) return false;
        }
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const bizName = (getBusinessName(d.allocatedBusinessId) || '').toLowerCase();
        const bizId = (d.allocatedBusinessId || '').toLowerCase();
        const devName = (d.deviceName || '').toLowerCase();
        const devId = (d.deviceId || d.id || '').toLowerCase();
        const devType = (d.deviceType || '').toLowerCase();
        const serial = (d.serialNumber || '').toLowerCase();
        const mntReason = (d.maintenanceReason || '').toLowerCase();

        const match =
          devName.includes(q) ||
          devId.includes(q) ||
          devType.includes(q) ||
          serial.includes(q) ||
          bizName.includes(q) ||
          bizId.includes(q) ||
          mntReason.includes(q);

        if (!match) return false;
      }

      return true;
    });
  }, [devices, statusFilter, businessFilter, searchQuery, registeredBusinesses]);

  // Derived Pagination
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / rowsPerPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * rowsPerPage;
  const paginatedDevices = useMemo(() => {
    return filteredDevices.slice(startIndex, startIndex + rowsPerPage);
  }, [filteredDevices, startIndex, rowsPerPage]);
  const startItem = filteredDevices.length === 0 ? 0 : startIndex + 1;
  const endItem = Math.min(startIndex + rowsPerPage, filteredDevices.length);

  // Export handlers
  const prepareExportData = () => {
    return filteredDevices.map((d) => {
      const bizName = getBusinessName(d.allocatedBusinessId);
      // Live SA uses globalDevices callables — never seed export from mock org devices.
      const mntHistory = liveSuperAdmin
        ? []
        : organizationService.getDeviceMaintenanceHistory(d.id, currentUser);
      const latestMnt = mntHistory[0];
      return {
        'Device': d.deviceName,
        'Device ID': d.deviceId || d.id,
        'Device Type': d.deviceType,
        'Serial Number': d.serialNumber,
        'Allocated Business': bizName || 'Central Depot Inventory',
        'Business ID': d.allocatedBusinessId && d.allocatedBusinessId !== 'UNALLOCATED' ? d.allocatedBusinessId : '—',
        'Device Status': d.status,
        'Maintenance Status': d.status === 'Under Maintenance' ? 'In Progress' : (latestMnt ? 'Completed' : 'None'),
        'Maintenance Reason': (d.maintenanceReason === 'Hardware Fault' ? 'Device Fault' : d.maintenanceReason) || (latestMnt?.reason === 'Hardware Fault' ? 'Device Fault' : latestMnt?.reason) || '—',
        'Expected Return Date': d.expectedReturnDate || latestMnt?.expectedReturnDate || '—',
        'Resolution Notes': latestMnt?.resolutionNotes || '—',
      };
    });
  };

  const handleExportCSV = () => {
    setShowExportMenu(false);
    const data = prepareExportData();
    if (data.length === 0) return;

    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map((row) =>
        headers
          .map((header) => {
            const val = (row as Record<string, string | number>)[header];
            const escaped = String(val ?? '').replace(/"/g, '""');
            return `"${escaped}"`;
          })
          .join(',')
      ),
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvRows.join('\n'));
    const link = document.createElement('a');
    link.setAttribute('href', csvContent);
    link.setAttribute('download', `TellerBud_Device_Allocation_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcel = () => {
    setShowExportMenu(false);
    const data = prepareExportData();
    if (data.length === 0) return;

    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [
      { wch: 28 }, // Device
      { wch: 18 }, // Device ID
      { wch: 20 }, // Device Type
      { wch: 22 }, // Serial Number
      { wch: 32 }, // Allocated Business
      { wch: 18 }, // Business ID
      { wch: 18 }, // Device Status
      { wch: 18 }, // Maintenance Status
      { wch: 24 }, // Maintenance Reason
      { wch: 20 }, // Expected Return Date
      { wch: 36 }, // Resolution Notes
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Device Allocation');
    XLSX.writeFile(wb, `TellerBud_Device_Allocation_${todayStr}.xlsx`);
  };

  // Open Enroll modal
  const openEnrollModal = () => {
    const nextSeq = devices.length + 1;
    const previewId = `TB-DEV-${String(nextSeq).padStart(6, '0')}`;
    setNextGeneratedDevId(previewId);
    setRegisterFormError(null);
    setRegisterForm({
      deviceName: '',
      deviceType: 'POS Terminal',
      serialNumber: '',
      businessId: 'UNALLOCATED',
      imei1: '',
      imei2: '',
      headwindMdmDeviceId: '',
    });
    setShowRegisterModal(true);
  };

  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRegister) return;
    setFeedback(null);
    setRegisterFormError(null);

    if (liveSuperAdmin) {
      setIsSubmittingRegister(true);
      try {
        const { device } = await registerGlobalDevice({
          deviceModel: registerForm.deviceName,
          deviceType: registerForm.deviceType,
          imei1: registerForm.imei1,
          imei2: registerForm.imei2 || null,
          headwindMdmDeviceId: registerForm.headwindMdmDeviceId || null,
        });
        setDevices((prev) => {
          const mapped = mapLiveDeviceToUi(device);
          const without = prev.filter((d) => d.id !== mapped.id);
          return [mapped, ...without];
        });
        setShowRegisterModal(false);
        setFeedback({
          type: 'success',
          message: `Device registered. TellerBud Device ID ${device.deviceId}.`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device registered (${device.deviceId}), but registry refresh failed. Retry refresh without registering again.`,
          });
        }
      } catch (err) {
        const mapped = mapGlobalDevicesError(err);
        setRegisterFormError(mapped.message);
        if (mapped.kind === 'already_exists') {
          setFeedback({ type: 'error', message: mapped.message });
        }
      } finally {
        setIsSubmittingRegister(false);
      }
      return;
    }

    const dupSerial = devices.some(
      (d) =>
        d.serialNumber.trim().toLowerCase() ===
        registerForm.serialNumber.trim().toLowerCase()
    );
    if (dupSerial) {
      setFeedback({
        type: 'error',
        message: `Serial Number "${registerForm.serialNumber}" is already enrolled on the platform.`,
      });
      return;
    }

    const assignedBiz =
      registerForm.businessId === 'UNALLOCATED' ? null : registerForm.businessId;
    const user =
      currentUser ||
      ({
        uid: 'ADM-001',
        fullName: 'Sililo Lubinda (Admin)',
        role: 'super_admin',
      } as any);
    const res = organizationService.registerDevice(user, {
      deviceName: registerForm.deviceName.trim(),
      deviceType: registerForm.deviceType,
      serialNumber: registerForm.serialNumber.trim(),
      allocatedBusinessId: assignedBiz,
    });

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to enroll device.',
      });
      return;
    }

    loadData();
    const enrolledDevId = res.device?.deviceId || res.device?.id;
    setFeedback({
      type: 'success',
      message: `Device ${registerForm.deviceName} enrolled successfully with ID ${enrolledDevId}.`,
    });
    setShowRegisterModal(false);
  };

  // Open Reallocate / Allocate modal (mock per-device) or live quantity allocate
  const openAllocate = (dev?: Device) => {
    setSelectedDevice(dev || null);
    setAllocateFormError(null);
    setAllocationUncertain(false);
    if (liveSuperAdmin) {
      setTargetBusinessId(activeBusinesses[0]?.businessId || '');
      setAllocateQuantity(1);
      setAllocationIdempotencyKey(createDeviceAllocationIdempotencyKey());
      setAllocationReason('');
      setShowAllocateModal(true);
      void loadLiveActiveBusinesses();
      return;
    }
    if (!dev) return;
    setTargetBusinessId(dev.allocatedBusinessId || 'UNALLOCATED');
    setAllocationReason('');
    setShowAllocateModal(true);
  };

  const handleConfirmAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAllocation) return;
    setFeedback(null);
    setAllocateFormError(null);

    if (liveSuperAdmin) {
      if (!targetBusinessId) {
        setAllocateFormError('Select an Active Business.');
        return;
      }
      if (
        !Number.isSafeInteger(allocateQuantity) ||
        allocateQuantity < 1 ||
        allocateQuantity > MAX_DEVICE_ALLOCATION_QUANTITY
      ) {
        setAllocateFormError(
          `Quantity must be 1–${MAX_DEVICE_ALLOCATION_QUANTITY}.`
        );
        return;
      }
      if (allocateQuantity > depotCount) {
        setAllocateFormError(
          `Not enough Available devices in the Global Device Repository (need ${allocateQuantity}, found ${depotCount}).`
        );
        return;
      }

      const key =
        allocationIdempotencyKey || createDeviceAllocationIdempotencyKey();
      if (!allocationIdempotencyKey) setAllocationIdempotencyKey(key);

      setIsSubmittingAllocation(true);
      try {
        const receipt = await allocateGlobalDevicesToBusiness({
          businessId: targetBusinessId,
          quantity: allocateQuantity,
          idempotencyKey: key,
        });
        setAllocationUncertain(false);
        setShowAllocateModal(false);
        const bizName =
          getBusinessName(receipt.businessId) || receipt.businessId;
        const retryNote = receipt.created
          ? ''
          : ' Allocation already matched this request.';
        setFeedback({
          type: 'success',
          message: `Allocated ${receipt.quantity} device(s) to ${bizName}. Device IDs: ${receipt.deviceIds.join(', ')}.${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Allocated ${receipt.quantity} device(s) (${receipt.deviceIds.join(', ')}), but registry refresh failed. Retry refresh without allocating again.`,
          });
        }
      } catch (err) {
        const mapped = mapGlobalDevicesError(err);
        if (isUncertainDeviceAllocationError(mapped)) {
          setAllocationUncertain(true);
          setAllocateFormError(
            `${mapped.message} Keep this dialog open and retry with the same request — the same idempotency key will be reused.`
          );
        } else if (
          mapped.kind === 'failed_precondition' &&
          (mapped.details?.reason === 'insufficient_available_devices' ||
            mapped.message.toLowerCase().includes('not enough'))
        ) {
          const need = mapped.details?.required ?? allocateQuantity;
          const have = mapped.details?.available ?? depotCount;
          setAllocateFormError(
            mapped.message ||
              `Not enough Available devices in the Global Device Repository (need ${need}, found ${have}).`
          );
          void loadLiveDevices(true);
        } else {
          setAllocateFormError(mapped.message);
        }
      } finally {
        setIsSubmittingAllocation(false);
      }
      return;
    }

    if (!selectedDevice) return;
    setIsSubmittingAllocation(true);

    const bId = targetBusinessId === 'UNALLOCATED' ? null : targetBusinessId;
    const user =
      currentUser ||
      ({
        uid: 'ADM-001',
        fullName: 'Sililo Lubinda (Admin)',
        role: 'super_admin',
      } as any);

    const res = organizationService.allocateDeviceToBusiness(
      user,
      selectedDevice.id,
      bId,
      allocationReason.trim() || 'Device allocation updated by TellerBud Admin'
    );

    setIsSubmittingAllocation(false);

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to allocate device.',
      });
      return;
    }

    loadData();
    const bName = bId ? getBusinessName(bId) : 'Central Depot Inventory';
    setFeedback({
      type: 'success',
      message: `Device ${selectedDevice.deviceName} (${selectedDevice.deviceId || selectedDevice.id}) allocated to ${bName}.`,
    });
    setShowAllocateModal(false);
  };

  const applyLiveDeviceRow = (device: AdminDeviceListItem) => {
    const mapped = mapLiveDeviceToUi(device);
    setDevices((prev) => {
      const without = prev.filter((d) => d.id !== mapped.id);
      return [mapped, ...without];
    });
    return mapped;
  };

  const reloadLiveDeviceById = async (
    deviceId: string
  ): Promise<Device | null> => {
    try {
      const rows = await listAllGlobalDevices();
      const found = rows.find((d) => d.deviceId === deviceId) || null;
      if (!found) {
        await loadLiveDevices(true);
        return null;
      }
      setDevices(rows.map(mapLiveDeviceToUi));
      return mapLiveDeviceToUi(found);
    } catch {
      return null;
    }
  };

  // Open Mark Under Maintenance Modal
  const openMaintenanceModal = (dev: Device) => {
    setSelectedDeviceForMaintenance(dev);
    setMaintenanceExpectedStatus(dev.status);
    setMaintenanceReason('Hardware Fault');
    setMaintenanceNotes('');
    setExpectedReturnDate('');
    setMaintenanceFormError(null);
    setMaintenanceStaleNotice(null);
    setShowMaintenanceModal(true);
  };

  const handleConfirmMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeviceForMaintenance || isSubmittingMaintenance) return;
    setFeedback(null);
    setMaintenanceFormError(null);

    if (
      maintenanceReason === 'Other' &&
      (!maintenanceNotes ||
        maintenanceNotes.trim().length < MIN_OTHER_MAINTENANCE_NOTES_LENGTH)
    ) {
      const msg = `Maintenance notes (minimum ${MIN_OTHER_MAINTENANCE_NOTES_LENGTH} characters) are mandatory when reason is "Other".`;
      setMaintenanceFormError(msg);
      setFeedback({ type: 'error', message: msg });
      return;
    }

    if (liveSuperAdmin) {
      const expectedStatus =
        maintenanceExpectedStatus || selectedDeviceForMaintenance.status;
      if (
        !(
          DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE as readonly string[]
        ).includes(expectedStatus)
      ) {
        setMaintenanceFormError(
          `Status "${expectedStatus}" cannot enter maintenance. Refresh and review the device.`
        );
        return;
      }
      setIsSubmittingMaintenance(true);
      try {
        const receipt = await markGlobalDeviceUnderMaintenance({
          deviceId:
            selectedDeviceForMaintenance.deviceId ||
            selectedDeviceForMaintenance.id,
          reason: maintenanceReason,
          notes: maintenanceNotes.trim() || null,
          expectedReturnDate: expectedReturnDate.trim() || null,
          expectedStatus,
        });
        applyLiveDeviceRow(receipt.device);
        setShowMaintenanceModal(false);
        setMaintenanceStaleNotice(null);
        const retryNote = receipt.created
          ? ''
          : ' Maintenance already matched this request.';
        setFeedback({
          type: 'success',
          message: `Device ${receipt.device.deviceId} is now Under Maintenance (${receipt.maintenanceRecordId}).${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} marked Under Maintenance, but registry refresh failed. Retry refresh without marking again.`,
          });
        }
      } catch (err) {
        const mapped = mapGlobalDevicesError(err);
        if (isStaleDeviceStatusError(mapped)) {
          const refreshed = await reloadLiveDeviceById(
            selectedDeviceForMaintenance.deviceId ||
              selectedDeviceForMaintenance.id
          );
          if (refreshed) {
            setSelectedDeviceForMaintenance(refreshed);
            setMaintenanceExpectedStatus(refreshed.status);
            const notice = `Device status changed to ${refreshed.status}. Review the current row before retrying.`;
            setMaintenanceStaleNotice(notice);
            setMaintenanceFormError(notice);
          } else {
            setRefreshFailedAfterWrite(true);
            setMaintenanceFormError(
              `${mapped.message} Reload failed — use Retry refresh, then review before retrying.`
            );
          }
        } else {
          setMaintenanceFormError(mapped.message);
        }
      } finally {
        setIsSubmittingMaintenance(false);
      }
      return;
    }

    setIsSubmittingMaintenance(true);
    const user =
      currentUser ||
      ({
        uid: 'ADM-001',
        fullName: 'Sililo Lubinda (Admin)',
        role: 'super_admin',
      } as any);

    const res = organizationService.markDeviceUnderMaintenance(user, {
      deviceId: selectedDeviceForMaintenance.id,
      reason: maintenanceReason,
      notes: maintenanceNotes.trim() || undefined,
      expectedReturnDate: expectedReturnDate.trim() || undefined,
    });

    setIsSubmittingMaintenance(false);

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to place device under maintenance.',
      });
      return;
    }

    loadData();
    setFeedback({
      type: 'success',
      message: `Device ${selectedDeviceForMaintenance.deviceName} (${selectedDeviceForMaintenance.deviceId || selectedDeviceForMaintenance.id}) is now Under Maintenance.`,
    });
    setShowMaintenanceModal(false);
  };

  // Open Return to Service Modal
  const openReturnModal = (dev: Device) => {
    setSelectedDeviceForReturn(dev);
    setReturnResolutionNotes('');
    setReturnFormError(null);
    setReturnStaleNotice(null);
    const mntId = (dev.currentMaintenanceRecordId || '').trim();
    setExpectedMaintenanceRecordId(mntId);
    const hasPreviousBiz = Boolean(
      dev.previousAllocationBeforeMaintenance?.businessId
    );
    setReturnOption(
      hasPreviousBiz
        ? DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
        : DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
    );
    setShowReturnModal(true);
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeviceForReturn || isSubmittingReturn) return;
    setFeedback(null);
    setReturnFormError(null);

    if (!returnResolutionNotes.trim()) {
      const msg = 'Resolution or work completed notes are required.';
      setReturnFormError(msg);
      setFeedback({ type: 'error', message: msg });
      return;
    }

    if (liveSuperAdmin) {
      if (!DEVICE_MAINTENANCE_ID_PATTERN.test(expectedMaintenanceRecordId)) {
        setReturnFormError(
          'Missing expected maintenance record ID. Refresh the registry and reopen Return to Service.'
        );
        return;
      }
      setIsSubmittingReturn(true);
      try {
        const receipt = await returnGlobalDeviceToService({
          deviceId:
            selectedDeviceForReturn.deviceId || selectedDeviceForReturn.id,
          resolutionNotes: returnResolutionNotes.trim(),
          returnOption,
          expectedMaintenanceRecordId,
        });
        applyLiveDeviceRow(receipt.device);
        setShowReturnModal(false);
        setReturnStaleNotice(null);
        const destLabel =
          returnOption ===
          DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
            ? 'Previous Business Inventory'
            : 'Global Depot';
        const retryNote = receipt.created
          ? ''
          : ' Return already matched this request.';
        setFeedback({
          type: 'success',
          message: `Device ${receipt.device.deviceId} returned to service (${destLabel} · ${receipt.resultingStatus}).${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} returned to service, but registry refresh failed. Retry refresh without returning again.`,
          });
        }
      } catch (err) {
        const mapped = mapGlobalDevicesError(err);
        if (
          isStaleMaintenanceRecordError(mapped) ||
          isStaleDeviceStatusError(mapped)
        ) {
          const refreshed = await reloadLiveDeviceById(
            selectedDeviceForReturn.deviceId || selectedDeviceForReturn.id
          );
          if (refreshed) {
            setSelectedDeviceForReturn(refreshed);
            setExpectedMaintenanceRecordId(
              (refreshed.currentMaintenanceRecordId || '').trim()
            );
            const hasPreviousBiz = Boolean(
              refreshed.previousAllocationBeforeMaintenance?.businessId
            );
            setReturnOption(
              hasPreviousBiz
                ? DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
                : DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
            );
            const notice = `Maintenance state changed (status ${refreshed.status}${
              refreshed.currentMaintenanceRecordId
                ? ` · ${refreshed.currentMaintenanceRecordId}`
                : ''
            }). Review the saved details before retrying.`;
            setReturnStaleNotice(notice);
            setReturnFormError(notice);
          } else {
            setRefreshFailedAfterWrite(true);
            setReturnFormError(
              `${mapped.message} Reload failed — use Retry refresh, then review before retrying.`
            );
          }
        } else {
          setReturnFormError(mapped.message);
        }
      } finally {
        setIsSubmittingReturn(false);
      }
      return;
    }

    setIsSubmittingReturn(true);
    const user =
      currentUser ||
      ({
        uid: 'ADM-001',
        fullName: 'Sililo Lubinda (Admin)',
        role: 'super_admin',
      } as any);

    const res = organizationService.returnDeviceToService(user, {
      deviceId: selectedDeviceForReturn.id,
      resolutionNotes: returnResolutionNotes.trim(),
      returnOption,
    });

    setIsSubmittingReturn(false);

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to return device to service.',
      });
      return;
    }

    loadData();
    setFeedback({
      type: 'success',
      message: `Device ${selectedDeviceForReturn.deviceName} returned to service (${
        returnOption === 'RESTORE_PREVIOUS'
          ? 'Restored Previous Allocation'
          : 'Central Depot Inventory'
      }).`,
    });
    setShowReturnModal(false);
  };

  const closeViewDetails = () => {
    historyRequestIdRef.current += 1;
    viewingDeviceIdRef.current = null;
    liveHistoryRetryRef.current = null;
    setViewingDevice(null);
    setViewingDeviceHistory([]);
    setLiveHistoryRecords([]);
    setLiveHistoryLoading(false);
    setLiveHistoryError(null);
    setLiveHistoryNextPageToken(null);
    setLiveHistoryPageIndex(0);
  };

  const loadLiveMaintenanceHistory = async (input: {
    deviceId: string;
    pageIndex: number;
    pageToken: string | null;
    requestId: number;
    sessionAtStart: string;
  }) => {
    setLiveHistoryLoading(true);
    setLiveHistoryError(null);
    setLiveHistoryRecords([]);
    liveHistoryRetryRef.current = {
      deviceId: input.deviceId,
      pageIndex: input.pageIndex,
      pageToken: input.pageToken,
    };
    const isCurrent = () =>
      input.requestId === historyRequestIdRef.current &&
      viewingDeviceIdRef.current === input.deviceId &&
      sessionKeyRef.current === input.sessionAtStart;
    try {
      const page = await listGlobalDeviceMaintenanceRecordsPage({
        deviceId: input.deviceId,
        ...(input.pageToken ? { pageToken: input.pageToken } : {}),
      });
      if (!isCurrent()) return;
      setLiveHistoryRecords(page.records);
      setLiveHistoryNextPageToken(page.nextPageToken);
      setLiveHistoryPageIndex(input.pageIndex);
      setLiveHistoryLoading(false);
      liveHistoryRetryRef.current = null;
    } catch (err) {
      if (!isCurrent()) return;
      setLiveHistoryRecords([]);
      setLiveHistoryNextPageToken(null);
      setLiveHistoryError(mapGlobalDevicesError(err).message);
      setLiveHistoryLoading(false);
    }
  };

  useEffect(() => {
    historyRequestIdRef.current += 1;
    viewingDeviceIdRef.current = null;
    liveHistoryRetryRef.current = null;
    setViewingDevice(null);
    setViewingDeviceHistory([]);
    setLiveHistoryRecords([]);
    setLiveHistoryLoading(false);
    setLiveHistoryError(null);
    setLiveHistoryNextPageToken(null);
    setLiveHistoryPageIndex(0);
  }, [sessionKey]);

  // Open View Details & Maintenance History
  const openViewDetails = (dev: Device) => {
    const deviceId = dev.deviceId || dev.id;
    historyRequestIdRef.current += 1;
    viewingDeviceIdRef.current = deviceId;
    setViewingDevice(dev);
    setViewingDeviceHistory([]);
    setLiveHistoryRecords([]);
    setLiveHistoryError(null);
    setLiveHistoryNextPageToken(null);
    setLiveHistoryPageIndex(0);
    liveHistoryTokensRef.current = [null];
    if (!liveSuperAdmin) {
      setLiveHistoryLoading(false);
      setViewingDeviceHistory(
        organizationService.getDeviceMaintenanceHistory(dev.id, currentUser)
      );
      return;
    }
    setLiveHistoryLoading(true);
    void loadLiveMaintenanceHistory({
      deviceId,
      pageIndex: 0,
      pageToken: null,
      requestId: historyRequestIdRef.current,
      sessionAtStart: sessionKeyRef.current,
    });
  };

  const retryLiveMaintenanceHistory = () => {
    const retry = liveHistoryRetryRef.current;
    const deviceId = viewingDeviceIdRef.current;
    if (!retry || !deviceId || retry.deviceId !== deviceId || liveHistoryLoading) {
      return;
    }
    historyRequestIdRef.current += 1;
    void loadLiveMaintenanceHistory({
      deviceId,
      pageIndex: retry.pageIndex,
      pageToken: retry.pageToken,
      requestId: historyRequestIdRef.current,
      sessionAtStart: sessionKeyRef.current,
    });
  };

  const showNextLiveHistoryPage = () => {
    const deviceId = viewingDeviceIdRef.current;
    if (
      !deviceId ||
      !liveHistoryNextPageToken ||
      liveHistoryLoading ||
      liveHistoryError
    ) {
      return;
    }
    const nextIndex = liveHistoryPageIndex + 1;
    liveHistoryTokensRef.current[nextIndex] = liveHistoryNextPageToken;
    historyRequestIdRef.current += 1;
    void loadLiveMaintenanceHistory({
      deviceId,
      pageIndex: nextIndex,
      pageToken: liveHistoryNextPageToken,
      requestId: historyRequestIdRef.current,
      sessionAtStart: sessionKeyRef.current,
    });
  };

  const showPreviousLiveHistoryPage = () => {
    const deviceId = viewingDeviceIdRef.current;
    if (!deviceId || liveHistoryPageIndex <= 0 || liveHistoryLoading) {
      return;
    }
    const previousIndex = liveHistoryPageIndex - 1;
    const pageToken = liveHistoryTokensRef.current[previousIndex] ?? null;
    historyRequestIdRef.current += 1;
    void loadLiveMaintenanceHistory({
      deviceId,
      pageIndex: previousIndex,
      pageToken,
      requestId: historyRequestIdRef.current,
      sessionAtStart: sessionKeyRef.current,
    });
  };

  // Decommission modal
  const openDecommissionModal = (dev: Device) => {
    setSelectedDeviceForDecommission(dev);
    setDecommissionExpectedStatus(dev.status);
    setDecommissionReason('');
    setDecommissionFormError(null);
    setDecommissionStaleNotice(null);
    setShowDecommissionModal(true);
  };

  const handleConfirmDecommission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeviceForDecommission || isDecommissioning) return;
    setFeedback(null);
    setDecommissionFormError(null);

    if (!decommissionReason.trim()) {
      const msg = 'Reason for decommissioning is required.';
      setDecommissionFormError(msg);
      setFeedback({ type: 'error', message: msg });
      return;
    }

    if (liveSuperAdmin) {
      const expectedStatus =
        decommissionExpectedStatus || selectedDeviceForDecommission.status;
      if (
        !(
          DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION as readonly string[]
        ).includes(expectedStatus)
      ) {
        setDecommissionFormError(
          `Status "${expectedStatus}" cannot be decommissioned. Refresh and review the device.`
        );
        return;
      }
      setIsDecommissioning(true);
      try {
        const receipt = await decommissionGlobalDevice({
          deviceId:
            selectedDeviceForDecommission.deviceId ||
            selectedDeviceForDecommission.id,
          reason: decommissionReason.trim(),
          expectedStatus,
        });
        applyLiveDeviceRow(receipt.device);
        setShowDecommissionModal(false);
        setDecommissionStaleNotice(null);
        const retryNote = receipt.created
          ? ''
          : ' Decommission already matched this request.';
        setFeedback({
          type: 'success',
          message: `Device ${receipt.device.deviceId} permanently decommissioned.${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} decommissioned, but registry refresh failed. Retry refresh without decommissioning again.`,
          });
        }
      } catch (err) {
        const mapped = mapGlobalDevicesError(err);
        if (isStaleDeviceStatusError(mapped)) {
          const refreshed = await reloadLiveDeviceById(
            selectedDeviceForDecommission.deviceId ||
              selectedDeviceForDecommission.id
          );
          if (refreshed) {
            setSelectedDeviceForDecommission(refreshed);
            setDecommissionExpectedStatus(refreshed.status);
            const notice = `Device status changed to ${refreshed.status}. Review the current row before confirming again.`;
            setDecommissionStaleNotice(notice);
            setDecommissionFormError(notice);
          } else {
            setRefreshFailedAfterWrite(true);
            setDecommissionFormError(
              `${mapped.message} Reload failed — use Retry refresh, then review before confirming again.`
            );
          }
        } else {
          setDecommissionFormError(mapped.message);
        }
      } finally {
        setIsDecommissioning(false);
      }
      return;
    }

    setIsDecommissioning(true);
    const user =
      currentUser ||
      ({
        uid: 'ADM-001',
        fullName: 'Sililo Lubinda (Admin)',
        role: 'super_admin',
      } as any);
    const res = organizationService.decommissionDevice(
      user,
      selectedDeviceForDecommission.id,
      decommissionReason.trim()
    );

    setIsDecommissioning(false);

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to decommission device.',
      });
      return;
    }

    loadData();
    setFeedback({
      type: 'success',
      message: `Device ${selectedDeviceForDecommission.deviceName} (${selectedDeviceForDecommission.deviceId || selectedDeviceForDecommission.id}) permanently decommissioned.`,
    });
    setShowDecommissionModal(false);
  };

  const getStatusBadge = (status: DeviceStatus) => {
    switch (status) {
      case 'Assigned':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            Assigned
          </span>
        );
      case 'Available':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0" />
            Available
          </span>
        );
      case 'Unmapped':
        return liveSuperAdmin ? (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-700 border border-slate-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-500 shrink-0" />
            Unmapped
          </span>
        ) : (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0" />
            Available
          </span>
        );
      case 'Under Maintenance':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 animate-pulse" />
            Under Maintenance
          </span>
        );
      case 'Inactive':
        return liveSuperAdmin ? (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-700 border border-slate-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
            Inactive
          </span>
        ) : (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 animate-pulse" />
            Under Maintenance
          </span>
        );
      case 'Decommissioned':
        return (
          <span className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
            Decommissioned
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div
      className={
        liveSuperAdmin
          ? 'p-4 sm:p-6 lg:p-8 space-y-4 pb-6 sm:pb-8 w-full'
          : 'p-4 sm:p-6 lg:p-8 space-y-4 max-w-7xl mx-auto pb-6 sm:pb-8 w-full'
      }
    >
      {/* 1. Header and Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {liveSuperAdmin ? (
          <h1 className="text-base font-bold text-[#102025]">Devices</h1>
        ) : (
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0D93AA]">
            <Cpu className="w-3.5 h-3.5" />
            <span>Platform Configuration</span>
            <span className="text-gray-300">/</span>
            <span className="text-gray-500">Global Device Repository</span>
          </div>
        )}

        {hasAdminPermission && (
          <div className="flex flex-wrap items-center gap-2">
            {liveSuperAdmin && (
              <button
                id="btn-allocate-to-business"
                type="button"
                onClick={() => openAllocate()}
                disabled={isProcessingAction || isLoadingDevices}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0D93AA] bg-white border border-[#0D93AA]/40 hover:bg-[#0D93AA]/5 rounded-lg shadow-2xs transition-all cursor-pointer w-fit disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Allocate to Business</span>
              </button>
            )}
            <button
              id="btn-register-device"
              type="button"
              onClick={openEnrollModal}
              disabled={isProcessingAction}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7C90] rounded-lg shadow-2xs transition-all cursor-pointer w-fit disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{liveSuperAdmin ? 'Add Device' : '+ Enroll Device'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Load error */}
      {liveSuperAdmin && devicesLoadError && (
        <div className="flex items-start justify-between gap-3 p-3 sm:p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-900 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <p className="font-medium">{devicesLoadError}</p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-red-800 bg-white border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              size={12}
              className={isRefreshing ? 'animate-spin' : ''}
            />
            Retry
          </button>
        </div>
      )}

      {/* Refresh-only retry after successful write */}
      {liveSuperAdmin && refreshFailedAfterWrite && (
        <div className="flex items-start justify-between gap-3 p-3 sm:p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-950 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <p className="font-medium">
              The write succeeded, but the registry refresh failed. Retry
              refresh only — do not register, allocate, or repeat maintenance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRetryDevicesRefresh()}
            disabled={isRetryRefreshingDevices}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              size={12}
              className={isRetryRefreshingDevices ? 'animate-spin' : ''}
            />
            {isRetryRefreshingDevices ? 'Refreshing…' : 'Retry refresh'}
          </button>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start justify-between p-3 sm:p-3.5 rounded-xl border text-xs sm:text-sm animate-fadeIn ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <p className="font-medium">{feedback.message}</p>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Compact KPI Cards in One Single Row */}
      <section aria-label="Device Allocation Metrics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 w-full">
          {/* Global Enrolled Devices */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border bg-white border-gray-200/80 shadow-2xs h-[52px] sm:h-[54px]">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-gray-600 truncate">
              Enrolled Devices
            </span>
            <span
              className="text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none text-[#0D93AA] shrink-0"
              aria-label={showKpiPlaceholder ? 'Loading enrolled device count' : 'Enrolled device count'}
            >
              {showKpiPlaceholder ? '—' : totalDevices}
            </span>
          </div>

          {/* Allocated to Businesses */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border bg-white border-gray-200/80 shadow-2xs h-[52px] sm:h-[54px]">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-gray-600 truncate">
              Allocated Active
            </span>
            <span
              className="text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none text-emerald-700 shrink-0"
              aria-label={showKpiPlaceholder ? 'Loading allocated device count' : 'Allocated active device count'}
            >
              {showKpiPlaceholder ? '—' : allocatedCount}
            </span>
          </div>

          {/* Central Depot Inventory */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border bg-white border-gray-200/80 shadow-2xs h-[52px] sm:h-[54px]">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-gray-600 truncate">
              Depot Inventory
            </span>
            <span
              className="text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none text-cyan-700 shrink-0"
              aria-label={showKpiPlaceholder ? 'Loading depot device count' : 'Depot device count'}
            >
              {showKpiPlaceholder ? '—' : depotCount}
            </span>
          </div>

          {/* Under Maintenance */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border bg-white border-amber-200/90 shadow-2xs h-[52px] sm:h-[54px] bg-amber-50/30">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-amber-800 truncate">
              Under Maintenance
            </span>
            <span
              className="text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none text-amber-700 shrink-0"
              aria-label={showKpiPlaceholder ? 'Loading maintenance device count' : 'Maintenance device count'}
            >
              {showKpiPlaceholder ? '—' : maintenanceCount}
            </span>
          </div>

          {/* Decommissioned Devices */}
          <div className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-2 rounded-xl border bg-white border-gray-200/80 shadow-2xs h-[52px] sm:h-[54px]">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-gray-600 truncate">
              Decommissioned
            </span>
            <span
              className="text-[18px] sm:text-[19px] font-bold font-mono tracking-tight leading-none text-rose-700 shrink-0"
              aria-label={showKpiPlaceholder ? 'Loading decommissioned device count' : 'Decommissioned device count'}
            >
              {showKpiPlaceholder ? '—' : decommissionedCount}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Filter & Action Row */}
      <section aria-label="Device Filters">
        <div className="bg-white border border-gray-200/80 rounded-xl p-2.5 sm:p-3 shadow-xs">
          <div className="flex flex-col items-stretch gap-2.5 w-full lg:flex-row lg:flex-nowrap lg:items-center lg:justify-between">
            {/* Search, Allocation Status, Device Status */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 flex-1 min-w-0 w-full lg:w-auto">
              {/* Search Devices */}
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search
                  size={13}
                  className="text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  type="text"
                  placeholder="Search device, ID, serial number or business…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-8.5 pr-7 text-xs bg-gray-50/50 border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Allocation Status */}
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 focus-within:ring-1 focus-within:ring-[#0D93AA] focus-within:border-[#0D93AA] focus-within:bg-white transition-all h-9 shrink-0 max-w-full">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider shrink-0">
                  Allocation:
                </span>
                <select
                  value={businessFilter}
                  onChange={(e) => setBusinessFilter(e.target.value)}
                  className="bg-transparent text-xs text-gray-800 font-medium focus:outline-none cursor-pointer pr-1 max-w-[150px] sm:max-w-[180px] truncate"
                  aria-label="Filter by Allocation"
                >
                  <option value="All">All Allocations</option>
                  <option value="UNALLOCATED">Central Depot Inventory</option>
                  {registeredBusinesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Device Status (Including Under Maintenance) */}
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 focus-within:ring-1 focus-within:ring-[#0D93AA] focus-within:border-[#0D93AA] focus-within:bg-white transition-all h-9 shrink-0">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider shrink-0">
                  Status:
                </span>
                <select
                  id="select-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="bg-transparent text-xs text-gray-800 font-medium focus:outline-none cursor-pointer pr-1"
                  aria-label="Filter by Status"
                >
                  <option value="All">All Statuses</option>
                  <option value="Assigned">Assigned</option>
                  <option value="Available">Available</option>
                  {liveSuperAdmin && <option value="Unmapped">Unmapped</option>}
                  {liveSuperAdmin && <option value="Inactive">Inactive</option>}
                  <option value="Under Maintenance">Under Maintenance</option>
                  <option value="Decommissioned">Decommissioned</option>
                </select>
              </div>
            </div>

            {/* Clear, Refresh, Export, Count */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto lg:ml-auto lg:shrink-0">
              {/* Clear Filters */}
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
                className={`h-9 px-3 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 ${
                  hasActiveFilters
                    ? 'text-gray-700 hover:text-red-600 hover:bg-red-50 border-gray-200 hover:border-red-200 cursor-pointer'
                    : 'text-gray-400 bg-transparent border-gray-200/60 opacity-50 cursor-not-allowed'
                }`}
                title={hasActiveFilters ? 'Clear all active filters' : 'No filters active'}
              >
                <X size={13} />
                <span>Clear Filters</span>
              </button>

              {/* Refresh */}
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="h-9 px-3.5 text-xs font-semibold text-gray-700 hover:text-[#0D93AA] hover:bg-[#0D93AA]/5 rounded-lg border border-gray-200 hover:border-[#0D93AA]/30 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Refresh device allocations"
              >
                <RefreshCw
                  size={13}
                  className={isRefreshing ? 'animate-spin text-[#0D93AA]' : ''}
                />
                <span>Refresh</span>
              </button>

              {/* Export Dropdown */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  id="btn-export-devices"
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="h-9 px-3.5 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7C90] rounded-lg shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Export device records"
                >
                  <Download size={13} />
                  <span>Export</span>
                  <ChevronDown
                    size={12}
                    className={showExportMenu ? 'rotate-180 transition-transform' : 'transition-transform'}
                  />
                </button>

                {showExportMenu && (
                  <div className="absolute right-0 mt-1.5 w-48 bg-white border border-gray-200 rounded-xl shadow-lg z-30 py-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
                    <button
                      type="button"
                      onClick={handleExportExcel}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                    >
                      <FileSpreadsheet size={14} className="text-emerald-600" />
                      <span>Export as Excel (.xlsx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCSV}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                    >
                      <FileText size={14} className="text-blue-600" />
                      <span>Export as CSV (.csv)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <p className="hidden xl:block w-full text-right text-xs text-gray-500 font-medium mt-2">
            Showing <strong className="text-gray-800">{filteredDevices.length}</strong> of{' '}
            <strong className="text-gray-800">{devices.length}</strong> devices
          </p>
        </div>
      </section>

      {/* 4. Global Device Table */}
      <div className="bg-white border border-gray-200/80 rounded-xl shadow-xs overflow-hidden w-full mb-1 flex flex-col">
        <div className="overflow-x-auto max-h-[calc(100vh-320px)] overflow-y-auto pb-2.5">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs">
              <tr className="border-b border-gray-200 text-[10.5px] sm:text-[11px] font-bold text-gray-600 uppercase tracking-wider select-none text-left">
                {/* 1. Device */}
                <th className="py-3 px-3.5 text-left align-middle min-w-[210px] sm:min-w-[230px]">
                  <span>DEVICE</span>
                </th>

                {/* 2. Type & Serial / IMEI */}
                <th className="py-3 px-3.5 text-left align-middle min-w-[160px] sm:min-w-[180px]">
                  <span>{liveSuperAdmin ? 'Type & IMEI' : 'Type & Serial'}</span>
                </th>

                {/* 3. Allocated Business */}
                <th className="py-3 px-3.5 text-left align-middle min-w-[210px] sm:min-w-[240px]">
                  <span>Allocated Business</span>
                </th>

                {/* 4. Device Status */}
                <th className="py-3 px-3.5 text-left align-middle min-w-[140px] sm:min-w-[150px]">
                  <span>Device Status</span>
                </th>

                {/* 5. Actions */}
                <th className="py-3 px-3.5 text-left align-middle min-w-[160px] sm:min-w-[170px]">
                  <span>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {liveSuperAdmin && isLoadingDevices ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-gray-400 align-middle"
                  >
                    <RefreshCw
                      size={22}
                      className="mx-auto mb-2 text-[#0D93AA] animate-spin"
                    />
                    <p className="font-semibold text-gray-600 text-sm">
                      Loading global devices…
                    </p>
                  </td>
                </tr>
              ) : filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400 align-middle">
                    <Cpu size={28} className="mx-auto mb-2 text-gray-300" />
                    <p className="font-semibold text-gray-600 text-sm">No devices found</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {hasActiveFilters
                        ? 'No devices match your current filter and search query.'
                        : 'No enrolled devices currently in the repository.'}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedDevices.map((d) => {
                  const bName = getBusinessName(d.allocatedBusinessId);
                  const devId = d.deviceId || d.id;

                  return (
                    <tr
                      key={`device-row-${d.id}`}
                      className="hover:bg-gray-50/70 transition-colors text-left align-middle"
                    >
                      {/* 1. Device: Device Name (Line 1) & Device ID (Line 2) */}
                      <td className="py-3 px-3.5 text-left align-middle">
                        <div className="flex flex-col items-start justify-center text-left">
                          <div
                            className="font-semibold text-gray-900 text-xs sm:text-[13px] whitespace-nowrap truncate max-w-[220px]"
                            title={d.deviceName}
                          >
                            {d.deviceName}
                          </div>
                          <div className="text-[10.5px] sm:text-[11px] font-mono text-gray-400 mt-0.5 whitespace-nowrap">
                            {devId}
                          </div>
                        </div>
                      </td>

                      {/* 2. Type & Serial: Device Type (Line 1) & Serial Number (Line 2) */}
                      <td className="py-3 px-3.5 text-left align-middle">
                        <div className="flex flex-col items-start justify-center text-left">
                          <div
                            className="font-semibold text-gray-800 text-xs whitespace-nowrap truncate max-w-[170px]"
                            title={d.deviceType}
                          >
                            {d.deviceType}
                          </div>
                          <div className="text-[10.5px] sm:text-[11px] font-mono text-gray-400 mt-0.5 whitespace-nowrap">
                            {d.serialNumber}
                          </div>
                        </div>
                      </td>

                      {/* 3. Allocated Business: Business Name (Line 1) & Business ID (Line 2) */}
                      <td className="py-3 px-3.5 text-left align-middle">
                        <div className="flex flex-col items-start justify-center text-left">
                          {d.status === 'Decommissioned' &&
                          d.allocatedBusinessId &&
                          d.allocatedBusinessId !== 'UNALLOCATED' ? (
                            <>
                              <div
                                className="font-semibold text-gray-700 text-xs sm:text-[12.5px] whitespace-nowrap truncate max-w-[230px]"
                                title={bName || d.allocatedBusinessId}
                              >
                                {bName || d.allocatedBusinessId}
                              </div>
                              <div className="text-[10.5px] sm:text-[11px] font-mono text-gray-400 mt-0.5 whitespace-nowrap">
                                {d.allocatedBusinessId} · history
                              </div>
                            </>
                          ) : bName &&
                            d.allocatedBusinessId &&
                            d.allocatedBusinessId !== 'UNALLOCATED' &&
                            d.status !== 'Decommissioned' ? (
                            <>
                              <div
                                className="font-semibold text-gray-900 text-xs sm:text-[12.5px] whitespace-nowrap truncate max-w-[230px]"
                                title={bName}
                              >
                                {bName}
                              </div>
                              <div className="text-[10.5px] sm:text-[11px] font-mono text-gray-400 mt-0.5 whitespace-nowrap">
                                {d.allocatedBusinessId}
                              </div>
                            </>
                          ) : (
                            <>
                              <div
                                className="font-medium text-gray-600 text-xs whitespace-nowrap truncate max-w-[230px]"
                                title="Central Depot Inventory"
                              >
                                Central Depot Inventory
                              </div>
                              <div className="text-[10.5px] text-gray-400 mt-0.5 whitespace-nowrap italic">
                                Unallocated
                              </div>
                            </>
                          )}
                        </div>
                      </td>

                      {/* 4. Device Status: Left-aligned status badge */}
                      <td className="py-3 px-3.5 text-left align-middle whitespace-nowrap">
                        <div className="flex items-center justify-start text-left">
                          {getStatusBadge(d.status)}
                        </div>
                      </td>

                      {/* 5. Actions: Left-aligned, single horizontal line, uniform 32x32 icon buttons */}
                      <td className="py-3 px-3.5 text-left align-middle whitespace-nowrap">
                        <div className="flex items-center justify-start gap-1.5 flex-nowrap text-left">
                          {/* Under Maintenance (live) / Under Maintenance|Inactive (mock): Return to Service */}
                          {(d.status === 'Under Maintenance' ||
                            (!liveSuperAdmin && d.status === 'Inactive')) && (
                            <>
                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-return-service-${d.id}`}
                                  onClick={() => openReturnModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Return to Service"
                                  aria-label="Return to Service"
                                >
                                  <RotateCcw size={15} />
                                </button>
                              )}

                              <button
                                type="button"
                                id={`btn-view-${d.id}`}
                                onClick={() => openViewDetails(d)}
                                disabled={isProcessingAction}
                                className="w-8 h-8 rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 disabled:cursor-not-allowed"
                                title="View Device"
                                aria-label="View Device"
                              >
                                <Eye size={15} />
                              </button>

                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-decommission-${d.id}`}
                                  onClick={() => openDecommissionModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Decommission Device"
                                  aria-label="Decommission Device"
                                >
                                  <XCircle size={15} />
                                </button>
                              )}
                            </>
                          )}

                          {/* Assigned or Allocated Device Actions: Reallocate (mock), Mark Under Maintenance, View, Decommission */}
                          {d.status === 'Assigned' && (
                            <>
                              {hasAdminPermission && !liveSuperAdmin && (
                                <button
                                  type="button"
                                  id={`btn-reallocate-${d.id}`}
                                  onClick={() => openAllocate(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-[#0D93AA] bg-[#0D93AA]/10 hover:bg-[#0D93AA]/20 border border-[#0D93AA]/25 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Reallocate Device"
                                  aria-label="Reallocate Device"
                                >
                                  <ArrowRightLeft size={15} />
                                </button>
                              )}

                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-mark-maintenance-${d.id}`}
                                  onClick={() => openMaintenanceModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Mark Under Maintenance"
                                  aria-label="Mark Under Maintenance"
                                >
                                  <Wrench size={15} />
                                </button>
                              )}

                              <button
                                type="button"
                                id={`btn-view-${d.id}`}
                                onClick={() => openViewDetails(d)}
                                disabled={isProcessingAction}
                                className="w-8 h-8 rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 disabled:cursor-not-allowed"
                                title="View Device"
                                aria-label="View Device"
                              >
                                <Eye size={15} />
                              </button>

                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-decommission-${d.id}`}
                                  onClick={() => openDecommissionModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Decommission Device"
                                  aria-label="Decommission Device"
                                >
                                  <XCircle size={15} />
                                </button>
                              )}
                            </>
                          )}

                          {/* Available / Unmapped / live Inactive: Allocate (mock), Mark Under Maintenance */}
                          {(d.status === 'Available' ||
                            d.status === 'Unmapped' ||
                            (liveSuperAdmin && d.status === 'Inactive')) && (
                            <>
                              {hasAdminPermission && !liveSuperAdmin && (
                                <button
                                  type="button"
                                  id={`btn-allocate-${d.id}`}
                                  onClick={() => openAllocate(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Allocate Device"
                                  aria-label="Allocate Device"
                                >
                                  <Plus size={15} />
                                </button>
                              )}

                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-mark-maintenance-${d.id}`}
                                  onClick={() => openMaintenanceModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Mark Under Maintenance"
                                  aria-label="Mark Under Maintenance"
                                >
                                  <Wrench size={15} />
                                </button>
                              )}

                              <button
                                type="button"
                                id={`btn-view-${d.id}`}
                                onClick={() => openViewDetails(d)}
                                disabled={isProcessingAction}
                                className="w-8 h-8 rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 disabled:cursor-not-allowed"
                                title="View Device"
                                aria-label="View Device"
                              >
                                <Eye size={15} />
                              </button>

                              {hasAdminPermission && (
                                <button
                                  type="button"
                                  id={`btn-decommission-${d.id}`}
                                  onClick={() => openDecommissionModal(d)}
                                  disabled={isProcessingAction}
                                  className="w-8 h-8 rounded-lg text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Decommission Device"
                                  aria-label="Decommission Device"
                                >
                                  <XCircle size={15} />
                                </button>
                              )}
                            </>
                          )}

                          {/* Decommissioned Device Actions: View Device only */}
                          {d.status === 'Decommissioned' && (
                            <button
                              type="button"
                              id={`btn-view-${d.id}`}
                              onClick={() => openViewDetails(d)}
                              disabled={isProcessingAction}
                              className="w-8 h-8 rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 disabled:cursor-not-allowed"
                              title="View Device"
                              aria-label="View Device"
                            >
                              <Eye size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer - Always Visible */}
        <div
          id="device-allocation-pagination"
          className="shrink-0 px-4 py-3 bg-slate-50/80 border-t border-gray-200/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
        >
          {/* Left Side: Summary text & Rows per page selector */}
          <div className="flex flex-wrap items-center gap-3 text-slate-700">
            <span>
              Showing <strong className="font-semibold text-slate-900">{startItem}</strong> to{' '}
              <strong className="font-semibold text-slate-900">{endItem}</strong> of{' '}
              <strong className="font-semibold text-slate-900">{filteredDevices.length}</strong> devices
            </span>

            <div className="flex items-center gap-1.5 ml-1">
              <span className="text-slate-300">|</span>
              <label htmlFor="select-rows-per-page" className="text-slate-600 font-medium">
                Rows per page:
              </label>
              <select
                id="select-rows-per-page"
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2 py-0.5 text-xs bg-white border border-gray-200 rounded-md text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] cursor-pointer"
                aria-label="Rows per page"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          {/* Right Side: Page info, Previous, Page-number buttons, Next */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 font-medium mr-1">
              Page {safeCurrentPage} of {totalPages}
            </span>

            <div className="flex items-center gap-1" role="navigation" aria-label="Device pagination">
              {/* Previous button */}
              <button
                type="button"
                id="btn-pagination-prev"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage <= 1}
                aria-label="Previous page"
                title="Previous page"
                className="inline-flex items-center justify-center h-7 px-2.5 rounded-lg border border-gray-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0D93AA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium cursor-pointer"
              >
                Previous
              </button>

              {/* Page-number buttons */}
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  id={`btn-pagination-page-${pageNum}`}
                  onClick={() => setCurrentPage(pageNum)}
                  aria-label={`Page ${pageNum}`}
                  aria-current={safeCurrentPage === pageNum ? 'page' : undefined}
                  className={`min-w-[28px] h-7 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    safeCurrentPage === pageNum
                      ? 'bg-[#0D93AA] text-white shadow-2xs'
                      : 'bg-white border border-gray-200 text-slate-700 hover:bg-slate-50 hover:text-[#0D93AA]'
                  }`}
                >
                  {pageNum}
                </button>
              ))}

              {/* Next button */}
              <button
                type="button"
                id="btn-pagination-next"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safeCurrentPage >= totalPages}
                aria-label="Next page"
                title="Next page"
                className="inline-flex items-center justify-center h-7 px-2.5 rounded-lg border border-gray-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0D93AA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-medium cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================== */}
      {/* MODAL 1: MARK UNDER MAINTENANCE */}
      {/* ========================================== */}
      {showMaintenanceModal && selectedDeviceForMaintenance && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-50 text-amber-700 rounded-lg border border-amber-200">
                  <Wrench size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Mark Device Under Maintenance</h3>
                  <p className="text-xs text-gray-500">
                    Place device into repair/maintenance workflow.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  !isSubmittingMaintenance && setShowMaintenanceModal(false)
                }
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Device Summary Card */}
            <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-bold text-gray-900 text-sm block">
                    {selectedDeviceForMaintenance.deviceName}
                  </span>
                  <span className="font-mono text-[11px] text-gray-500">
                    {selectedDeviceForMaintenance.deviceId || selectedDeviceForMaintenance.id} • {selectedDeviceForMaintenance.deviceType}
                  </span>
                </div>
                <div>{getStatusBadge(selectedDeviceForMaintenance.status)}</div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-200/60 text-[11.5px]">
                <div>
                  <span className="text-gray-500 block text-[10.5px]">
                    {liveSuperAdmin ? 'IMEI 1:' : 'Serial Number:'}
                  </span>
                  <span className="font-mono font-semibold text-gray-800">
                    {selectedDeviceForMaintenance.serialNumber}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10.5px]">Allocated Business:</span>
                  <span className="font-semibold text-gray-800 truncate block">
                    {getBusinessName(selectedDeviceForMaintenance.allocatedBusinessId) || 'Central Depot Inventory'}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleConfirmMaintenance} className="space-y-3.5 text-xs">
              {/* Maintenance Reason */}
              <div>
                <label className="block text-gray-700 font-semibold mb-1">
                  Maintenance Reason <span className="text-red-500">*</span>
                </label>
                <select
                  id="select-maintenance-reason"
                  required
                  value={maintenanceReason}
                  onChange={(e) => setMaintenanceReason(e.target.value)}
                  disabled={isSubmittingMaintenance}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 cursor-pointer bg-white disabled:opacity-60"
                >
                  {MAINTENANCE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r === 'Hardware Fault' ? 'Device Fault' : r}
                    </option>
                  ))}
                </select>
              </div>

              {/* Maintenance Notes */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-gray-700 font-semibold">
                    Maintenance Notes{' '}
                    {maintenanceReason === 'Other' && (
                      <span className="text-red-500">
                        * (Mandatory for Other)
                      </span>
                    )}
                  </label>
                  <span className="text-[10.5px] text-gray-400">
                    {maintenanceReason === 'Other'
                      ? `Min ${MIN_OTHER_MAINTENANCE_NOTES_LENGTH} chars`
                      : 'Optional'}
                  </span>
                </div>
                <textarea
                  id="textarea-maintenance-notes"
                  rows={2}
                  required={maintenanceReason === 'Other'}
                  placeholder="Describe the issue, defect symptoms, diagnostic observations, or service request details..."
                  value={maintenanceNotes}
                  onChange={(e) => setMaintenanceNotes(e.target.value)}
                  disabled={isSubmittingMaintenance}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 resize-none disabled:opacity-60"
                />
              </div>

              {/* Expected Return Date & Auto Start Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-700 font-semibold mb-1">
                    Expected Return Date{' '}
                    <span className="text-gray-400 font-normal">
                      (Optional, YYYY-MM-DD)
                    </span>
                  </label>
                  <input
                    id="input-expected-return-date"
                    type="date"
                    min={todayStr}
                    value={expectedReturnDate}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    disabled={isSubmittingMaintenance}
                    className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-amber-500 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 font-semibold mb-1">
                    Maintenance Start Time
                  </label>
                  <div className="px-3 py-1.5 bg-gray-100 border border-gray-200 rounded-lg text-gray-600 font-mono text-[11.5px] flex items-center gap-1.5 select-none">
                    <Clock size={13} className="text-gray-400" />
                    <span>Now ({todayStr})</span>
                  </div>
                </div>
              </div>

              {/* Warning Notice */}
              <div className="p-3 bg-amber-50 border border-amber-200/90 rounded-xl flex items-start gap-2.5 text-amber-900">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11.5px] leading-relaxed">
                  {liveSuperAdmin &&
                  selectedDeviceForMaintenance.status === 'Assigned' ? (
                    <>
                      <strong>Assigned device:</strong> Marking Under
                      Maintenance will end the current Agent assignment. The
                      device stays allocated to the Business and can be assigned
                      again by the Business Owner after it returns to service.
                    </>
                  ) : (
                    <>
                      <strong>Notice:</strong> This device will become
                      unavailable for operational use until it is returned to
                      service.
                      {!liveSuperAdmin
                        ? ' Active booth mappings will be safely preserved for restoration.'
                        : ''}
                    </>
                  )}
                </p>
              </div>

              {maintenanceStaleNotice && (
                <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">
                    {maintenanceStaleNotice}
                  </p>
                </div>
              )}

              {maintenanceFormError && (
                <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">
                    {maintenanceFormError}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowMaintenanceModal(false)}
                  disabled={isSubmittingMaintenance}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-confirm-maintenance"
                  disabled={isSubmittingMaintenance}
                  className="px-4 py-2 text-white bg-amber-600 hover:bg-amber-700 rounded-lg font-semibold shadow-2xs cursor-pointer transition-all inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Wrench size={13} />
                  <span>
                    {isSubmittingMaintenance
                      ? 'Updating…'
                      : 'Confirm Maintenance'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 2: RETURN TO SERVICE */}
      {/* ========================================== */}
      {showReturnModal && selectedDeviceForReturn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                  <RotateCcw size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Return Device to Service</h3>
                  <p className="text-xs text-gray-500">
                    Complete maintenance record and restore device availability.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  !isSubmittingReturn && setShowReturnModal(false)
                }
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Current Maintenance Info */}
            <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-bold text-gray-900 text-sm block">
                    {selectedDeviceForReturn.deviceName}
                  </span>
                  <span className="font-mono text-[11px] text-gray-500">
                    {selectedDeviceForReturn.deviceId || selectedDeviceForReturn.id}
                    {liveSuperAdmin && expectedMaintenanceRecordId
                      ? ` · ${expectedMaintenanceRecordId}`
                      : ` · ${selectedDeviceForReturn.serialNumber}`}
                  </span>
                </div>
                <div>{getStatusBadge(selectedDeviceForReturn.status)}</div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-200/60 text-[11.5px]">
                <div>
                  <span className="text-gray-500 block text-[10.5px]">Maintenance Reason:</span>
                  <span className="font-semibold text-amber-800">
                    {selectedDeviceForReturn.maintenanceReason === 'Hardware Fault'
                      ? 'Device Fault'
                      : selectedDeviceForReturn.maintenanceReason || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10.5px]">Maintenance Started:</span>
                  <span className="text-gray-700">
                    {selectedDeviceForReturn.maintenanceStartDate
                      ? new Date(selectedDeviceForReturn.maintenanceStartDate).toLocaleDateString()
                      : 'Active'}
                  </span>
                </div>
                {selectedDeviceForReturn.expectedReturnDate && (
                  <div className="col-span-2">
                    <span className="text-gray-500 block text-[10.5px]">
                      Expected Return Date:
                    </span>
                    <span className="text-gray-700 font-mono">
                      {selectedDeviceForReturn.expectedReturnDate}
                    </span>
                  </div>
                )}
              </div>

              {selectedDeviceForReturn.maintenanceNotes && (
                <div className="text-[11px] text-gray-600 italic bg-white p-2 rounded border border-gray-200/60">
                  &ldquo;{selectedDeviceForReturn.maintenanceNotes}&rdquo;
                </div>
              )}
            </div>

            <form onSubmit={handleConfirmReturn} className="space-y-3.5 text-xs">
              {/* Resolution Notes */}
              <div>
                <label className="block text-gray-700 font-semibold mb-1">
                  Resolution or Work Completed <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="textarea-return-resolution"
                  rows={2}
                  required
                  placeholder="e.g. Replaced internal battery, cleaned thermal printer head and verified successful diagnostic test transactions..."
                  value={returnResolutionNotes}
                  onChange={(e) => setReturnResolutionNotes(e.target.value)}
                  disabled={isSubmittingReturn}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 resize-none disabled:opacity-60"
                />
              </div>

              {/* Return Destination Options */}
              <div>
                <label className="block text-gray-700 font-semibold mb-1.5">
                  Resulting Device Destination & Status <span className="text-red-500">*</span>
                </label>
                <div className="space-y-2">
                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      returnOption ===
                      DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
                        ? 'border-emerald-500 bg-emerald-50/50'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    } ${
                      !selectedDeviceForReturn.previousAllocationBeforeMaintenance?.businessId
                        ? 'opacity-50 cursor-not-allowed'
                        : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="returnOption"
                      value={DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS}
                      checked={
                        returnOption ===
                        DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
                      }
                      disabled={
                        isSubmittingReturn ||
                        !selectedDeviceForReturn
                          .previousAllocationBeforeMaintenance?.businessId
                      }
                      onChange={() =>
                        setReturnOption(
                          DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
                        )
                      }
                      className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                        <span>
                          {liveSuperAdmin
                            ? 'Return to Previous Business Inventory'
                            : 'Restore Previous Allocation'}
                        </span>
                        <span className="text-[10.5px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">
                          Available
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 mt-0.5">
                        Restore Business allocation to{' '}
                        <strong>
                          {getBusinessName(
                            selectedDeviceForReturn
                              .previousAllocationBeforeMaintenance?.businessId
                          ) ||
                            selectedDeviceForReturn
                              .previousAllocationBeforeMaintenance
                              ?.businessId ||
                            'Previous Business'}
                        </strong>
                        . The Business Owner can assign the device to an Agent
                        again after it returns.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      returnOption ===
                      DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
                        ? 'border-cyan-500 bg-cyan-50/50'
                        : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="returnOption"
                      value={DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT}
                      checked={
                        returnOption ===
                        DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
                      }
                      disabled={isSubmittingReturn}
                      onChange={() =>
                        setReturnOption(
                          DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT
                        )
                      }
                      className="mt-0.5 text-cyan-600 focus:ring-cyan-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                        <span>
                          {liveSuperAdmin
                            ? 'Return to Global Depot'
                            : 'Available / Central Depot Inventory'}
                        </span>
                        <span className="text-[10.5px] px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-800 font-bold">
                          Available
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 mt-0.5">
                        Return device to the unallocated Global Device
                        Repository pool ready for future Business allocation.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {liveSuperAdmin &&
                returnOption ===
                  DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS && (
                  <div className="p-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-950 text-[11.5px] leading-relaxed">
                    Returning to Business inventory does not reopen an Agent
                    assignment. The Business Owner can assign the device to an
                    Agent again after it returns.
                  </div>
                )}

              {returnStaleNotice && (
                <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{returnStaleNotice}</p>
                </div>
              )}

              {returnFormError && (
                <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{returnFormError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowReturnModal(false)}
                  disabled={isSubmittingReturn}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-confirm-return"
                  disabled={
                    isSubmittingReturn ||
                    !returnResolutionNotes.trim() ||
                    (liveSuperAdmin &&
                      !DEVICE_MAINTENANCE_ID_PATTERN.test(
                        expectedMaintenanceRecordId
                      ))
                  }
                  className="px-4 py-2 text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg font-semibold shadow-2xs cursor-pointer transition-all inline-flex items-center gap-1.5"
                >
                  <Check size={13} />
                  <span>
                    {isSubmittingReturn
                      ? 'Completing…'
                      : 'Confirm Return to Service'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 3: VIEW DETAILS & MAINTENANCE HISTORY */}
      {/* ========================================== */}
      {viewingDevice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Cpu className="text-[#0D93AA]" size={20} />
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Device & Maintenance Audit</h3>
                  <span className="font-mono text-xs text-gray-500">
                    {viewingDevice.deviceId || viewingDevice.id}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={closeViewDetails}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                aria-label="Close device details"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable details and history */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
              {/* Device Overview Card */}
              <div className="p-3.5 bg-gray-50 border border-gray-200 rounded-xl space-y-2.5">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">{viewingDevice.deviceName}</h4>
                    <span className="text-gray-500">{viewingDevice.deviceType}</span>
                  </div>
                  <div>{getStatusBadge(viewingDevice.status)}</div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-gray-200/60 text-[11.5px]">
                  <div>
                    <span className="text-gray-500 block text-[10.5px]">
                      {liveSuperAdmin ? 'IMEI 1:' : 'Serial Number:'}
                    </span>
                    <span className="font-mono font-bold text-gray-800">{viewingDevice.serialNumber}</span>
                  </div>
                  {liveSuperAdmin && (
                    <>
                      <div>
                        <span className="text-gray-500 block text-[10.5px]">IMEI 2:</span>
                        <span className="font-mono font-bold text-gray-800">
                          {(viewingDevice as LiveDeviceView).imei2 || 'Unavailable'}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 block text-[10.5px]">Headwind MDM ID:</span>
                        <span className="font-mono font-bold text-gray-800">
                          {(viewingDevice as LiveDeviceView).headwindMdmDeviceId ||
                            'Unavailable'}
                        </span>
                      </div>
                    </>
                  )}
                  <div>
                    <span className="text-gray-500 block text-[10.5px]">
                      {viewingDevice.status === 'Decommissioned' &&
                      viewingDevice.allocatedBusinessId
                        ? 'Prior Business (history):'
                        : 'Allocated Business:'}
                    </span>
                    <span className="font-semibold text-gray-800 truncate block">
                      {getBusinessName(viewingDevice.allocatedBusinessId) ||
                        'Central Depot Inventory'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[10.5px]">Registered:</span>
                    <span className="text-gray-700">
                      {new Date(viewingDevice.registeredAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Active Maintenance Banner if under maintenance */}
              {viewingDevice.status === 'Under Maintenance' && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                    <Wrench size={14} className="text-amber-700" />
                    <span>Current Active Maintenance In Progress</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11.5px] text-amber-900">
                    <div>
                      <span className="text-amber-700/80 block text-[10.5px]">Reason:</span>
                      <strong>
                        {viewingDevice.maintenanceReason === 'Hardware Fault'
                          ? 'Device Fault'
                          : viewingDevice.maintenanceReason || 'Device / Diagnostic Work'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-amber-700/80 block text-[10.5px]">Expected Return:</span>
                      <strong>{viewingDevice.expectedReturnDate || 'Not specified'}</strong>
                    </div>
                  </div>
                  {viewingDevice.maintenanceNotes && (
                    <p className="text-[11px] text-amber-900/90 italic bg-amber-100/60 p-2 rounded">
                      &ldquo;{viewingDevice.maintenanceNotes}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Decommission Notice if retired */}
              {viewingDevice.status === 'Decommissioned' && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-1.5">
                  <div className="flex items-center gap-1.5 text-red-900 font-bold text-xs">
                    <XCircle size={14} className="text-red-600" />
                    <span>Device Permanently Decommissioned</span>
                  </div>
                  {viewingDevice.decommissionReason && (
                    <p className="text-[11.5px] text-red-800">
                      {viewingDevice.decommissionReason}
                    </p>
                  )}
                  {viewingDevice.decommissionedAt && (
                    <span className="text-[10.5px] text-red-600 font-mono block">
                      Retired:{' '}
                      {new Date(viewingDevice.decommissionedAt).toLocaleString()}
                    </span>
                  )}
                  {(viewingDevice.decommissionedByAdminId ||
                    viewingDevice.decommissionedBy) && (
                    <span className="text-[10.5px] text-red-700 font-mono block">
                      By:{' '}
                      {viewingDevice.decommissionedByAdminId ||
                        viewingDevice.decommissionedBy}
                    </span>
                  )}
                </div>
              )}

              {/* Maintenance History Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs">
                    <History size={14} className="text-[#0D93AA]" />
                    <span>Maintenance & Repair History</span>
                  </div>
                  <span className="text-[11px] text-gray-500 font-mono">
                    {liveSuperAdmin
                      ? liveHistoryLoading
                        ? 'Loading'
                        : liveHistoryError
                          ? 'Unavailable'
                          : `${liveHistoryRecords.length} records`
                      : `${viewingDeviceHistory.length} records`}
                  </span>
                </div>

                {liveSuperAdmin ? (
                  liveHistoryLoading ? (
                    <div
                      className="p-6 text-center bg-gray-50 border border-gray-200 rounded-xl text-gray-500"
                      role="status"
                    >
                      <p className="font-semibold text-gray-600 text-xs">
                        Loading maintenance history…
                      </p>
                    </div>
                  ) : liveHistoryError ? (
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                      <p className="font-semibold text-rose-800 text-xs">
                        Could not load maintenance history
                      </p>
                      <p className="text-[11px] text-rose-700">{liveHistoryError}</p>
                      <button
                        type="button"
                        onClick={retryLiveMaintenanceHistory}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  ) : liveHistoryRecords.length === 0 ? (
                    <div className="p-6 text-center bg-gray-50 border border-gray-200 rounded-xl text-gray-400">
                      <Wrench size={20} className="mx-auto mb-1 text-gray-300" />
                      <p className="font-semibold text-gray-600 text-xs">No maintenance records</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        This unit has not undergone any recorded maintenance events.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
                        {liveHistoryRecords.map((record) => (
                          <div
                            key={record.maintenanceRecordId}
                            className="p-3 bg-white hover:bg-gray-50/70 transition-colors space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-gray-800 text-[11px]">
                                  {record.maintenanceRecordId}
                                </span>
                                <span className="px-2 py-0.2 rounded text-[10px] font-bold bg-gray-100 text-gray-700">
                                  {record.maintenanceStatus || '—'}
                                </span>
                              </div>
                              <span className="text-[10.5px] text-gray-500">
                                {record.startDate || '—'}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                              <div>
                                <span className="text-gray-400 block text-[10px]">Device:</span>
                                <span className="font-semibold text-gray-800">
                                  {record.deviceName || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Reason:</span>
                                <span className="font-semibold text-gray-800">{record.reason}</span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Previous status:</span>
                                <span className="text-gray-700">
                                  {record.previousStatus || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Expected return:</span>
                                <span className="text-gray-700">
                                  {record.expectedReturnDate || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Completion:</span>
                                <span className="text-gray-700">
                                  {record.completionDate || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Resolution:</span>
                                <span className="text-gray-700">
                                  {record.resolutionNotes || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Resulting status:</span>
                                <span className="text-gray-700">
                                  {record.resultingStatus || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Return option:</span>
                                <span className="text-gray-700">
                                  {record.returnOption || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Previous allocation:</span>
                                <span className="text-gray-700">
                                  {record.previousAllocation?.businessId || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Resulting allocation:</span>
                                <span className="text-gray-700">
                                  {record.resultingAllocation?.businessId || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Created:</span>
                                <span className="text-gray-700">{record.createdAt || '—'}</span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Updated:</span>
                                <span className="text-gray-700">{record.updatedAt || '—'}</span>
                              </div>
                            </div>
                            <div className="text-[11px] text-gray-600 bg-gray-50 p-2 rounded border border-gray-100">
                              <strong className="text-gray-700">Notes: </strong>
                              {record.notes || '—'}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={showPreviousLiveHistoryPage}
                          disabled={liveHistoryPageIndex <= 0 || liveHistoryLoading}
                          className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          Previous history
                        </button>
                        <span className="text-[11px] text-gray-500">
                          History page {liveHistoryPageIndex + 1}
                        </span>
                        <button
                          type="button"
                          onClick={showNextLiveHistoryPage}
                          disabled={!liveHistoryNextPageToken || liveHistoryLoading}
                          className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          Next history
                        </button>
                      </div>
                    </div>
                  )
                ) : viewingDeviceHistory.length === 0 ? (
                  <div className="p-6 text-center bg-gray-50 border border-gray-200 rounded-xl text-gray-400">
                    <Wrench size={20} className="mx-auto mb-1 text-gray-300" />
                    <p className="font-semibold text-gray-600 text-xs">No maintenance records</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      This unit has not undergone any recorded maintenance events.
                    </p>
                  </div>
                ) : (
                  <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
                    {viewingDeviceHistory.map((m) => (
                      <div key={m.id} className="p-3 bg-white hover:bg-gray-50/70 transition-colors space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-gray-800 text-[11px]">{m.id}</span>
                            <span
                              className={`px-2 py-0.2 rounded text-[10px] font-bold ${
                                m.maintenanceStatus === 'In Progress'
                                  ? 'bg-amber-100 text-amber-800'
                                  : m.maintenanceStatus === 'Completed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {m.maintenanceStatus}
                            </span>
                          </div>
                          <span className="text-[10.5px] text-gray-500">
                            {new Date(m.startDate).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                          <div>
                            <span className="text-gray-400 block text-[10px]">Reason:</span>
                            <span className="font-semibold text-gray-800">
                              {m.reason === 'Hardware Fault' ? 'Device Fault' : m.reason}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-400 block text-[10px]">Performed By:</span>
                            <span className="text-gray-700">{m.performedBy}</span>
                          </div>
                          <div>
                            <span className="text-gray-400 block text-[10px]">Completion:</span>
                            <span className="text-gray-700">
                              {m.completionDate ? new Date(m.completionDate).toLocaleDateString() : '—'}
                            </span>
                          </div>
                        </div>

                        {m.notes && (
                          <div className="text-[11px] text-gray-600 bg-gray-50 p-2 rounded border border-gray-100">
                            <strong className="text-gray-700">Notes: </strong>
                            {m.notes}
                          </div>
                        )}

                        {m.resolutionNotes && (
                          <div className="text-[11px] text-emerald-800 bg-emerald-50/70 p-2 rounded border border-emerald-100">
                            <strong className="text-emerald-900">Resolution: </strong>
                            {m.resolutionNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-gray-100 shrink-0">
              <div>
                {viewingDevice.status === 'Under Maintenance' && hasAdminPermission && (
                  <button
                    type="button"
                    onClick={() => {
                      const dev = viewingDevice;
                      closeViewDetails();
                      openReturnModal(dev);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RotateCcw size={12} />
                    <span>Return to Service</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={closeViewDetails}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL: ENROLL / ADD DEVICE */}
      {/* ========================================== */}
      {showRegisterModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {liveSuperAdmin ? 'Add Device' : 'Enroll Device'}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {liveSuperAdmin
                    ? 'Register into the Global Device Repository. TellerBud Device ID is assigned on success.'
                    : 'Assign official system identifier and catalog device.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isSubmittingRegister && setShowRegisterModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegisterDevice} className="space-y-3.5 text-xs">
              {!liveSuperAdmin && (
                <div>
                  <label className="block text-gray-700 font-semibold mb-1">
                    Device ID (System Generated)
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={nextGeneratedDevId}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-100 text-gray-600 font-mono font-bold cursor-not-allowed"
                  />
                </div>
              )}

              <div>
                <label className="block text-gray-700 font-semibold mb-1">
                  Device Model <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Verifone P400 Terminal A1"
                  value={registerForm.deviceName}
                  onChange={(e) =>
                    setRegisterForm({ ...registerForm, deviceName: e.target.value })
                  }
                  disabled={isSubmittingRegister}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-gray-700 font-semibold mb-1">
                  Device Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={registerForm.deviceType}
                  onChange={(e) =>
                    setRegisterForm({
                      ...registerForm,
                      deviceType: e.target.value as DeviceType,
                    })
                  }
                  disabled={isSubmittingRegister}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] cursor-pointer disabled:opacity-60"
                >
                  <option value="POS Terminal">POS Terminal</option>
                  <option value="mPOS">mPOS</option>
                  <option value="Biometric Scanner">Biometric Scanner</option>
                  <option value="PIN Pad">PIN Pad</option>
                  <option value="Smartphone Terminal">Smartphone Terminal</option>
                </select>
              </div>

              {liveSuperAdmin ? (
                <>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      IMEI 1 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      pattern="\d{15}"
                      maxLength={15}
                      placeholder="15-digit IMEI"
                      value={registerForm.imei1}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          imei1: e.target.value.replace(/\D/g, '').slice(0, 15),
                        })
                      }
                      disabled={isSubmittingRegister}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      IMEI 2 <span className="text-gray-400 font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{15}"
                      maxLength={15}
                      placeholder="15-digit IMEI"
                      value={registerForm.imei2}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          imei2: e.target.value.replace(/\D/g, '').slice(0, 15),
                        })
                      }
                      disabled={isSubmittingRegister}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      Headwind MDM Device ID{' '}
                      <span className="text-gray-400 font-normal">(optional)</span>
                    </label>
                    <input
                      type="text"
                      maxLength={128}
                      placeholder="Headwind MDM identifier"
                      value={registerForm.headwindMdmDeviceId}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          headwindMdmDeviceId: e.target.value,
                        })
                      }
                      disabled={isSubmittingRegister}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] disabled:opacity-60"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      Serial Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SN-VERIFONE-990022"
                      value={registerForm.serialNumber}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          serialNumber: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA]"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      Initial Business Allocation
                    </label>
                    <select
                      value={registerForm.businessId}
                      onChange={(e) =>
                        setRegisterForm({
                          ...registerForm,
                          businessId: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] cursor-pointer"
                    >
                      <option value="UNALLOCATED">
                        Central Depot Inventory (Unallocated)
                      </option>
                      {registeredBusinesses.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {registerFormError && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{registerFormError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  disabled={isSubmittingRegister}
                  className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRegister}
                  className="px-4 py-2 text-white bg-[#0D93AA] hover:bg-[#0B7C90] rounded-lg font-semibold shadow-2xs cursor-pointer transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isSubmittingRegister
                    ? 'Saving…'
                    : liveSuperAdmin
                      ? 'Register Device'
                      : 'Enroll Device'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL: ALLOCATE TO BUSINESS (live qty) / REALLOCATE (mock) */}
      {/* ========================================== */}
      {showAllocateModal && (liveSuperAdmin || selectedDevice) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {liveSuperAdmin
                    ? 'Allocate to Business'
                    : selectedDevice?.status === 'Assigned'
                      ? 'Reallocate Device'
                      : 'Allocate Device'}
                </h3>
                {liveSuperAdmin && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Pull Available devices from the Global depot (
                    {depotCount} available).
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  !isSubmittingAllocation && setShowAllocateModal(false)
                }
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmAllocation} className="space-y-3.5 text-xs">
              {liveSuperAdmin ? (
                <>
                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      Active Business <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={targetBusinessId}
                      onChange={(e) => {
                        if (allocationUncertain) return;
                        setTargetBusinessId(e.target.value);
                      }}
                      disabled={
                        isSubmittingAllocation ||
                        isLoadingBusinesses ||
                        allocationUncertain
                      }
                      required
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] cursor-pointer disabled:opacity-60"
                    >
                      <option value="" disabled>
                        {isLoadingBusinesses
                          ? 'Loading Active Businesses…'
                          : businessesLoadError
                            ? 'Active Businesses could not be loaded'
                            : registeredBusinesses.length === 0
                              ? 'No Active Businesses'
                              : 'Select an Active Business'}
                      </option>
                      {!isLoadingBusinesses &&
                        !businessesLoadError &&
                        registeredBusinesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.id})
                          </option>
                        ))}
                    </select>
                    {businessesLoadError && !isLoadingBusinesses && (
                      <div className="flex items-start justify-between gap-2 mt-1.5">
                        <p className="text-[11px] text-red-700 font-medium leading-snug">
                          {businessesLoadError}
                        </p>
                        <button
                          type="button"
                          onClick={() => void loadLiveActiveBusinesses()}
                          disabled={isSubmittingAllocation || allocationUncertain}
                          className="text-[11px] font-semibold text-[#0D93AA] hover:text-[#0B7C90] cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-gray-700 font-semibold mb-1">
                      Quantity <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.min(MAX_DEVICE_ALLOCATION_QUANTITY, Math.max(depotCount, 1))}
                      required
                      value={allocateQuantity}
                      onChange={(e) => {
                        if (allocationUncertain) return;
                        setAllocateQuantity(
                          Math.max(1, Number.parseInt(e.target.value, 10) || 1)
                        );
                      }}
                      disabled={isSubmittingAllocation || allocationUncertain}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 font-mono focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] disabled:opacity-60"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      Max {MAX_DEVICE_ALLOCATION_QUANTITY} per request · Global
                      depot Available: {depotCount}
                    </p>
                  </div>

                  {allocationUncertain && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <p className="font-medium leading-snug">
                        Prior result was uncertain. Retry uses the same
                        idempotency key and payload.
                      </p>
                    </div>
                  )}
                </>
              ) : (
                selectedDevice && (
                  <>
                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1">
                      <div className="font-bold text-gray-900 text-sm">
                        {selectedDevice.deviceName}
                      </div>
                      <div className="text-gray-500 font-mono text-[11px] flex items-center gap-2">
                        <span className="font-semibold text-gray-700">
                          {selectedDevice.deviceId || selectedDevice.id}
                        </span>
                        <span>•</span>
                        <span>{selectedDevice.deviceType}</span>
                        <span>•</span>
                        <span>{selectedDevice.serialNumber}</span>
                      </div>
                      <div className="text-[11px] text-gray-600 mt-1">
                        Current:{' '}
                        <strong className="text-gray-800">
                          {getBusinessName(selectedDevice.allocatedBusinessId) ||
                            'Central Depot Inventory'}
                        </strong>
                      </div>
                    </div>

                    <div>
                      <label className="block text-gray-700 font-semibold mb-1">
                        Target Business Assignment{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={targetBusinessId}
                        onChange={(e) => setTargetBusinessId(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA] cursor-pointer"
                      >
                        <option value="UNALLOCATED">
                          Central Depot Inventory (Unallocated)
                        </option>
                        {registeredBusinesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-gray-700 font-semibold mb-1">
                        Reallocation Reason
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Deployment for agency counter expansion"
                        value={allocationReason}
                        onChange={(e) => setAllocationReason(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#0D93AA] focus:border-[#0D93AA]"
                      />
                    </div>
                  </>
                )
              )}

              {allocateFormError && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{allocateFormError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAllocateModal(false)}
                  disabled={isSubmittingAllocation}
                  className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingAllocation ||
                    (liveSuperAdmin &&
                      (isLoadingBusinesses ||
                        Boolean(businessesLoadError) ||
                        !targetBusinessId ||
                        registeredBusinesses.length === 0))
                  }
                  className="px-4 py-2 text-white bg-[#0D93AA] hover:bg-[#0B7C90] rounded-lg font-semibold shadow-2xs cursor-pointer transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isSubmittingAllocation
                    ? allocationUncertain
                      ? 'Retrying…'
                      : 'Allocating…'
                    : allocationUncertain
                      ? 'Retry Allocation'
                      : 'Confirm Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL: DECOMMISSION DEVICE */}
      {/* ========================================== */}
      {showDecommissionModal && selectedDeviceForDecommission && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3 border-b border-gray-100 pb-3">
              <div className="p-2.5 bg-red-50 text-red-600 rounded-xl border border-red-100 shrink-0">
                <XCircle size={22} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-gray-900 text-base">
                  Decommission Device?
                </h3>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  Permanently remove{' '}
                  <strong className="text-gray-900">
                    {selectedDeviceForDecommission.deviceName}
                  </strong>{' '}
                  (
                  <span className="font-mono">
                    {selectedDeviceForDecommission.deviceId ||
                      selectedDeviceForDecommission.id}
                  </span>
                  ) from allocatable stock. This cannot be undone for
                  allocation or assignment.
                </p>
              </div>
            </div>

            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 font-medium">Device ID:</span>
                <span className="font-mono font-bold text-gray-800 text-right">
                  {selectedDeviceForDecommission.deviceId ||
                    selectedDeviceForDecommission.id}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 font-medium">Serial / IMEI:</span>
                <span className="font-mono text-gray-700 text-right">
                  {selectedDeviceForDecommission.serialNumber}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 font-medium">Status:</span>
                <span className="font-semibold text-gray-800 text-right">
                  {decommissionExpectedStatus ||
                    selectedDeviceForDecommission.status}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 font-medium">
                  Current Business:
                </span>
                <span className="font-semibold text-gray-800 text-right">
                  {getBusinessName(
                    selectedDeviceForDecommission.allocatedBusinessId
                  ) || 'Central Depot Inventory'}
                </span>
              </div>
            </div>

            <div className="p-3 bg-red-50 border border-red-200/90 rounded-xl flex items-start gap-2.5 text-red-900">
              <AlertTriangle
                size={16}
                className="text-red-600 shrink-0 mt-0.5"
              />
              <p className="text-[11.5px] leading-relaxed">
                {selectedDeviceForDecommission.status === 'Assigned' ? (
                  <>
                    <strong>Assigned device:</strong> Decommissioning will end
                    the current Agent assignment and permanently remove this
                    device from allocatable stock.
                  </>
                ) : selectedDeviceForDecommission.status ===
                  'Under Maintenance' ? (
                  <>
                    <strong>Under Maintenance:</strong> Decommissioning will
                    close the open maintenance record and permanently remove
                    this device from allocatable stock.
                  </>
                ) : (
                  <>
                    <strong>Notice:</strong> Decommissioning permanently removes
                    this device from allocatable stock. Any retained Business
                    allocation is kept as history only.
                  </>
                )}
              </p>
            </div>

            <form
              onSubmit={handleConfirmDecommission}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-gray-700 font-semibold mb-1">
                  Reason for decommissioning{' '}
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Touchscreen failure, battery swelling, device returned for warranty repair..."
                  value={decommissionReason}
                  onChange={(e) => setDecommissionReason(e.target.value)}
                  disabled={isDecommissioning}
                  className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg text-gray-900 focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500 resize-none disabled:opacity-60"
                />
              </div>

              {decommissionStaleNotice && (
                <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">
                    {decommissionStaleNotice}
                  </p>
                </div>
              )}

              {decommissionFormError && (
                <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-red-800 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">
                    {decommissionFormError}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowDecommissionModal(false)}
                  disabled={isDecommissioning}
                  className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!decommissionReason.trim() || isDecommissioning}
                  className="px-4 py-2 text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg font-semibold shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isDecommissioning
                    ? 'Decommissioning…'
                    : 'Confirm Decommission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDeviceAllocationPage;
