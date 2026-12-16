import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  getProductionBlockedRedirect,
  isProductionBuild,
} from '../../config/productionSafety';
import { LoadingState } from '../common/LoadingState';

/**
 * Blocks mock Admin URLs and non-portal paths in production builds,
 * including direct URL entry. Live SA allow-list (onboarding + sa_reads +
 * Credit Customer Wallet), `/business-owner/*`, Executive, and login remain
 * allowed; role isolation still applies via ProtectedRoute.
 */
export const ProductionSafetyGate: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const { currentUser, isCheckingAuth } = useAuth();

  if (!isProductionBuild()) {
    return <>{children}</>;
  }

  if (isCheckingAuth) {
    return <LoadingState message="Verifying access..." />;
  }

  const isAuthenticatedSuperAdmin =
    currentUser?.role === 'super_admin' &&
    currentUser?.authSource === 'firebase';

  const redirectTo = getProductionBlockedRedirect(
    location.pathname,
    Boolean(isAuthenticatedSuperAdmin),
    true
  );

  if (redirectTo && redirectTo !== location.pathname) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
