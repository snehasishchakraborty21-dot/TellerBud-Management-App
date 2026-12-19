import React from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
} from '../auth/liveOwnerSession';
import { LiveEndOfDayDeclarationDetail } from '../components/attendance/LiveEndOfDayDeclarationDetail';
import {
  getBusinessAdminEndOfDayDeclaration,
  reviewBusinessAdminEndOfDayDeclaration,
} from '../services/businessAdminEndOfDayDeclarationService';
import {
  getBusinessOwnerEndOfDayDeclaration,
  reviewBusinessOwnerEndOfDayDeclaration,
} from '../services/businessOwnerEndOfDayDeclarationService';

export const EndOfDayDeclarationDetailPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { shiftId = '' } = useParams<{ shiftId: string }>();
  const id = shiftId.trim();

  if (isLiveFirebaseBusinessAdminSession(currentUser)) {
    return (
      <LiveEndOfDayDeclarationDetail
        shiftId={id}
        load={getBusinessAdminEndOfDayDeclaration}
        review={reviewBusinessAdminEndOfDayDeclaration}
      />
    );
  }
  if (isLiveFirebaseBusinessOwnerSession(currentUser)) {
    return (
      <LiveEndOfDayDeclarationDetail
        shiftId={id}
        load={getBusinessOwnerEndOfDayDeclaration}
        review={reviewBusinessOwnerEndOfDayDeclaration}
      />
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-4 w-full">
      <h1 className="text-base font-bold text-[#102025]">Cash declarations</h1>
      <p className="text-xs text-gray-600 mt-1">
        Cash declarations are available in a live Business Owner or Business Admin session.
      </p>
    </div>
  );
};
