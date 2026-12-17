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

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-4">
      <button
        type="button"
        onClick={() => navigate(LIST_PATH)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D93AA]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Notifications
      </button>

      {isLoading ? (
        <div className="flex items-center gap-2 py-16 text-xs text-gray-500 justify-center">
          <Loader2 size={16} className="animate-spin" />
          Loading notification
        </div>
      ) : notFound ? (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <h1 className="text-base font-bold text-gray-900">Notification was not found.</h1>
        </div>
      ) : error ? (
        <div className="bg-white rounded-xl border border-rose-200 p-8 text-center" role="alert">
          <AlertCircle size={20} className="mx-auto text-rose-500" />
          <p className="mt-2 text-xs text-gray-600">{error}</p>
          <button
            type="button"
            onClick={() => setRetrySeq((value) => value + 1)}
            className="mt-4 inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0D93AA] text-white"
          >
            Retry
          </button>
        </div>
      ) : notification ? (
        <article className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h1 className="text-base font-bold text-[#102025]">{notification.title}</h1>
          <p className="text-sm text-gray-700">{notification.message}</p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-gray-600">
            <div>
              <dt className="font-semibold text-gray-500">Business</dt>
              <dd>{notification.businessName ?? 'Business name unavailable'}</dd>
            </div>
            <div>
              <dt className="font-semibold text-gray-500">Application</dt>
              <dd>{notification.applicationId}</dd>
            </div>
            <div>
              <dt className="font-semibold text-gray-500">Created</dt>
              <dd>
                <time dateTime={notification.createdAt}>
                  {formatSuperAdminNotificationTime(notification.createdAt)}
                </time>
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-gray-500">Status</dt>
              <dd>
                {notification.read ? 'Read' : 'Unread'}
                {notification.readAt ? (
                  <>
                    {' · '}
                    <time dateTime={notification.readAt}>
                      {formatSuperAdminNotificationTime(notification.readAt)}
                    </time>
                  </>
                ) : null}
              </dd>
            </div>
          </dl>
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
              className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 disabled:opacity-50"
            >
              Mark read
            </button>
            {onboardingPath ? (
              <button
                type="button"
                onClick={() => navigate(onboardingPath)}
                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg text-[#0D93AA]"
              >
                Open onboarding
              </button>
            ) : (
              <span className="text-xs text-gray-500">Onboarding link unavailable</span>
            )}
          </div>
        </article>
      ) : null}
    </div>
  );
};
