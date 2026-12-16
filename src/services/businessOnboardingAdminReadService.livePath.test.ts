import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: { uid: 'sa-live-1' } }),
}));

import {
  fetchOnboardingApplicationDetail,
  fetchOnboardingApplicationsPage,
} from './businessOnboardingAdminReadService';

const liveSummary = {
  applicationId: 'app-live-1',
  status: 'Pending Review',
  websiteData: {
    ownerFullName: 'Live Applicant',
    businessName: 'Live Agency',
  },
};

describe('live Super Admin onboarding reads', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('loads the list through listBusinessOnboardingApplications', async () => {
    mockCallable.mockResolvedValue({
      data: { applications: [liveSummary], nextPageToken: null },
    });
    const page = await fetchOnboardingApplicationsPage({
      pageSize: 20,
      pageToken: null,
      status: 'ALL',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'listBusinessOnboardingApplications'
    );
    expect(mockCallable).toHaveBeenCalledWith({ pageSize: 20, status: 'ALL' });
    expect(page.applications.map((row) => row.id)).toEqual(['app-live-1']);
    expect(JSON.stringify(mockCallable.mock.calls)).not.toContain('app_biz_onb_');
  });

  it('loads detail through getBusinessOnboardingApplication', async () => {
    mockCallable.mockResolvedValue({
      data: {
        application: {
          ...liveSummary,
          statusHistory: [],
          auditLogs: [],
        },
      },
    });
    const detail = await fetchOnboardingApplicationDetail('app-live-1');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'getBusinessOnboardingApplication'
    );
    expect(mockCallable).toHaveBeenCalledWith({ applicationId: 'app-live-1' });
    expect(detail.id).toBe('app-live-1');
    expect(detail.securePasscodeSetupLink).toBeUndefined();
  });
});
