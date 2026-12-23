import { useCallback, useEffect, useRef, useState } from 'react';
import {
  mapBusinessWalletStatementError,
  validateStatementDateRange,
} from '../auth/businessWalletStatement';
import { useAuth } from '../context/AuthContext';
import { getBusinessWalletStatementForRole } from '../services/businessWalletStatementService';
import type {
  BusinessWalletStatementFormat,
  BusinessWalletStatementRole,
} from '../types/businessWalletStatement';
import {
  assertStatementDownloadStillAuthorised,
  beginStatementGeneration,
  downloadBusinessWalletStatementFile,
  endStatementGeneration,
  renderBusinessWalletStatementFile,
} from '../utils/businessWalletStatementDownload';

export function useBusinessWalletStatement(input: {
  role: BusinessWalletStatementRole | null;
  businessId: string | null;
  businessName: string;
}) {
  const { currentUser } = useAuth();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const generationRef = useRef(0);
  const sessionRef = useRef({
    uid: currentUser?.uid,
    role: input.role,
    businessId: input.businessId,
    businessName: input.businessName,
  });
  sessionRef.current = {
    uid: currentUser?.uid,
    role: input.role,
    businessId: input.businessId,
    businessName: input.businessName,
  };

  const sessionKey = [
    currentUser?.authSource || '',
    currentUser?.role || '',
    currentUser?.uid || '',
    currentUser?.businessId || '',
    input.role || '',
    input.businessId || '',
  ].join('|');

  useEffect(() => {
    cancelledRef.current = true;
    generationRef.current += 1;
    setGenerating(false);
    setError(null);
    setStatusMessage(null);
    cancelledRef.current = false;
  }, [sessionKey]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      generationRef.current += 1;
    };
  }, []);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    generationRef.current += 1;
  }, []);

  const generate = useCallback(
    async (request: {
      fromDate: string;
      toDate: string;
      format: BusinessWalletStatementFormat;
    }) => {
      const session = sessionRef.current;
      if (!session.role || !session.businessId || !session.uid) {
        setError('This account is not authorised to download this statement.');
        return;
      }
      setError(null);
      setStatusMessage(null);
      try {
        validateStatementDateRange(request.fromDate, request.toDate);
      } catch (err) {
        const mapped = mapBusinessWalletStatementError(err);
        setError(mapped.message);
        return;
      }

      let lock: symbol | null = null;
      const generationId = generationRef.current + 1;
      generationRef.current = generationId;
      cancelledRef.current = false;
      const expectedUid = session.uid;
      const expectedRole = session.role;
      const expectedBusinessId = session.businessId;
      const expectedName = session.businessName;

      try {
        lock = beginStatementGeneration();
        setGenerating(true);
        const statement = await getBusinessWalletStatementForRole(
          expectedRole,
          expectedBusinessId,
          request
        );
        const latest = sessionRef.current;
        assertStatementDownloadStillAuthorised({
          cancelled:
            cancelledRef.current || generationRef.current !== generationId,
          expectedUid,
          expectedRole,
          expectedBusinessId,
          currentUid: latest.uid,
          currentRole: latest.role,
          currentBusinessId: latest.businessId,
        });
        if (statement.businessId !== expectedBusinessId) {
          throw {
            kind: 'permission_denied',
            message:
              'Statement response did not match the authorised Business.',
          };
        }
        const file = await renderBusinessWalletStatementFile(
          statement,
          expectedRole,
          expectedName,
          request.format
        );
        const afterRender = sessionRef.current;
        assertStatementDownloadStillAuthorised({
          cancelled:
            cancelledRef.current || generationRef.current !== generationId,
          expectedUid,
          expectedRole,
          expectedBusinessId,
          currentUid: afterRender.uid,
          currentRole: afterRender.role,
          currentBusinessId: afterRender.businessId,
        });
        downloadBusinessWalletStatementFile(file);
        setStatusMessage('Download started.');
      } catch (err) {
        const mapped = mapBusinessWalletStatementError(err);
        if (mapped.kind !== 'stale_session') {
          setError(mapped.message);
        }
      } finally {
        if (lock) endStatementGeneration(lock);
        if (generationRef.current === generationId) {
          setGenerating(false);
        }
      }
    },
    []
  );

  return {
    generating,
    error,
    statusMessage,
    generate,
    cancel,
    clearError: () => setError(null),
  };
}
