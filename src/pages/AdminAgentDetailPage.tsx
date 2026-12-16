import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LIVE_ADMIN_AGENTS_BUSINESS_GATE_NOTE,
  mapAdminAgentsError,
} from '../auth/adminAgents';
import { AdminAgentDetailPanel } from '../components/agents/AdminAgentDetailPanel';
import { getAdminAgent } from '../services/adminAgentsService';
import type { AdminAgentView } from '../types/adminAgents';
import { ADMIN_BUSINESS_ID_PATTERN } from '../types/adminAgents';

/**
 * Live Super Admin Agent profile via getAdminAgent(businessId, publicAgentId).
 * businessId must come from an explicit query (selected Business) — never from
 * the Agent path alone. History/wallets stay unavailable (Step 20O.1).
 */
export const AdminAgentDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const liveSaAgents =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';

  if (!liveSaAgents) {
    return <Navigate to="/super-admin/people/businesses" replace />;
  }

  return <LiveAdminAgentDetailPage />;
};

const LiveAdminAgentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const businessIdParam = (searchParams.get('businessId') || '').trim();

  const [agent, setAgent] = useState<AdminAgentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const detailRequestIdRef = useRef(0);
  const businessIdRef = useRef(businessIdParam);
  const publicAgentIdRef = useRef((id || '').trim());
  businessIdRef.current = businessIdParam;
  publicAgentIdRef.current = (id || '').trim();

  const businessIdValid = ADMIN_BUSINESS_ID_PATTERN.test(businessIdParam);
  const requestedPublicAgentId = (id || '').trim();

  const loadAgent = useCallback(async () => {
    if (!requestedPublicAgentId || !businessIdValid) {
      detailRequestIdRef.current += 1;
      setAgent(null);
      setError(
        !businessIdValid
          ? LIVE_ADMIN_AGENTS_BUSINESS_GATE_NOTE
          : 'Agent was not found for the selected Business.'
      );
      setLoading(false);
      setIsRefreshing(false);
      return;
    }

    const requestId = ++detailRequestIdRef.current;
    const requestPublicId = requestedPublicAgentId;
    const requestBusinessId = businessIdParam;
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminAgent({
        businessId: requestBusinessId,
        publicAgentId: requestPublicId,
      });
      if (requestId !== detailRequestIdRef.current) return;
      if (
        businessIdRef.current !== requestBusinessId ||
        publicAgentIdRef.current !== requestPublicId
      ) {
        return;
      }
      // Never accept a mismatched / substituted Agent identity.
      if (res.agent.publicAgentId !== requestPublicId) {
        setAgent(null);
        setError(
          'Agent was not found for the selected Business. A similarly named Agent is never substituted.'
        );
        return;
      }
      setAgent(res.agent);
    } catch (err) {
      if (requestId !== detailRequestIdRef.current) return;
      if (
        businessIdRef.current !== requestBusinessId ||
        publicAgentIdRef.current !== requestPublicId
      ) {
        return;
      }
      setAgent(null);
      setError(mapAdminAgentsError(err).message);
    } finally {
      if (
        requestId === detailRequestIdRef.current &&
        businessIdRef.current === requestBusinessId &&
        publicAgentIdRef.current === requestPublicId
      ) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [requestedPublicAgentId, businessIdValid, businessIdParam]);

  useEffect(() => {
    void loadAgent();
  }, [loadAgent]);

  const backToList = () => {
    const qs = businessIdValid
      ? `?businessId=${encodeURIComponent(businessIdParam)}`
      : '';
    navigate(`/super-admin/people/agents${qs}`);
  };

  return (
    <div className="w-full max-w-none box-border px-4 sm:px-5 lg:px-6 py-4 sm:py-5">
      <AdminAgentDetailPanel
        agent={agent}
        businessId={businessIdValid ? businessIdParam : ''}
        loading={loading && !agent}
        error={error}
        onBack={backToList}
        onRefresh={() => {
          setIsRefreshing(true);
          void loadAgent();
        }}
        isRefreshing={isRefreshing}
      />
    </div>
  );
};
