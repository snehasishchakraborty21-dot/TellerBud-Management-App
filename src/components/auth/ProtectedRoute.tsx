import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/auth';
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

  if (isCheckingAuth) {
    return (
      <LoadingState
        message={
          requiresSuperAdmin
            ? 'Verifying administrator authentication...'
            : 'Verifying authentication...'
        }
      />
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Business Owner / Admin sessions must never unlock Super Admin routes.
  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    const fallbackPath =
      currentUser.role === 'super_admin'
        ? '/super-admin/dashboard'
        : '/business-owner/dashboard';
    return <Navigate to={fallbackPath} replace />;
  }

  if (
    requiresSuperAdmin &&
    (currentUser.role !== 'super_admin' || currentUser.authSource !== 'firebase')
  ) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : null;
};
