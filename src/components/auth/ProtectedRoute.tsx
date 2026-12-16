import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { peekBusinessAdminPasscodeSignOut } from '../../auth/businessAdminAuth';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/auth';
import { getPostAuthLandingPath } from '../../config/productionSafety';
import { LoadingState } from '../common/LoadingState';

interface ProtectedRouteProps {
  children?: React.ReactNode;
  allowedRoles?: UserRole[];
}

/**
 * Guards role-scoped routes. For Super Admin paths, stays in a loading state
 * until Firebase Auth state and ID-token claims have been resolved.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { currentUser, isCheckingAuth } = useAuth();
  const location = useLocation();
  const requiresSuperAdmin = allowedRoles?.includes('super_admin') ?? false;
  const requiresExecutive = allowedRoles?.includes('executive') ?? false;
  const requiresBusinessOwner = allowedRoles?.includes('business_owner') ?? false;
  const requiresBusinessAdmin = allowedRoles?.includes('business_admin') ?? false;
  const businessPortalOnly =
    (requiresBusinessOwner || requiresBusinessAdmin) &&
    !requiresSuperAdmin &&
    !requiresExecutive;

  if (isCheckingAuth) {
    return (
      <LoadingState
        message={
          requiresSuperAdmin
            ? 'Verifying administrator authentication...'
            : requiresExecutive
              ? 'Verifying Executive authentication...'
              : requiresBusinessAdmin && !requiresBusinessOwner
                ? 'Verifying Business Admin portal access...'
                : requiresBusinessOwner
                  ? 'Verifying Owner portal access...'
                  : 'Verifying authentication...'
        }
      />
    );
  }

  if (!currentUser) {
    const passcodeNotice = peekBusinessAdminPasscodeSignOut();
    const loginTo = passcodeNotice
      ? '/login?portal=business-admin'
      : requiresExecutive
        ? '/login?portal=executive'
        : requiresBusinessAdmin && !requiresBusinessOwner && !requiresSuperAdmin
          ? '/login?portal=business-admin'
          : requiresBusinessOwner && !requiresSuperAdmin
            ? '/login?portal=business-owner'
            : '/login';
    return (
      <Navigate
        to={loginTo}
        state={
          passcodeNotice
            ? { from: location, baPasscodeNotice: passcodeNotice }
            : { from: location }
        }
        replace
      />
    );
  }

  // Role-scoped routes stay isolated (Super Admin ≠ Executive ≠ Owner ≠ BA).
  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return (
      <Navigate to={getPostAuthLandingPath(currentUser.role)} replace />
    );
  }

  if (
    requiresSuperAdmin &&
    (currentUser.role !== 'super_admin' || currentUser.authSource !== 'firebase')
  ) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    requiresExecutive &&
    (currentUser.role !== 'executive' || currentUser.authSource !== 'firebase')
  ) {
    return (
      <Navigate
        to="/login?portal=executive"
        state={{ from: location }}
        replace
      />
    );
  }

  // Firebase Owner sessions must come from a confirmed getBusinessOwnerSession.
  if (
    requiresBusinessOwner &&
    currentUser.role === 'business_owner' &&
    currentUser.authSource === 'firebase' &&
    !currentUser.businessId
  ) {
    return (
      <Navigate to="/login?portal=business-owner" state={{ from: location }} replace />
    );
  }

  // Firebase BA sessions must come from a confirmed getBusinessAdminSession.
  if (
    businessPortalOnly &&
    currentUser.role === 'business_admin' &&
    currentUser.authSource === 'firebase' &&
    !currentUser.businessId
  ) {
    return (
      <Navigate to="/login?portal=business-admin" state={{ from: location }} replace />
    );
  }

  return children ? <>{children}</> : null;
};
