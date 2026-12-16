import { describe, expect, it } from 'vitest';
import { chatReportService } from './chatReportService';
import { LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE } from '../auth/liveOwnerSession';
import type { AuthenticatedUser } from '../types/auth';
import type { ChatReportFilterState } from '../types/chat';

const filters: ChatReportFilterState = {
  chatType: 'ALL',
  status: 'ALL',
  storeId: 'ALL',
  boothId: 'ALL',
  agentId: 'ALL',
};

function actor(
  partial: Partial<AuthenticatedUser> &
    Pick<AuthenticatedUser, 'role' | 'authSource'>
): AuthenticatedUser {
  return {
    uid: 'uid-1',
    fullName: 'Test User',
    email: 'test@example.com',
    roleLabel: partial.role,
    initials: 'TU',
    accountStatus: 'Active',
    businessId: 'BIZ-LUS-001',
    ...partial,
  };
}

describe('chatReportService live Owner gate', () => {
  it('blocks mock list/KPI/export/detail for live Firebase Owners', () => {
    const live = actor({ role: 'business_owner', authSource: 'firebase' });
    expect(chatReportService.getFilteredConversations(live, filters)).toEqual(
      []
    );
    expect(chatReportService.getKPIs(live, filters)).toEqual({
      totalConversations: 0,
      customerToAgentChats: 0,
      agentToAgentChats: 0,
      messagesToday: 0,
    });
    expect(() =>
      chatReportService.getConversationByReference('CHAT-1', live)
    ).toThrow(LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE);
    expect(() => chatReportService.exportReportCSV(live, filters)).toThrow(
      LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE
    );
    expect(() =>
      chatReportService.exportTranscriptCSV('CHAT-1', live)
    ).toThrow(LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE);
  });

  it('preserves demo Chat Report for local Owners', () => {
    const demo = actor({ role: 'business_owner', authSource: 'local' });
    const rows = chatReportService.getFilteredConversations(demo, filters);
    expect(rows.length).toBeGreaterThan(0);
  });

  it('does not treat Super Admin mock Chat Report as Owner live callable scope', () => {
    const sa = actor({
      role: 'super_admin',
      authSource: 'firebase',
      businessId: 'BIZ-LUS-001',
    });
    // SA may still use the prototype service, but is not forced through the
    // Owner conversations callable (page branching never mounts it for SA).
    expect(chatReportService.getFilteredConversations(sa, filters).length).toBeGreaterThan(
      0
    );
  });
});
