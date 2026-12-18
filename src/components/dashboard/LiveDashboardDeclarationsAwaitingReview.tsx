import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatEndOfDayDeclaredCount,
  mapEndOfDayDeclarationError,
} from '../../auth/endOfDayDeclaration';
import { formatOwnerWorkShiftClockTime } from '../../auth/businessOwnerAgentWorkShift';
import { isAfricaLusakaCivilDate } from '../../services/endOfDayDeclarationRequest';
import type {
  EndOfDayDeclarationView,
  ListEndOfDayDeclarationsInput,
  ListEndOfDayDeclarationsResponse,
} from '../../types/endOfDayDeclaration';
import { END_OF_DAY_DECLARATION_STATUS_SUBMITTED } from '../../types/endOfDayDeclaration';

export const DECLARATIONS_AWAITING_REVIEW_LABEL = 'Declarations awaiting review';
export const DASHBOARD_DECLARATION_REVIEW_PAGE_SIZE = 5;
export const END_OF_DAY_DECLARATION_LIST_PATH =
  '/business-owner/attendance-end-of-day?tab=eod';

export function endOfDayDeclarationDetailPath(shiftId: string): string {
  return `/business-owner/attendance-end-of-day/declarations/${encodeURIComponent(shiftId)}`;
}

export function dashboardDeclarationListInput(
  businessDate: string
): ListEndOfDayDeclarationsInput {
  return {
    businessDate,
    status: END_OF_DAY_DECLARATION_STATUS_SUBMITTED,
    pageSize: DASHBOARD_DECLARATION_REVIEW_PAGE_SIZE,
  };
}

export interface LiveDashboardDeclarationsAwaitingReviewProps {
  businessDate: string;
  sessionKey: string;
  listPage: (
    input: ListEndOfDayDeclarationsInput
  ) => Promise<ListEndOfDayDeclarationsResponse>;
}

export const LiveDashboardDeclarationsAwaitingReview: React.FC<
  LiveDashboardDeclarationsAwaitingReviewProps
> = ({ businessDate, sessionKey, listPage }) => {
  const [declarations, setDeclarations] = useState<EndOfDayDeclarationView[]>(
    []
  );
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const businessDateRef = useRef(businessDate);
  const sessionKeyRef = useRef(sessionKey);
  businessDateRef.current = businessDate;
  sessionKeyRef.current = sessionKey;

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const dateAtStart = businessDateRef.current;
    const keyAtStart = sessionKeyRef.current;
    const isCurrent = () =>
      requestId === requestIdRef.current &&
      dateAtStart === businessDateRef.current &&
      keyAtStart === sessionKeyRef.current;

    setLoading(true);
    setError(null);
    setDeclarations([]);
    setNextPageToken(null);

    if (!isAfricaLusakaCivilDate(dateAtStart)) {
      if (!isCurrent()) return;
      setError('businessDate must be a valid Africa/Lusaka calendar date.');
      setLoading(false);
      return;
    }

    try {
      const page = await listPage(dashboardDeclarationListInput(dateAtStart));
      if (!isCurrent()) return;
      if (page.businessDate !== dateAtStart) {
        setError('Invalid listEndOfDayDeclarations response.');
        return;
      }
      setDeclarations(
        page.declarations.filter(
          (declaration) =>
            declaration.status === END_OF_DAY_DECLARATION_STATUS_SUBMITTED &&
            declaration.businessDate === dateAtStart
        )
      );
      setNextPageToken(page.nextPageToken);
    } catch (err) {
      if (!isCurrent()) return;
      setDeclarations([]);
      setNextPageToken(null);
      setError(mapEndOfDayDeclarationError(err).message);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [listPage]);

  useEffect(() => {
    requestIdRef.current += 1;
    void load();
  }, [businessDate, sessionKey, load]);

  return (
    <section className="bg-white border border-gray-100 rounded-xl p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#102025]">
          {DECLARATIONS_AWAITING_REVIEW_LABEL}
        </h3>
        {!loading && !error && nextPageToken ? (
          <Link
            to={END_OF_DAY_DECLARATION_LIST_PATH}
            className="text-xs font-semibold text-[#0D93AA]"
          >
            View all
          </Link>
        ) : null}
      </div>

      {loading ? (
        <p className="text-xs text-gray-500">
          Loading declarations awaiting review…
        </p>
      ) : null}

      {!loading && error ? (
        <div className="space-y-2">
          <p className="text-xs text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="text-xs font-semibold text-[#0D93AA]"
          >
            Retry
          </button>
        </div>
      ) : null}

      {!loading && !error && declarations.length === 0 ? (
        <p className="text-xs text-gray-500">No submitted declarations</p>
      ) : null}

      {!loading && !error && declarations.length > 0 ? (
        <ul className="divide-y divide-gray-100">
          {declarations.map((declaration) => (
            <li key={declaration.declarationId}>
              <Link
                to={endOfDayDeclarationDetailPath(declaration.shiftId)}
                className="grid grid-cols-1 sm:grid-cols-4 gap-1 py-2.5 text-xs"
              >
                <span className="font-semibold text-gray-900">
                  {declaration.agentDisplayName?.trim() ||
                    declaration.publicAgentId}
                </span>
                <span className="font-mono text-gray-600">
                  {declaration.shiftId}
                </span>
                <span className="font-semibold text-gray-900">
                  {formatEndOfDayDeclaredCount(declaration.declaredCash)}
                </span>
                <span className="text-gray-600">
                  {formatOwnerWorkShiftClockTime(declaration.submittedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
};
