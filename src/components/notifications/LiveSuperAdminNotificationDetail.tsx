import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import {
  formatSuperAdminNotificationTime,
  mapSuperAdminNotificationsError,
  superAdminOnboardingActionPath,
} from '../../auth/superAdminNotifications';
import {
  getSuperAdminNotification,
  markSuperAdminNotificationRead,
} from '../../services/superAdminNotificationsService';
import {
  SA_NOTIFICATION_ID_PATTERN,
  SA_NOTIFICATIONS_CHANGED_EVENT,
  type SuperAdminNotification,
} from '../../types/superAdminNotifications';

const LIST_PATH = '/super-admin/configuration/notifications';

function notifyNotificationsChanged(): void {
  window.dispatchEvent(new Event(SA_NOTIFICATIONS_CHANGED_EVENT));
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="text-xs text-slate-800 break-all">{children}</div>
    </div>
  );
}

export const LiveSuperAdminNotificationDetail: React.FC = () => {
  const { notificationId = '' } = useParams<{ notificationId: string }>();
  const navigate = useNavigate();
  const idIsValid = SA_NOTIFICATION_ID_PATTERN.test(notificationId);
  const [notification, setNotification] = useState<SuperAdminNotification | null>(null);
  const [isLoading, setIsLoading] = useState(idIsValid);
  const [notFound, setNotFound] = useState(!idIsValid);
  const [error, setError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);
  const [pendingRead, setPendingRead] = useState(false);
  const [markReadError, setMarkReadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!SA_NOTIFICATION_ID_PATTERN.test(notificationId)) {
      setNotification(null);
      setNotFound(true);
      setError(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    setNotFound(false);
    setNotification(null);
    try {
      const result = await getSuperAdminNotification(notificationId);
      if (result.notification.id !== notificationId) {
        setNotification(null);
        setNotFound(true);
        return;
      }
      setNotification(result.notification);
    } catch (err) {
      const mapped = mapSuperAdminNotificationsError(err);
      setNotification(null);
      if (mapped.kind === 'not_found' || mapped.kind === 'invalid_argument') {
        setNotFound(true);
        return;
      }
      setError(mapped.message);
    } finally {
      setIsLoading(false);
    }
  }, [notificationId]);

  useEffect(() => {
    void load();
  }, [load, retrySeq]);

  const markRead = async () => {
    if (!notification || pendingRead) return;
    setPendingRead(true);
    setMarkReadError(null);
    try {
      const result = await markSuperAdminNotificationRead({
        notificationId: notification.id,
      });
      if (result.id !== notification.id) {
        setMarkReadError('Notification was not found.');
        return;
      }
      setNotification((current) =>
        current && current.id === result.id
          ? { ...current, read: true, readAt: result.readAt }
          : current
      );
      notifyNotificationsChanged();
    } catch (err) {
      setMarkReadError(mapSuperAdminNotificationsError(err).message);
    } finally {
      setPendingRead(false);
    }
  };

  const onboardingPath = notification ? superAdminOnboardingActionPath(notification) : null;

  if (isLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full flex items-center justify-center gap-2 text-xs text-gray-500">
        <Loader2 size={16} className="animate-spin" />
        Loading notification
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-3 shadow-sm">
          <h1 className="text-base font-bold text-[#102025]">
            Notification was not found.
          </h1>
          <button
            type="button"
            onClick={() => navigate(LIST_PATH)}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Notifications
          </button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 w-full">
        <div
          role="alert"
          className="bg-white border border-red-100 rounded-2xl p-6 space-y-3 shadow-sm"
        >
          <div className="flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate(LIST_PATH)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Notifications
            </button>
            <button
              type="button"
              onClick={() => setRetrySeq((value) => value + 1)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#0D93AA] rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!notification) return null;

  return (
    <div className="space-y-5 w-full px-4 sm:px-6 py-6 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(LIST_PATH)}
            className="mt-1 p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Back to Notifications"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#102025]">
              {notification.title}
            </h1>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {notification.id}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
            notification.read
              ? 'bg-slate-50 text-slate-600 border-slate-200'
              : 'bg-amber-50 text-amber-900 border-amber-100'
          }`}
        >
          {notification.read ? 'Read' : 'Unread'}
        </span>
      </div>

      <article className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4 shadow-sm">
        <p className="text-sm text-gray-700">{notification.message}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Fact label="Business">
            {notification.businessName ?? 'Business name unavailable'}
          </Fact>
          <Fact label="Application">{notification.applicationId}</Fact>
          <Fact label="Created">
            <time dateTime={notification.createdAt}>
              {formatSuperAdminNotificationTime(notification.createdAt)}
            </time>
          </Fact>
          <Fact label="Status">
            {notification.read ? 'Read' : 'Unread'}
            {notification.readAt ? (
              <>
                {' · '}
                <time dateTime={notification.readAt}>
                  {formatSuperAdminNotificationTime(notification.readAt)}
                </time>
              </>
            ) : null}
          </Fact>
        </div>
        {markReadError && (
          <p className="text-xs text-rose-700" role="alert">
            {markReadError}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => void markRead()}
            disabled={pendingRead}
            className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 disabled:opacity-50 cursor-pointer"
          >
            Mark read
          </button>
          {onboardingPath ? (
            <button
              type="button"
              onClick={() => navigate(onboardingPath)}
              className="inline-flex items-center h-9 px-3 text-xs font-semibold rounded-lg text-[#0D93AA] cursor-pointer"
            >
              Open onboarding
            </button>
          ) : (
            <span className="text-xs text-gray-500 self-center">
              Onboarding link unavailable
            </span>
          )}
        </div>
      </article>
    </div>
  );
};
