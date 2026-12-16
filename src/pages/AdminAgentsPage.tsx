import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AdminTellerBudEmployeesMonitor } from '../components/agents/AdminTellerBudEmployeesMonitor';

/**
 * Live Super Admin TellerBud Employees list.
 * Non-live sessions keep the prior redirect away from mock Agent balances.
 */
export const AdminAgentsPage: React.FC = () => {
  const { currentUser } = useAuth();
  const liveSaEmployees =
    currentUser?.role === 'super_admin' &&
    currentUser.authSource === 'firebase';

  useEffect(() => {
    document.title = 'TellerBud Employees | TellerBud';
  }, []);

  if (!liveSaEmployees) {
    return <Navigate to="/super-admin/people/businesses" replace />;
  }

  const sessionKey = `${currentUser?.uid || ''}|sa-employees`;

  return (
    <div className="h-full min-h-0 p-3 sm:p-4 lg:p-5">
      <AdminTellerBudEmployeesMonitor sessionKey={sessionKey} />
    </div>
  );
};
