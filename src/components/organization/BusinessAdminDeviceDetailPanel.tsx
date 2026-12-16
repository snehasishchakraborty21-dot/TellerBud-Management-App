import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Link2,
  RefreshCw,
  Repeat2,
  Unlink,
} from 'lucide-react';
import {
  LIVE_BA_DEVICES_PLACEMENT_NOTE,
  LIVE_BA_DEVICES_READ_ONLY_NOTE,
  LIVE_BA_DEVICES_SCOPE_LABEL,
  canBusinessAdminAssignDevice,
  canBusinessAdminReassignOrUnmapDevice,
  formatBaDeviceAssignment,
  formatBusinessAdminUnmapSuccessMessage,
  formatBaDevicePlacement,
  mapBusinessAdminDevicesError,
} from '../../auth/businessAdminDevices';
import { getBusinessAdminDevice } from '../../services/businessAdminDevicesService';
import type { BusinessAdminDeviceView } from '../../types/businessAdminDevices';
import { formatWithdrawalDate } from '../../utils/formatters';
import {
  BusinessAdminDeviceMutationModal,
  type BusinessAdminDeviceMutationMode,
} from './BusinessAdminDeviceMutationModal';

export interface BusinessAdminDeviceDetailPanelProps {
  deviceId: string;
  onBack: () => void;
  /** Optional: notify parent list to refresh after a confirmed mutation. */
  onDeviceMutated?: (device: BusinessAdminDeviceView) => void;
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/50">
      <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
        {label}
      </span>
      <div className="text-xs font-semibold text-gray-900">{children}</div>
    </div>
  );
}

export const BusinessAdminDeviceDetailPanel: React.FC<
  BusinessAdminDeviceDetailPanelProps
> = ({ deviceId, onBack, onDeviceMutated }) => {
  const [device, setDevice] = useState<BusinessAdminDeviceView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [modal, setModal] = useState<BusinessAdminDeviceMutationMode | null>(
    null
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const detailRequestIdRef = useRef(0);

  const loadDetail = useCallback(async (id: string) => {
    const seq = ++detailRequestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await getBusinessAdminDevice(id);
      if (seq !== detailRequestIdRef.current) return;
      setDevice(res.device);
    } catch (err) {
      if (seq !== detailRequestIdRef.current) return;
      setError(mapBusinessAdminDevicesError(err).message);
      // Missing/foreign/decommissioned/stale: never substitute a list row.
      setDevice(null);
    } finally {
      if (seq === detailRequestIdRef.current) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    setModal(null);
    setFeedback(null);
    void loadDetail(deviceId);
  }, [deviceId, loadDetail]);

  if (loading && !device) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-gray-200 border-t-[#0D93AA]" />
        <p className="mt-3 text-xs text-gray-500 font-medium">
          Loading device…
        </p>
      </div>
    );
  }

  if (!device) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Device Management
        </button>
        <div className="text-center space-y-2 py-6">
          <h3 className="text-sm font-bold text-gray-900">Device unavailable</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {error ||
              'This device was not found for your Business, is decommissioned, outside your Business Admin scope, or cannot be shown from the allowlisted read.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void loadDetail(deviceId);
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {modal && (
        <BusinessAdminDeviceMutationModal
          mode={modal}
          device={device}
          onClose={() => setModal(null)}
          onSuccess={(updated, created) => {
            setDevice(updated);
            setModal(null);
            const verb =
              modal === 'assign'
                ? created
                  ? 'assigned'
                  : 'already matched assign for'
                : modal === 'reassign'
                  ? created
                    ? 'reassigned'
                    : 'already matched reassign for'
                  : created
                    ? 'unmapped'
                    : 'already matched unmap for';
            setFeedback(
              modal === 'unmap'
                ? formatBusinessAdminUnmapSuccessMessage(updated.deviceId)
                : `Device ${updated.deviceId} ${verb} ${formatBaDeviceAssignment(updated)}.`
            );
            onDeviceMutated?.(updated);
            void loadDetail(deviceId);
          }}
        />
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Device Management
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          {canBusinessAdminAssignDevice(device) && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('assign');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0D93AA] hover:bg-[#0B7F93] px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              Assign
            </button>
          )}
          {canBusinessAdminReassignOrUnmapDevice(device) && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setModal('reassign');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
              >
                <Repeat2 className="w-3.5 h-3.5" />
                Reassign
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setModal('unmap');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] px-2.5 py-1.5 rounded-lg border border-gray-200 cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                Unmap
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setIsRefreshing(true);
              void loadDetail(deviceId);
            }}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <p className="font-medium flex-1">{feedback}</p>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
        <div className="space-y-1">
          <p>
            {LIVE_BA_DEVICES_SCOPE_LABEL} {LIVE_BA_DEVICES_READ_ONLY_NOTE}
          </p>
          <p className="text-[11px] text-cyan-800/80">
            {LIVE_BA_DEVICES_PLACEMENT_NOTE}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            Latest refresh failed ({error}). Showing the last loaded device may
            be stale.
          </p>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Device
            </div>
            <div className="text-sm font-bold text-gray-900">
              {device.deviceName}
            </div>
            <div className="font-mono text-xs text-[#0D93AA]">
              {device.deviceId}
            </div>
          </div>
          <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-cyan-50 text-[#0D93AA] border-cyan-200">
            {device.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact label="Model">{device.deviceModel}</Fact>
          <Fact label="Type">{device.deviceType}</Fact>
          <Fact label="IMEI1">{device.imei1}</Fact>
          <Fact label="Serial number">{device.serialNumber}</Fact>
          <Fact label="Assigned Staff">
            {formatBaDeviceAssignment(device)}
            {device.assignedStaffId && (
              <div className="text-[11px] font-mono text-gray-500 mt-0.5">
                {device.assignedStaffId}
              </div>
            )}
          </Fact>
          <Fact label="Assignment ID">
            {device.activeDeviceAssignmentId?.trim() || '—'}
          </Fact>
          <Fact label="Current store/booth (verified placement)">
            {formatBaDevicePlacement(device)}
          </Fact>
          <Fact label="Registered">
            {device.registeredAt
              ? formatWithdrawalDate(device.registeredAt)
              : '—'}
          </Fact>
          <Fact label="Updated">
            {device.updatedAt ? formatWithdrawalDate(device.updatedAt) : '—'}
          </Fact>
        </div>
      </div>
    </div>
  );
};
