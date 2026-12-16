import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  adminTellerBudEmployeeCreateFingerprint,
  generateAdminTellerBudEmployeeIdempotencyKey,
  normalizeAdminTellerBudEmployeeJobTitle,
  normalizeAdminTellerBudEmployeeName,
  normalizeAdminTellerBudEmployeePhone,
} from '../../auth/adminTellerBudEmployees';
import { formatAdminNullableText } from '../../auth/adminNullableDisplay';
import { createAdminTellerBudEmployeeWithReconcile } from '../../services/adminTellerBudEmployeesService';
import type { AdminTellerBudEmployeeView } from '../../types/adminTellerBudEmployees';
import {
  formatAdminTellerBudEmployeePhone,
  formatAdminTellerBudEmployeeStatus,
} from './AdminTellerBudEmployeesMonitor';

interface CreateTellerBudEmployeeModalProps {
  isOpen: boolean;
  sessionKey: string;
  onClose: () => void;
  onCreated?: (employee: AdminTellerBudEmployeeView) => void;
}

function normalizePhoneInput(value: string): string {
  return value.trim().replace(/[\s\-()]/g, '');
}

function validationMessage(err: unknown): string {
  if (
    err &&
    typeof err === 'object' &&
    'message' in err &&
    typeof (err as { message?: string }).message === 'string'
  ) {
    return (err as { message: string }).message;
  }
  return 'Invalid TellerBud employee request.';
}

export const CreateTellerBudEmployeeModal: React.FC<
  CreateTellerBudEmployeeModalProps
> = ({ isOpen, sessionKey, onClose, onCreated }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<AdminTellerBudEmployeeView | null>(
    null
  );
  const [reconciled, setReconciled] = useState(false);

  const submittingRef = useRef(false);
  const keysRef = useRef(new Map<string, string>());
  const sessionKeyRef = useRef(sessionKey);
  sessionKeyRef.current = sessionKey;

  useEffect(() => {
    setName('');
    setPhone('');
    setJobTitle('');
    setLocalError(null);
    setSubmitError(null);
    setIsSubmitting(false);
    setReceipt(null);
    setReconciled(false);
    submittingRef.current = false;
    keysRef.current.clear();
  }, [sessionKey, isOpen]);

  if (!isOpen) return null;

  const phonePreview = (() => {
    try {
      return formatAdminTellerBudEmployeePhone(
        normalizeAdminTellerBudEmployeePhone(normalizePhoneInput(phone))
      );
    } catch {
      return null;
    }
  })();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || receipt) return;
    setLocalError(null);
    setSubmitError(null);

    let normalizedName: string;
    let normalizedPhone: string;
    let normalizedTitle: string | null;
    try {
      normalizedName = normalizeAdminTellerBudEmployeeName(name);
      normalizedPhone = normalizeAdminTellerBudEmployeePhone(
        normalizePhoneInput(phone)
      );
      normalizedTitle = normalizeAdminTellerBudEmployeeJobTitle(
        jobTitle.trim() === '' ? undefined : jobTitle
      );
    } catch (err) {
      setLocalError(validationMessage(err));
      return;
    }

    const fingerprint = adminTellerBudEmployeeCreateFingerprint({
      name: normalizedName,
      phoneE164: normalizedPhone,
      jobTitle: normalizedTitle,
    });
    let idempotencyKey = keysRef.current.get(fingerprint);
    if (!idempotencyKey) {
      idempotencyKey = generateAdminTellerBudEmployeeIdempotencyKey();
      keysRef.current.set(fingerprint, idempotencyKey);
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    const sessionAtStart = sessionKeyRef.current;
    try {
      const outcome = await createAdminTellerBudEmployeeWithReconcile({
        name: normalizedName,
        phoneE164: normalizedPhone,
        jobTitle: normalizedTitle,
        idempotencyKey,
      });
      if (sessionKeyRef.current !== sessionAtStart) return;
      if (outcome.ok === false) {
        const conflict =
          outcome.error.kind === 'already_exists' ||
          outcome.error.kind === 'failed_precondition';
        setSubmitError(
          conflict
            ? `${outcome.error.message} Existing employee records were not overwritten.`
            : outcome.error.message
        );
        return;
      }
      setReceipt(outcome.result.employee);
      setReconciled(Boolean(outcome.reconciled));
      keysRef.current.clear();
      onCreated?.(outcome.result.employee);
    } finally {
      if (sessionKeyRef.current === sessionAtStart) {
        submittingRef.current = false;
        setIsSubmitting(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-50 text-[#0D93AA]">
              <UserPlus size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Create TellerBud Employee
              </h3>
              <p className="text-xs text-slate-500">
                Onboarding employee for Business Owner setup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close create employee"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {receipt ? (
          <div className="px-6 py-5 space-y-4">
            <div className="flex items-start gap-2.5 p-3 bg-cyan-50 border border-cyan-200 rounded-xl text-xs text-cyan-900">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0D93AA]" />
              <div>
                <p className="font-semibold">Employee ready</p>
                <p className="mt-0.5">
                  {reconciled
                    ? 'The create result was confirmed from the employee list.'
                    : 'The employee record was returned by create.'}
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <dt className="text-slate-400">TB-EMP ID</dt>
              <dd className="font-mono font-semibold text-[#0D93AA]">
                {receipt.executiveId}
              </dd>
              <dt className="text-slate-400">Name</dt>
              <dd className="font-semibold text-slate-900">{receipt.name}</dd>
              <dt className="text-slate-400">Job title</dt>
              <dd>{formatAdminNullableText(receipt.jobTitle)}</dd>
              <dt className="text-slate-400">Status</dt>
              <dd>{formatAdminTellerBudEmployeeStatus(receipt.status)}</dd>
              <dt className="text-slate-400">Phone</dt>
              <dd className="font-mono">
                {formatAdminTellerBudEmployeePhone(receipt.phoneE164)}
              </dd>
            </dl>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white cursor-pointer"
              >
                Close
              </button>
              <Link
                to={`/super-admin/people/agents/${encodeURIComponent(receipt.executiveId)}`}
                className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white"
              >
                View {receipt.executiveId}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} className="px-6 py-5 space-y-3">
            <div>
              <label
                htmlFor="create-tellerbud-employee-name"
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              >
                Name
              </label>
              <input
                id="create-tellerbud-employee-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting}
                className="w-full h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
              />
            </div>
            <div>
              <label
                htmlFor="create-tellerbud-employee-phone"
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              >
                Phone (+260)
              </label>
              <input
                id="create-tellerbud-employee-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isSubmitting}
                placeholder="+260XXXXXXXXX"
                className="w-full h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
              />
              {phonePreview && (
                <p className="mt-1 text-[11px] text-gray-500">
                  Masked preview: {phonePreview}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="create-tellerbud-employee-title"
                className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1"
              >
                Job title (optional)
              </label>
              <input
                id="create-tellerbud-employee-title"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                disabled={isSubmitting}
                className="w-full h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#0D93AA]"
              />
            </div>

            {(localError || submitError) && (
              <div className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{localError || submitError}</p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-9 px-3 text-xs font-semibold rounded-lg border border-gray-300 bg-white cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-9 px-3 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'Creating…' : 'Create Employee'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
