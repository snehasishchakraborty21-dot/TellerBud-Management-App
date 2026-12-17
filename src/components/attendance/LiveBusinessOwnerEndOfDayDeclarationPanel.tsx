import React from 'react';
import { LiveEndOfDayDeclarationList } from './LiveEndOfDayDeclarationList';
import { listBusinessOwnerEndOfDayDeclarationsPage } from '../../services/businessOwnerEndOfDayDeclarationService';
import type { EndOfDayDeclarationView } from '../../types/endOfDayDeclaration';

export const LiveBusinessOwnerEndOfDayDeclarationPanel: React.FC<{
  businessDate: string;
  onView: (declaration: EndOfDayDeclarationView) => void;
}> = ({ businessDate, onView }) => (
  <LiveEndOfDayDeclarationList
    businessDate={businessDate}
    loadPage={listBusinessOwnerEndOfDayDeclarationsPage}
    onView={onView}
  />
);
