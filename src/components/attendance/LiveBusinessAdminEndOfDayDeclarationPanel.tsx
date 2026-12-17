import React from 'react';
import { LiveEndOfDayDeclarationList } from './LiveEndOfDayDeclarationList';
import { listBusinessAdminEndOfDayDeclarationsPage } from '../../services/businessAdminEndOfDayDeclarationService';
import type { EndOfDayDeclarationView } from '../../types/endOfDayDeclaration';

export const LiveBusinessAdminEndOfDayDeclarationPanel: React.FC<{
  businessDate: string;
  onView: (declaration: EndOfDayDeclarationView) => void;
}> = ({ businessDate, onView }) => (
  <LiveEndOfDayDeclarationList
    businessDate={businessDate}
    loadPage={listBusinessAdminEndOfDayDeclarationsPage}
    onView={onView}
  />
);
