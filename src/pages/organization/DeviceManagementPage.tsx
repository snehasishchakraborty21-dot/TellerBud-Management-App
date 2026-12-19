import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  X,
  Wifi,
  Cpu,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isLiveFirebaseBusinessAdminSession } from '../../auth/liveOwnerSession';
import { organizationService } from '../../services/organizationService';
import {
  assignBusinessDeviceToAgent,
  listAllBusinessDevices,
  reassignBusinessDeviceToAgent,
  unmapBusinessDevice,
} from '../../services/businessDevicesService';
import { listAllBusinessStaff } from '../../services/businessStaffService';
import { listAllBusinessStores } from '../../services/businessStoresService';
import { listAllBusinessBooths } from '../../services/businessBoothsService';
import {
  isBusinessDeviceAssignable,
  isDeviceAssignedToOtherAgentError,
  isStaleDeviceAssignmentError,
  mapBusinessDevicesError,
} from '../../auth/businessDevices';
import type { BusinessDeviceListItem } from '../../types/businessDevices';
import { DEVICE_ASSIGNMENT_ID_PATTERN } from '../../types/businessDevices';
import type { BusinessStaffListItem } from '../../types/businessStaff';
import type { BusinessStoreListItem } from '../../types/businessStores';
import type { BusinessBoothListItem } from '../../types/businessBooths';
import {
  DeviceWithDetails,
  StoreWithStats,
  BoothWithDetails,
  OrgUser,
  DeviceStatus,
} from '../../types/organization';
import { BusinessAdminDevicesMonitor } from '../../components/organization/BusinessAdminDevicesMonitor';
import { BusinessAdminDeviceDetailPanel } from '../../components/organization/BusinessAdminDeviceDetailPanel';

type DeviceRow = DeviceWithDetails & {
  imei1?: string | null;
  activeDeviceAssignmentId?: string | null;
  /** Explicit null from listBusinessDevices clears prior placement. */
  storeId?: string | null;
  storeName?: string | null;
  boothId?: string | null;
  boothName?: string | null;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
};

type LiveAssignMode = 'assign' | 'reassign';

/**
 * Map inventory row as-is. null store/booth names are authoritative —
 * do not fill placement from Store/Booth catalogs.
 */
function mapLiveDeviceToRow(device: BusinessDeviceListItem): DeviceRow {
  return {
    id: device.deviceId,
    deviceId: device.deviceId,
    deviceName: device.deviceName || device.deviceModel,
    deviceType: device.deviceType,
    serialNumber: device.serialNumber || device.imei1,
    imei1: device.imei1,
    allocatedBusinessId: device.allocatedBusinessId,
    status: (device.status as DeviceStatus) || 'Available',
    registeredAt: device.registeredAt || '',
    registeredBy: '',
    updatedAt: device.updatedAt || undefined,
    storeId: device.storeId,
    storeName: device.storeName,
    boothId: device.boothId,
    boothName: device.boothName,
    assignedStaffId: device.assignedStaffId,
    assignedStaffName: device.assignedStaffName,
    activeDeviceAssignmentId: device.activeDeviceAssignmentId,
  };
}

function hasLiveBoothPlacement(device: DeviceRow): boolean {
  return !!(device.boothName && device.boothName.trim());
}

function hasLiveStorePlacement(device: DeviceRow): boolean {
  return !!(device.storeName && device.storeName.trim());
}

function staffDisplayName(staff: BusinessStaffListItem): string {
  return `${staff.firstName} ${staff.lastName}`.trim() || staff.staffId;
}

export const DeviceManagementPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { deviceId } = useParams<{ deviceId?: string }>();
  const navigate = useNavigate();

  // Live Firebase BA: BA device callables only — never mount Owner mutations or demo.
  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return (
      <div className="h-full min-h-0 p-4 sm:p-6 lg:p-8 space-y-4 w-full">
        {deviceId ? (
          <BusinessAdminDeviceDetailPanel
            deviceId={deviceId}
            onBack={() => navigate('/business-owner/organization/devices')}
          />
        ) : (
          <BusinessAdminDevicesMonitor />
        )}
      </div>
    );
  }

  return <DeviceManagementPageBody />;
};

const DeviceManagementPageBody: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const liveOwnerDevices =
    currentUser?.role === 'business_owner' &&
    currentUser.authSource === 'firebase';
  const sessionKey = `${currentUser?.uid || ''}|${currentUser?.businessId || ''}|${currentUser?.authSource || ''}`;
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;
  const liveDevicesRequestIdRef = useRef(0);
  const liveCatalogRequestIdRef = useRef(0);

  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [stores, setStores] = useState<StoreWithStats[]>([]);
  const [booths, setBooths] = useState<BoothWithDetails[]>([]);
  const [users, setUsers] = useState<OrgUser[]>([]);

  const [liveStores, setLiveStores] = useState<BusinessStoreListItem[]>([]);
  const [liveBooths, setLiveBooths] = useState<BusinessBoothListItem[]>([]);
  const [liveAgents, setLiveAgents] = useState<BusinessStaffListItem[]>([]);

  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const [devicesLoadError, setDevicesLoadError] = useState<string | null>(null);
  const [refreshFailedAfterWrite, setRefreshFailedAfterWrite] = useState(false);
  const [isRetryRefreshingDevices, setIsRetryRefreshingDevices] =
    useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingAssignCatalog, setIsLoadingAssignCatalog] = useState(false);

  const parseStatusParam = (param: string | null): 'All' | DeviceStatus => {
    if (!param) return 'All';
    const lower = param.toLowerCase();
    if (lower.includes('avail') || lower.includes('unmap')) return 'Available';
    if (lower.includes('assign')) return 'Assigned';
    return 'All';
  };

  const [statusFilter, setStatusFilter] = useState<'All' | DeviceStatus>(() =>
    parseStatusParam(searchParams.get('status'))
  );
  const [storeFilter, setStoreFilter] = useState<string>('All');
  const [boothFilter, setBoothFilter] = useState<string>('All');

  useEffect(() => {
    const status = searchParams.get('status');
    if (status) {
      setStatusFilter(parseStatusParam(status));
    }
  }, [searchParams]);

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [liveAssignMode, setLiveAssignMode] =
    useState<LiveAssignMode>('assign');
  const [targetDevice, setTargetDevice] = useState<DeviceRow | null>(null);
  const [expectedAssignmentId, setExpectedAssignmentId] = useState('');
  const [assignForm, setAssignForm] = useState({
    storeId: '',
    boothId: '',
    assignedStaffUserId: '',
    reason: '',
  });
  const [assignFormError, setAssignFormError] = useState<string | null>(null);
  const [staleAssignmentNotice, setStaleAssignmentNotice] = useState<
    string | null
  >(null);
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);

  const [showUnmapModal, setShowUnmapModal] = useState(false);
  const [unmapReason, setUnmapReason] = useState('');
  const [unmapFormError, setUnmapFormError] = useState<string | null>(null);
  const [isUnmapping, setIsUnmapping] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadLiveDevices = useCallback(async (quiet = false) => {
    const requestId = ++liveDevicesRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === liveDevicesRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    if (!quiet) {
      setIsLoadingDevices(true);
      setDevicesLoadError(null);
    }
    try {
      const rows = await listAllBusinessDevices();
      if (!isCurrent()) return false;
      setDevices(rows.map(mapLiveDeviceToRow));
      setDevicesLoadError(null);
      setRefreshFailedAfterWrite(false);
      return true;
    } catch (err) {
      if (!quiet && isCurrent()) {
        setDevicesLoadError(mapBusinessDevicesError(err).message);
      }
      return false;
    } finally {
      if (!quiet && isCurrent()) setIsLoadingDevices(false);
    }
  }, []);

  const loadLiveCatalog = useCallback(async () => {
    const requestId = ++liveCatalogRequestIdRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === liveCatalogRequestIdRef.current &&
      keyAtStart === sessionKeyRef.current;
    setIsLoadingAssignCatalog(true);
    try {
      const [storeRows, agentRows] = await Promise.all([
        listAllBusinessStores({ status: 'Active' }),
        listAllBusinessStaff({ role: 'agent', status: 'Active' }),
      ]);
      if (!isCurrent()) return;
      const boothPages = await Promise.all(
        storeRows.map((store) =>
          listAllBusinessBooths({
            storeId: store.storeId,
            status: 'Active',
          })
        )
      );
      if (!isCurrent()) return;
      setLiveStores(storeRows);
      setLiveBooths(boothPages.flat());
      setLiveAgents(agentRows);
    } catch {
      if (!isCurrent()) return;
      setLiveStores([]);
      setLiveBooths([]);
      setLiveAgents([]);
    } finally {
      if (isCurrent()) setIsLoadingAssignCatalog(false);
    }
  }, []);

  const loadMockData = useCallback(() => {
    if (!currentUser) return;
    setDevices(
      organizationService
        .getDevices(currentUser)
        .filter((d) => d.status !== 'Decommissioned')
    );
    setStores(organizationService.getStores(currentUser));
    setBooths(organizationService.getBooths(currentUser));
    setUsers(organizationService.getUsers(currentUser));
    setDevicesLoadError(null);
    setIsLoadingDevices(false);
  }, [currentUser]);

  useEffect(() => {
    if (liveOwnerDevices) {
      void loadLiveDevices();
      void loadLiveCatalog();
      return;
    }
    loadMockData();
    const unsubscribe = organizationService.subscribe(() => {
      loadMockData();
    });
    return () => unsubscribe();
  }, [
    liveOwnerDevices,
    sessionKey,
    loadLiveDevices,
    loadLiveCatalog,
    loadMockData,
  ]);

  const storeOptions = useMemo(() => {
    if (liveOwnerDevices) {
      return liveStores.map((s) => ({
        id: s.storeId,
        storeName: s.storeName,
        storeNumber: s.storeNumber,
        status: s.status,
      }));
    }
    return stores
      .filter((s) => s.status === 'Active')
      .map((s) => ({
        id: s.id,
        storeName: s.storeName,
        storeNumber: s.storeNumber,
        status: s.status,
      }));
  }, [liveOwnerDevices, liveStores, stores]);

  const boothOptions = useMemo(() => {
    if (liveOwnerDevices) {
      return liveBooths.map((b) => ({
        id: b.boothId,
        storeId: b.storeId,
        boothName: b.boothName,
        boothNumber: b.boothNumber,
        status: b.status,
      }));
    }
    return booths
      .filter((b) => b.status === 'Active')
      .map((b) => ({
        id: b.id,
        storeId: b.storeId,
        boothName: b.boothName,
        boothNumber: b.boothNumber,
        status: b.status,
      }));
  }, [liveOwnerDevices, liveBooths, booths]);

  const resolveStoreName = useCallback(
    (storeId: string | null | undefined, fallback?: string | null) => {
      if (fallback) return fallback;
      if (!storeId) return null;
      const found = storeOptions.find((s) => s.id === storeId);
      return found?.storeName || storeId;
    },
    [storeOptions]
  );

  const resolveBoothName = useCallback(
    (boothId: string | null | undefined, fallback?: string | null) => {
      if (fallback) return fallback;
      if (!boothId) return null;
      const found = boothOptions.find((b) => b.id === boothId);
      return found?.boothName || boothId;
    },
    [boothOptions]
  );

  /** Active Agents that already have Booth placement (assignable targets). */
  const assignableAgents = useMemo(() => {
    return liveAgents
      .filter(
        (a) =>
          a.role === 'agent' &&
          a.status === 'Active' &&
          !!a.storeId &&
          !!a.boothId
      )
      .map((a) => ({
        ...a,
        placementStoreName: resolveStoreName(a.storeId),
        placementBoothName: resolveBoothName(a.boothId),
      }))
      .sort((a, b) =>
        staffDisplayName(a).localeCompare(staffDisplayName(b), undefined, {
          sensitivity: 'base',
        })
      );
  }, [liveAgents, resolveStoreName, resolveBoothName]);

  /** Reassign picker: prefer other Agents; fall back to full eligible list. */
  const reassignAgents = useMemo(() => {
    const currentStaffId = (targetDevice?.assignedStaffId || '').trim();
    if (!currentStaffId) return assignableAgents;
    const others = assignableAgents.filter(
      (a) => a.staffId !== currentStaffId
    );
    return others.length > 0 ? others : assignableAgents;
  }, [assignableAgents, targetDevice?.assignedStaffId]);

  const liveAgentOptions =
    liveAssignMode === 'reassign' ? reassignAgents : assignableAgents;

  const selectedLiveAgent = useMemo(() => {
    if (!liveOwnerDevices || !assignForm.assignedStaffUserId) return null;
    return (
      liveAgentOptions.find(
        (a) => a.staffId === assignForm.assignedStaffUserId
      ) || null
    );
  }, [liveOwnerDevices, assignForm.assignedStaffUserId, liveAgentOptions]);

  const operationalDevices = devices.filter(
    (d) => d.status !== 'Decommissioned'
  );

  const assignedDevices = operationalDevices.filter((d) =>
    liveOwnerDevices
      ? d.status === 'Assigned'
      : d.status === 'Assigned' && !!d.boothId
  ).length;
  const availableDevices = operationalDevices.filter((d) =>
    liveOwnerDevices
      ? isBusinessDeviceAssignable(d.status)
      : d.status === 'Available' || d.status === 'Unmapped' || !d.boothId
  ).length;
  const totalDevices = liveOwnerDevices
    ? operationalDevices.length
    : assignedDevices + availableDevices;

  const filteredDevices = operationalDevices.filter((d) => {
    if (statusFilter !== 'All') {
      if (statusFilter === 'Available' || statusFilter === 'Unmapped') {
        if (liveOwnerDevices) {
          if (!isBusinessDeviceAssignable(d.status)) return false;
        } else if (
          d.status !== 'Available' &&
          d.status !== 'Unmapped' &&
          d.boothId
        ) {
          return false;
        }
      } else if (d.status !== statusFilter) {
        return false;
      }
    }
    if (storeFilter !== 'All' && d.storeId !== storeFilter) return false;
    if (boothFilter !== 'All' && d.boothId !== boothFilter) return false;
    return true;
  });

  const availableBoothsForFilter =
    storeFilter !== 'All'
      ? boothOptions.filter((b) => b.storeId === storeFilter)
      : boothOptions;

  const handleRefresh = () => {
    setIsRefreshing(true);
    setFeedback(null);
    if (liveOwnerDevices) {
      void (async () => {
        await loadLiveDevices();
        await loadLiveCatalog();
        setIsRefreshing(false);
      })();
      return;
    }
    loadMockData();
    setTimeout(() => setIsRefreshing(false), 400);
  };

  const handleRetryDevicesRefresh = async () => {
    if (!liveOwnerDevices || isRetryRefreshingDevices) return;
    setIsRetryRefreshingDevices(true);
    try {
      const ok = await loadLiveDevices(true);
      if (ok) {
        setRefreshFailedAfterWrite(false);
        setFeedback({
          type: 'success',
          message: 'Device inventory refreshed.',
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

  const applyDeviceRow = (device: BusinessDeviceListItem) => {
    const mapped = mapLiveDeviceToRow(device);
    setDevices((prev) => {
      const without = prev.filter((d) => d.id !== mapped.id);
      return [mapped, ...without];
    });
    return mapped;
  };

  const reloadDeviceAfterStale = async (
    deviceId: string
  ): Promise<DeviceRow | null> => {
    const ok = await loadLiveDevices(true);
    if (!ok) return null;
    // Read from the latest list via a quiet reload already applied to state;
    // fetch once more from service for an authoritative row.
    try {
      const rows = await listAllBusinessDevices();
      const found = rows.find((d) => d.deviceId === deviceId) || null;
      if (!found) return null;
      return applyDeviceRow(found);
    } catch {
      return null;
    }
  };

  const handleStaleAssignment = async (
    deviceId: string,
    context: 'unmap' | 'reassign'
  ) => {
    const refreshed = await reloadDeviceAfterStale(deviceId);
    if (!refreshed) {
      const msg =
        'Device assignment changed, but inventory refresh failed. Retry refresh, then review the current assignment before submitting again.';
      if (context === 'unmap') setUnmapFormError(msg);
      else setAssignFormError(msg);
      setRefreshFailedAfterWrite(true);
      return;
    }

    setTargetDevice(refreshed);
    const nextExpected = (refreshed.activeDeviceAssignmentId || '').trim();
    setExpectedAssignmentId(nextExpected);

    const holder = refreshed.assignedStaffName || refreshed.assignedStaffId;
    const booth = hasLiveBoothPlacement(refreshed)
      ? refreshed.boothName!.trim()
      : 'No current Booth.';
    const store = hasLiveStorePlacement(refreshed)
      ? refreshed.storeName!.trim()
      : '—';

    if (refreshed.status !== 'Assigned' || !nextExpected) {
      const msg = `Device ${deviceId} is no longer Assigned (${refreshed.status}). Close this dialog and review the inventory before trying again.`;
      setStaleAssignmentNotice(msg);
      if (context === 'unmap') setUnmapFormError(msg);
      else setAssignFormError(msg);
      return;
    }

    const reviewMsg = `Assignment changed. Current holder: ${holder || 'Unknown'} · ${booth}${store !== '—' ? ` (${store})` : ''}. Assignment ${nextExpected}. Review this before submitting again.`;
    setStaleAssignmentNotice(reviewMsg);
    if (context === 'unmap') {
      setUnmapFormError(reviewMsg);
    } else {
      setAssignFormError(reviewMsg);
      const nextAgents = assignableAgents.filter(
        (a) => a.staffId !== (refreshed.assignedStaffId || '')
      );
      const picker = nextAgents.length > 0 ? nextAgents : assignableAgents;
      setAssignForm((prev) => ({
        ...prev,
        assignedStaffUserId:
          picker.find((a) => a.staffId !== refreshed.assignedStaffId)
            ?.staffId ||
          picker[0]?.staffId ||
          '',
      }));
    }
  };

  const openAssignOrMove = (device: DeviceRow) => {
    setTargetDevice(device);
    setAssignFormError(null);
    setStaleAssignmentNotice(null);
    setExpectedAssignmentId('');
    setLiveAssignMode('assign');
    if (liveOwnerDevices) {
      setAssignForm({
        storeId: '',
        boothId: '',
        assignedStaffUserId: assignableAgents[0]?.staffId || '',
        reason: '',
      });
      setShowAssignModal(true);
      void loadLiveCatalog();
      return;
    }
    setAssignForm({
      storeId: device.storeId || stores[0]?.id || '',
      boothId: device.boothId || '',
      assignedStaffUserId: device.assignedStaffId || '',
      reason: '',
    });
    setShowAssignModal(true);
  };

  const openReassign = (device: DeviceRow) => {
    if (!liveOwnerDevices) return;
    const assignmentId = (device.activeDeviceAssignmentId || '').trim();
    if (
      device.status !== 'Assigned' ||
      !DEVICE_ASSIGNMENT_ID_PATTERN.test(assignmentId)
    ) {
      setFeedback({
        type: 'error',
        message:
          'This device has no active assignment ID. Refresh inventory and try again.',
      });
      return;
    }
    setTargetDevice(device);
    setExpectedAssignmentId(assignmentId);
    setLiveAssignMode('reassign');
    setAssignFormError(null);
    setStaleAssignmentNotice(null);
    const others = assignableAgents.filter(
      (a) => a.staffId !== device.assignedStaffId
    );
    const picker = others.length > 0 ? others : assignableAgents;
    setAssignForm({
      storeId: '',
      boothId: '',
      assignedStaffUserId: picker[0]?.staffId || '',
      reason: '',
    });
    setShowAssignModal(true);
    void loadLiveCatalog();
  };

  const handleConfirmAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !targetDevice || isSubmittingAssign) return;
    setFeedback(null);
    setAssignFormError(null);

    if (liveOwnerDevices) {
      if (!assignForm.assignedStaffUserId) {
        setAssignFormError('Select an Active Agent with Booth placement.');
        return;
      }

      if (liveAssignMode === 'reassign') {
        if (!DEVICE_ASSIGNMENT_ID_PATTERN.test(expectedAssignmentId)) {
          setAssignFormError(
            'Missing expected assignment ID. Close and reopen Reassign after refreshing.'
          );
          return;
        }
        setIsSubmittingAssign(true);
        try {
          const receipt = await reassignBusinessDeviceToAgent({
            deviceId: targetDevice.deviceId || targetDevice.id,
            expectedAssignmentId,
            staffId: assignForm.assignedStaffUserId,
            reason: assignForm.reason || null,
          });
          applyDeviceRow(receipt.device);
          setShowAssignModal(false);
          setStaleAssignmentNotice(null);
          const retryNote = receipt.created
            ? ''
            : ' Reassignment already matched this request.';
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} reassigned to ${receipt.assignment.staffName} at ${receipt.assignment.boothName} (${receipt.assignment.storeName}).${retryNote}`,
          });
          const refreshed = await loadLiveDevices(true);
          if (!refreshed) {
            setRefreshFailedAfterWrite(true);
            setFeedback({
              type: 'success',
              message: `Device ${receipt.device.deviceId} reassigned, but inventory refresh failed. Retry refresh without reassigning again.`,
            });
          }
        } catch (err) {
          const mapped = mapBusinessDevicesError(err);
          if (isStaleDeviceAssignmentError(mapped)) {
            await handleStaleAssignment(
              targetDevice.deviceId || targetDevice.id,
              'reassign'
            );
          } else {
            setAssignFormError(mapped.message);
          }
        } finally {
          setIsSubmittingAssign(false);
        }
        return;
      }

      setIsSubmittingAssign(true);
      try {
        const receipt = await assignBusinessDeviceToAgent({
          deviceId: targetDevice.deviceId || targetDevice.id,
          staffId: assignForm.assignedStaffUserId,
          reason: assignForm.reason || null,
        });
        applyDeviceRow(receipt.device);
        setShowAssignModal(false);
        const retryNote = receipt.created
          ? ''
          : ' Assignment already matched this request.';
        setFeedback({
          type: 'success',
          message: `Device ${receipt.device.deviceId} assigned to ${receipt.assignment.staffName} at ${receipt.assignment.boothName} (${receipt.assignment.storeName}).${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} assigned, but inventory refresh failed. Retry refresh without assigning again.`,
          });
        }
      } catch (err) {
        const mapped = mapBusinessDevicesError(err);
        if (isDeviceAssignedToOtherAgentError(mapped)) {
          setAssignFormError(mapped.message);
          setFeedback({ type: 'error', message: mapped.message });
          void loadLiveDevices(true);
        } else {
          setAssignFormError(mapped.message);
        }
      } finally {
        setIsSubmittingAssign(false);
      }
      return;
    }

    const isMove = !!targetDevice.boothId;
    let res;
    if (isMove) {
      res = organizationService.moveDevice(currentUser, {
        deviceId: targetDevice.id,
        newStoreId: assignForm.storeId,
        newBoothId: assignForm.boothId,
        reason: assignForm.reason || 'Relocated to branch counter booth',
      });
    } else {
      res = organizationService.assignDevice(currentUser, {
        deviceId: targetDevice.id,
        storeId: assignForm.storeId,
        boothId: assignForm.boothId,
        staffUserId: assignForm.assignedStaffUserId || '',
        reason: assignForm.reason || 'Device mapped to service booth',
      });
    }

    if (!res.success) {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to map device.',
      });
      return;
    }

    loadMockData();
    setFeedback({
      type: 'success',
      message: `Device ${targetDevice.deviceName} (${targetDevice.serialNumber}) successfully mapped.`,
    });
    setShowAssignModal(false);
  };

  const openUnmap = (device: DeviceRow) => {
    if (liveOwnerDevices) {
      const assignmentId = (device.activeDeviceAssignmentId || '').trim();
      if (
        device.status !== 'Assigned' ||
        !DEVICE_ASSIGNMENT_ID_PATTERN.test(assignmentId)
      ) {
        setFeedback({
          type: 'error',
          message:
            'This device has no active assignment ID. Refresh inventory and try again.',
        });
        return;
      }
      setTargetDevice(device);
      setExpectedAssignmentId(assignmentId);
      setUnmapReason('');
      setUnmapFormError(null);
      setStaleAssignmentNotice(null);
      setShowUnmapModal(true);
      return;
    }
    if (!device.boothId || device.status !== 'Assigned') {
      setFeedback({
        type: 'error',
        message: 'This device is already unmapped.',
      });
      return;
    }
    setTargetDevice(device);
    setShowUnmapModal(true);
  };

  const handleConfirmUnmap = async () => {
    if (!currentUser || !targetDevice || isUnmapping) return;

    if (liveOwnerDevices) {
      if (!DEVICE_ASSIGNMENT_ID_PATTERN.test(expectedAssignmentId)) {
        setUnmapFormError(
          'Missing expected assignment ID. Close and reopen Unmap after refreshing.'
        );
        return;
      }
      setIsUnmapping(true);
      setFeedback(null);
      setUnmapFormError(null);
      try {
        const receipt = await unmapBusinessDevice({
          deviceId: targetDevice.deviceId || targetDevice.id,
          expectedAssignmentId,
          reason: unmapReason || null,
        });
        applyDeviceRow(receipt.device);
        setShowUnmapModal(false);
        setStaleAssignmentNotice(null);
        const retryNote = receipt.created
          ? ''
          : ' Unmap already matched this request.';
        setFeedback({
          type: 'success',
          message: `Device ${receipt.device.deviceId} unmapped and returned to Business inventory.${retryNote}`,
        });
        const refreshed = await loadLiveDevices(true);
        if (!refreshed) {
          setRefreshFailedAfterWrite(true);
          setFeedback({
            type: 'success',
            message: `Device ${receipt.device.deviceId} unmapped, but inventory refresh failed. Retry refresh without unmapping again.`,
          });
        }
      } catch (err) {
        const mapped = mapBusinessDevicesError(err);
        if (isStaleDeviceAssignmentError(mapped)) {
          await handleStaleAssignment(
            targetDevice.deviceId || targetDevice.id,
            'unmap'
          );
        } else {
          setUnmapFormError(mapped.message);
        }
      } finally {
        setIsUnmapping(false);
      }
      return;
    }

    if (!targetDevice.boothId || targetDevice.status !== 'Assigned') {
      setShowUnmapModal(false);
      setFeedback({
        type: 'error',
        message: 'This device is already unmapped.',
      });
      return;
    }

    setIsUnmapping(true);
    setFeedback(null);

    try {
      const res = organizationService.unmapDevice(
        currentUser,
        targetDevice.id,
        'Device unmapped by Business Owner'
      );

      if (!res.success) {
        setFeedback({
          type: 'error',
          message: 'Unable to unmap the device. Please try again.',
        });
        setIsUnmapping(false);
        return;
      }

      loadMockData();
      setFeedback({
        type: 'success',
        message:
          'Device unmapped successfully and is now available for reassignment.',
      });
      setShowUnmapModal(false);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to unmap the device. Please try again.',
      });
    } finally {
      setIsUnmapping(false);
    }
  };

  const renderIdentifierCell = (d: DeviceRow) => {
    const imei1 = (d.imei1 || '').trim();
    const serial = (d.serialNumber || '').trim();
    const showDistinctSerial = !!serial && (!imei1 || serial !== imei1);

    return (
      <div className="space-y-0.5 min-w-0">
        <div
          className="font-medium text-slate-800 text-xs truncate"
          title={d.deviceType}
        >
          {d.deviceType}
        </div>
        {imei1 ? (
          <span className="text-slate-400 font-mono text-[11px] block whitespace-nowrap">
            IMEI 1 · {imei1}
          </span>
        ) : null}
        {showDistinctSerial ? (
          <span className="text-slate-400 font-mono text-[11px] block whitespace-nowrap">
            Serial · {serial}
          </span>
        ) : !imei1 && serial ? (
          <span className="text-slate-400 font-mono text-[11px] block whitespace-nowrap">
            Serial · {serial}
          </span>
        ) : null}
      </div>
    );
  };

  const businessLabel = liveOwnerDevices
    ? currentUser?.businessId || 'Live Business'
    : 'Tenant Device Pool (BIZ-LUS-001)';

  return (
    <div
      className={
        liveOwnerDevices
          ? 'h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-4 sm:p-6 lg:p-8 gap-3 sm:gap-3.5 w-full'
          : 'h-full flex flex-col min-h-0 md:overflow-hidden overflow-y-auto p-3 sm:p-4 lg:p-5 gap-3 sm:gap-3.5 max-w-[1720px] w-full mx-auto'
      }
    >
      <div className="shrink-0 flex flex-col gap-3 sm:gap-3.5">
        <div
          className={`flex flex-col sm:flex-row sm:items-center gap-3 ${
            liveOwnerDevices ? 'sm:justify-end' : 'sm:justify-between'
          }`}
        >
          {!liveOwnerDevices && (
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Organization Management</span>
              <span className="text-slate-300">/</span>
              <span className="text-slate-500">Devices & Terminals</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {liveOwnerDevices && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || isLoadingDevices}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-emerald-300 hover:text-emerald-700 px-3 py-1.5 rounded-lg shadow-2xs cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                Refresh
              </button>
            )}
            <div className="flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-2xs font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-mono">{businessLabel}</span>
            </div>
          </div>
        </div>

        {liveOwnerDevices && devicesLoadError && (
          <div className="flex items-start justify-between gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <p className="font-medium">{devicesLoadError}</p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-800 bg-white border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              Retry
            </button>
          </div>
        )}

        {liveOwnerDevices && refreshFailedAfterWrite && (
          <div className="flex items-start justify-between gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-950 text-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <p className="font-medium">
                The write succeeded, but inventory refresh failed. Retry
                refresh only — do not assign, reassign, or unmap again.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRetryDevicesRefresh()}
              disabled={isRetryRefreshingDevices}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRetryRefreshingDevices ? 'animate-spin' : ''}`}
              />
              {isRetryRefreshingDevices ? 'Refreshing…' : 'Retry refresh'}
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`flex items-start justify-between p-4 rounded-xl border text-sm animate-fadeIn ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <p className="font-medium">{feedback.message}</p>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl px-3.5 py-3 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 min-h-[66px] h-[68px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100/60 text-emerald-600 flex items-center justify-center shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Devices
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 shrink-0">
              {totalDevices}
            </div>
          </div>

          <div className="bg-white rounded-xl px-3.5 py-3 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 min-h-[66px] h-[68px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100/60 text-teal-600 flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Stationed & Active
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-teal-700 shrink-0">
              {assignedDevices}
            </div>
          </div>

          <div className="bg-white rounded-xl px-3.5 py-3 border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3 min-h-[66px] h-[68px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-50 border border-cyan-100/60 text-cyan-600 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Available / Unmapped
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-cyan-700 shrink-0">
              {availableDevices}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 px-3.5 py-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <select
              id="select-devicestatus-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="text-xs bg-slate-50/70 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 h-[34px] min-w-[130px] cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Assigned">Assigned</option>
              <option value="Available">Available / Unmapped</option>
              <option value="Under Maintenance">Under Maintenance</option>
            </select>

            <select
              id="select-devicestore-filter"
              value={storeFilter}
              onChange={(e) => {
                setStoreFilter(e.target.value);
                setBoothFilter('All');
              }}
              className="text-xs bg-slate-50/70 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 h-[34px] min-w-[150px] cursor-pointer"
            >
              <option value="All">All Stores</option>
              {storeOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.storeName} ({s.storeNumber})
                </option>
              ))}
            </select>

            <select
              id="select-devicebooth-filter"
              value={boothFilter}
              onChange={(e) => setBoothFilter(e.target.value)}
              className="text-xs bg-slate-50/70 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500 h-[34px] min-w-[150px] cursor-pointer"
            >
              <option value="All">All Booths</option>
              {availableBoothsForFilter.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.boothName} ({b.boothNumber})
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs font-semibold text-slate-500 shrink-0 text-right whitespace-nowrap self-end sm:self-auto">
            Showing{' '}
            <span className="text-slate-800 font-bold">
              {filteredDevices.length}
            </span>{' '}
            of{' '}
            <span className="text-slate-800 font-bold">
              {operationalDevices.length}
            </span>{' '}
            devices
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col bg-white border border-slate-200/90 rounded-xl shadow-2xs overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Device Management Table"
          className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-auto device-table-scroll focus:outline-none @container"
        >
          <table className="w-full text-left text-xs text-slate-600 table-fixed min-w-[960px] border-collapse">
            <colgroup>
              <col style={{ width: '19%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '14%', minWidth: '150px' }} />
              <col style={{ width: '17%', minWidth: '170px' }} />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-[#F9FAFB] shadow-[0_1px_0_0_#E2E8F0]">
              <tr className="border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px] bg-[#F9FAFB] h-[44px]">
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 px-3.5 font-semibold whitespace-nowrap text-left align-middle"
                >
                  Device
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 px-3.5 font-semibold whitespace-nowrap text-left align-middle"
                >
                  {liveOwnerDevices ? 'Type & IDs' : 'Type & Serial'}
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 px-3.5 font-semibold whitespace-nowrap text-left align-middle"
                >
                  Current Station
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 px-3.5 font-semibold whitespace-nowrap text-left align-middle"
                >
                  Assigned Operator
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 px-3.5 pr-4 font-semibold whitespace-nowrap text-left align-middle min-w-[150px]"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="sticky top-0 z-10 bg-[#F9FAFB] border-b border-slate-200 py-3 pl-4 pr-3.5 font-semibold whitespace-nowrap text-left align-middle min-w-[170px]"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {liveOwnerDevices && isLoadingDevices ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <RefreshCw className="w-7 h-7 text-emerald-600 mx-auto mb-2 animate-spin" />
                    <p className="font-semibold text-sm text-slate-700">
                      Loading Business devices…
                    </p>
                  </td>
                </tr>
              ) : filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <div className="sticky left-0 box-border px-3" style={{ width: '100cqw' }}>
                    <Smartphone className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    {liveOwnerDevices &&
                    !devicesLoadError &&
                    operationalDevices.length > 0 ? (
                      <>
                        <p className="font-semibold text-sm text-slate-700">
                          No devices match the current filters
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter('All');
                            setStoreFilter('All');
                            setBoothFilter('All');
                          }}
                          className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-md cursor-pointer"
                        >
                          Reset filters
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-sm text-slate-700">
                          {liveOwnerDevices && !devicesLoadError
                            ? 'No devices in Business inventory.'
                            : 'No devices found for the selected filters.'}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          {liveOwnerDevices
                            ? 'Devices appear here after Super Admin allocates them to your Business.'
                            : 'Try resetting or adjusting your filter selection.'}
                        </p>
                      </>
                    )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDevices.map((d) => {
                  const deviceId = d.deviceId || d.id;
                  const canAssignLive =
                    liveOwnerDevices && isBusinessDeviceAssignable(d.status);
                  // Live placement comes only from listBusinessDevices names.
                  const liveBooth = hasLiveBoothPlacement(d)
                    ? d.boothName!.trim()
                    : null;
                  const liveStore = hasLiveStorePlacement(d)
                    ? d.storeName!.trim()
                    : null;
                  const mockBooth = d.boothName || resolveBoothName(d.boothId);
                  const mockStore = d.storeName || resolveStoreName(d.storeId);
                  const stationBooth = liveOwnerDevices ? liveBooth : mockBooth;
                  const stationStore = liveOwnerDevices ? liveStore : mockStore;
                  const assignedAgentName = (
                    d.assignedStaffName ||
                    d.assignedStaffId ||
                    ''
                  ).trim();
                  const liveAssignedWithoutBooth =
                    liveOwnerDevices &&
                    d.status === 'Assigned' &&
                    !!assignedAgentName &&
                    !liveBooth;

                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-3.5 align-middle text-left">
                        <div className="space-y-0.5 min-w-0">
                          <div
                            className="font-semibold text-slate-900 text-xs truncate"
                            title={d.deviceName}
                          >
                            {d.deviceName}
                          </div>
                          <span className="text-slate-400 font-mono text-[11px] block whitespace-nowrap">
                            {deviceId}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3.5 align-middle text-left">
                        {renderIdentifierCell(d)}
                      </td>

                      <td className="py-3 px-3.5 align-middle text-left">
                        {liveAssignedWithoutBooth ? (
                          <div className="space-y-0.5 min-w-0">
                            <div
                              className="font-semibold text-slate-900 text-xs truncate"
                              title={assignedAgentName}
                            >
                              {assignedAgentName}
                            </div>
                            <div className="text-amber-700 text-[11px] italic">
                              No current Booth.
                            </div>
                          </div>
                        ) : stationBooth ? (
                          <div className="space-y-0.5 min-w-0">
                            <div
                              className="font-semibold text-slate-900 text-xs truncate"
                              title={stationBooth}
                            >
                              {stationBooth}
                            </div>
                            {stationStore ? (
                              <div
                                className="text-slate-400 text-[11px] truncate"
                                title={stationStore}
                              >
                                {stationStore}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-xs">
                            Not Assigned
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 align-middle text-left">
                        {assignedAgentName ? (
                          <span
                            className="inline-flex items-center px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full font-medium text-[11px] truncate max-w-full"
                            title={assignedAgentName}
                          >
                            {assignedAgentName}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-xs">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3.5 pr-4 align-middle text-left whitespace-nowrap min-w-[150px]">
                        {d.status === 'Under Maintenance' ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full font-semibold text-[11px] whitespace-nowrap border bg-amber-50 text-amber-800 border-amber-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />
                            Under Maintenance
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full font-semibold text-[11px] whitespace-nowrap border ${
                              d.status === 'Assigned'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-cyan-100 text-cyan-800 border-cyan-200'
                            }`}
                          >
                            {d.status === 'Assigned'
                              ? 'Assigned'
                              : d.status === 'Unmapped'
                                ? 'Unmapped'
                                : d.status === 'Available'
                                  ? 'Available'
                                  : d.status}
                          </span>
                        )}
                      </td>

                      <td className="py-3 pl-4 pr-3.5 align-middle text-left whitespace-nowrap min-w-[170px]">
                        <div className="flex items-center justify-start gap-2 flex-nowrap">
                          {d.status === 'Under Maintenance' ? (
                            <span className="text-[11px] text-amber-700 bg-amber-50 px-2 py-1 rounded border border-amber-200/80 italic">
                              Maintenance in progress
                            </span>
                          ) : liveOwnerDevices ? (
                            canAssignLive ? (
                              <button
                                type="button"
                                onClick={() => openAssignOrMove(d)}
                                disabled={isSubmittingAssign || isUnmapping}
                                className="px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Assign device to an Active Agent"
                              >
                                Assign Device
                              </button>
                            ) : d.status === 'Assigned' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openReassign(d)}
                                  disabled={
                                    isSubmittingAssign ||
                                    isUnmapping ||
                                    !d.activeDeviceAssignmentId
                                  }
                                  className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Reassign device to another Agent"
                                >
                                  Reassign
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openUnmap(d)}
                                  disabled={
                                    isSubmittingAssign ||
                                    isUnmapping ||
                                    !d.activeDeviceAssignmentId
                                  }
                                  className="px-2 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 border border-slate-200 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Unmap device back to Business inventory"
                                >
                                  Unmap
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-500 italic">
                                No live action
                              </span>
                            )
                          ) : d.status === 'Assigned' && d.boothId ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openAssignOrMove(d)}
                                className="px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0"
                                title="Relocate device to another station"
                              >
                                Relocate
                              </button>
                              <button
                                type="button"
                                onClick={() => openUnmap(d)}
                                className="px-2 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 border border-slate-200 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0"
                                title="Unmap device from current station"
                              >
                                Unmap
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAssignOrMove(d)}
                              className="px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 rounded-md transition-colors whitespace-nowrap shadow-2xs cursor-pointer shrink-0"
                              title="Assign device to a station"
                            >
                              Assign Device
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
      </div>

      {showUnmapModal && targetDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="p-2 bg-amber-50 rounded-xl text-amber-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-slate-900 text-lg">
                  Unmap Device
                </h3>
                <p className="text-xs text-slate-500 font-mono truncate">
                  {targetDevice.deviceId || targetDevice.id}
                  {liveOwnerDevices && expectedAssignmentId
                    ? ` · ${expectedAssignmentId}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isUnmapping && setShowUnmapModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {liveOwnerDevices ? (
              <>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Unmap{' '}
                  <strong className="text-slate-900 font-semibold">
                    {targetDevice.deviceName}
                  </strong>{' '}
                  from{' '}
                  <strong className="text-slate-900">
                    {targetDevice.assignedStaffName ||
                      targetDevice.assignedStaffId ||
                      'its current Agent'}
                  </strong>
                  . The device will return to this Business’s inventory as
                  Unmapped and can be assigned again later.
                </p>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Current assignment
                  </div>
                  <div>
                    Agent:{' '}
                    <strong>
                      {targetDevice.assignedStaffName ||
                        targetDevice.assignedStaffId ||
                        '—'}
                    </strong>
                  </div>
                  <div>
                    Booth:{' '}
                    <strong>
                      {hasLiveBoothPlacement(targetDevice)
                        ? targetDevice.boothName
                        : 'No current Booth.'}
                    </strong>
                  </div>
                  <div>
                    Store:{' '}
                    <strong>
                      {hasLiveStorePlacement(targetDevice)
                        ? targetDevice.storeName
                        : '—'}
                    </strong>
                  </div>
                </div>

                {staleAssignmentNotice && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <p className="font-medium leading-snug text-xs">
                      {staleAssignmentNotice}
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 font-semibold mb-1 text-xs">
                    Reason{' '}
                    <span className="text-slate-400 font-normal">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Agent off shift, device returned to pool"
                    value={unmapReason}
                    onChange={(e) => setUnmapReason(e.target.value)}
                    disabled={isUnmapping}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none disabled:opacity-60"
                  />
                </div>

                {unmapFormError && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <p className="font-medium leading-snug text-xs">
                      {unmapFormError}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to unmap{' '}
                <strong className="text-slate-900 font-semibold">
                  {targetDevice.deviceName}
                </strong>{' '}
                from its current booth and assigned operator? The device will
                remain available for reassignment.
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowUnmapModal(false)}
                disabled={isUnmapping}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmUnmap()}
                disabled={
                  isUnmapping ||
                  (liveOwnerDevices &&
                    (!expectedAssignmentId ||
                      targetDevice.status !== 'Assigned'))
                }
                className="px-4 py-2 text-xs text-white bg-[#0D93AA] hover:bg-[#0b7e92] disabled:opacity-50 rounded-lg font-semibold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                {isUnmapping ? 'Unmapping…' : 'Confirm Unmap'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showAssignModal && targetDevice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">
                  {liveOwnerDevices
                    ? liveAssignMode === 'reassign'
                      ? 'Reassign Device'
                      : 'Assign Device to Agent'
                    : targetDevice.boothId
                      ? 'Relocate Device'
                      : 'Assign Device to Station'}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {targetDevice.deviceId || targetDevice.id}
                  {liveOwnerDevices &&
                  liveAssignMode === 'reassign' &&
                  expectedAssignmentId
                    ? ` · ${expectedAssignmentId}`
                    : targetDevice.imei1
                      ? ` · IMEI 1 ${targetDevice.imei1}`
                      : targetDevice.serialNumber
                        ? ` · ${targetDevice.serialNumber}`
                        : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  !isSubmittingAssign && setShowAssignModal(false)
                }
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmAssignment} className="space-y-4 text-xs">
              {liveOwnerDevices ? (
                <>
                  {liveAssignMode === 'reassign' && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Current assignment
                      </div>
                      <div>
                        Agent:{' '}
                        <strong>
                          {targetDevice.assignedStaffName ||
                            targetDevice.assignedStaffId ||
                            '—'}
                        </strong>
                      </div>
                      <div>
                        Booth:{' '}
                        <strong>
                          {hasLiveBoothPlacement(targetDevice)
                            ? targetDevice.boothName
                            : 'No current Booth.'}
                        </strong>
                      </div>
                      <div>
                        Store:{' '}
                        <strong>
                          {hasLiveStorePlacement(targetDevice)
                            ? targetDevice.storeName
                            : '—'}
                        </strong>
                      </div>
                    </div>
                  )}

                  {staleAssignmentNotice && (
                    <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-950">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <p className="font-medium leading-snug">
                        {staleAssignmentNotice}
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      {liveAssignMode === 'reassign'
                        ? 'Target Active Agent'
                        : 'Active Agent'}{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={assignForm.assignedStaffUserId}
                      onChange={(e) => {
                        setStaleAssignmentNotice(null);
                        setAssignForm({
                          ...assignForm,
                          assignedStaffUserId: e.target.value,
                        });
                      }}
                      disabled={isSubmittingAssign || isLoadingAssignCatalog}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
                    >
                      <option value="" disabled>
                        {isLoadingAssignCatalog
                          ? 'Loading Agents…'
                          : liveAgentOptions.length === 0
                            ? 'No Active Agents with Booth placement'
                            : 'Select an Active Agent'}
                      </option>
                      {liveAgentOptions.map((a) => (
                        <option key={a.staffId} value={a.staffId}>
                          {staffDisplayName(a)} ({a.staffId}) —{' '}
                          {a.placementBoothName || a.boothId} /{' '}
                          {a.placementStoreName || a.storeId}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Only Active Agents with Booth placement are listed.
                      Backend confirms eligibility.
                    </p>
                  </div>

                  {selectedLiveAgent && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {liveAssignMode === 'reassign'
                          ? 'Target placement review'
                          : 'Placement review'}
                      </div>
                      <div className="font-semibold text-slate-900">
                        {staffDisplayName(selectedLiveAgent)}
                      </div>
                      <div className="text-slate-600">
                        Booth:{' '}
                        <strong>
                          {selectedLiveAgent.placementBoothName ||
                            selectedLiveAgent.boothId}
                        </strong>
                      </div>
                      <div className="text-slate-600">
                        Store:{' '}
                        <strong>
                          {selectedLiveAgent.placementStoreName ||
                            selectedLiveAgent.storeId}
                        </strong>
                      </div>
                      <p className="text-[11px] text-slate-500 pt-1">
                        Firebase derives Store and Booth from this Agent’s Staff
                        record.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Reason{' '}
                      <span className="text-slate-400 font-normal">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder={
                        liveAssignMode === 'reassign'
                          ? 'e.g. Covering another booth for the shift'
                          : 'e.g. Assigned to cash-out till'
                      }
                      value={assignForm.reason}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          reason: e.target.value,
                        })
                      }
                      disabled={isSubmittingAssign}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none disabled:opacity-60"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Target Branch Store <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={assignForm.storeId}
                      onChange={(e) => {
                        const nextStoreBooths = booths.filter(
                          (b) =>
                            b.storeId === e.target.value && b.status === 'Active'
                        );
                        setAssignForm({
                          ...assignForm,
                          storeId: e.target.value,
                          boothId: nextStoreBooths[0]?.id || '',
                        });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {stores
                        .filter((s) => s.status === 'Active')
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.storeName} ({s.storeNumber})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Service Counter Booth{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      value={assignForm.boothId}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          boothId: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- Select booth --</option>
                      {booths
                        .filter(
                          (b) =>
                            b.storeId === assignForm.storeId &&
                            b.status === 'Active'
                        )
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.boothName} ({b.boothNumber})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Assigned Operator Staff (Optional)
                    </label>
                    <select
                      value={assignForm.assignedStaffUserId}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          assignedStaffUserId: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- No specific staff pinned --</option>
                      {users
                        .filter(
                          (u) => u.status === 'Active' && u.role === 'agent'
                        )
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.firstName} {u.lastName} ({u.username})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">
                      Reason / Deployment Notes
                    </label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Assigned to new cash-out till, replaced damaged POS..."
                      value={assignForm.reason}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          reason: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                    />
                  </div>
                </>
              )}

              {assignFormError && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-800">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <p className="font-medium leading-snug">{assignFormError}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  disabled={isSubmittingAssign}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingAssign ||
                    (liveOwnerDevices
                      ? !assignForm.assignedStaffUserId ||
                        liveAgentOptions.length === 0 ||
                        (liveAssignMode === 'reassign' &&
                          (!expectedAssignmentId ||
                            targetDevice.status !== 'Assigned'))
                      : !assignForm.storeId || !assignForm.boothId)
                  }
                  className="px-4 py-2 text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg font-semibold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isSubmittingAssign
                    ? liveAssignMode === 'reassign'
                      ? 'Reassigning…'
                      : 'Assigning…'
                    : liveOwnerDevices
                      ? liveAssignMode === 'reassign'
                        ? 'Confirm Reassignment'
                        : 'Confirm Assignment'
                      : 'Confirm Mapping'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
