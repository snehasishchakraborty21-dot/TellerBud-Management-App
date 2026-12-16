import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LIVE_SUPER_ADMIN_MOCK_NOTIFICATIONS_CONFIG_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_SYSTEM_SETTINGS_BLOCKED_MESSAGE,
} from '../auth/liveSuperAdminSession';
import {
  ConfigurationUnavailableError,
  isConfigurationUnavailableError,
} from './configurationUnavailable';
import { systemSettingsService } from './systemSettingsService';
import { revenueSplitService } from './revenueSplitService';
import { tellerBudNotificationService } from './tellerBudNotificationService';
import {
  getStoredServiceModes,
  getStoredServiceModeById,
  getServiceModeHistory,
  saveServiceModeRecord,
} from '../data/mockServiceModes';
import { organizationService } from './organizationService';
import type { AuthenticatedUser } from '../types/auth';

const liveSa = { role: 'super_admin' as const, authSource: 'firebase' as const };
const demoSa = { role: 'super_admin' as const, authSource: 'local' as const };
const liveOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};

describe('Configuration mock services live Super Admin gate', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: () => null,
      length: 0,
    });
  });

  it('throws unavailable for System Settings reads — not default empty settings', () => {
    expect(() => systemSettingsService.getSettings(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() => systemSettingsService.getHistory(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    try {
      systemSettingsService.getSettings(liveSa);
    } catch (err) {
      expect(isConfigurationUnavailableError(err)).toBe(true);
      expect((err as Error).message).toBe(
        LIVE_SUPER_ADMIN_MOCK_SYSTEM_SETTINGS_BLOCKED_MESSAGE
      );
    }

    const demo = systemSettingsService.getSettings(demoSa);
    expect(demo.platformName).toBe('TellerBud');
    expect(systemSettingsService.getSettings(liveOwner).platformName).toBe(
      'TellerBud'
    );

    expect(() =>
      systemSettingsService.saveSettings(demo, [], liveSa)
    ).toThrow(ConfigurationUnavailableError);
  });

  it('throws unavailable for Revenue Split reads and blocks writes without inventing success', () => {
    expect(() => revenueSplitService.getHistory(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() => revenueSplitService.getActiveSplit(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() => revenueSplitService.getScheduledSplit(liveSa)).toThrow(
      ConfigurationUnavailableError
    );

    const before = revenueSplitService.getHistory(demoSa).length;
    const blocked = revenueSplitService.applyNewSplit({
      tellerBudShare: 25,
      businessOwnerShare: 75,
      reason: 'Should not apply in live Super Admin session at all.',
      applyImmediately: true,
      adminName: 'Test',
      adminId: 'TB-EMP-000001',
      session: liveSa,
    });
    expect(blocked.success).toBe(false);
    expect(blocked.message).toBe(
      LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE
    );
    expect(blocked.config).toBeUndefined();
    expect(revenueSplitService.getHistory(demoSa).length).toBe(before);
  });

  it('throws unavailable for Service Modes reads and blocks localStorage writes', () => {
    expect(() => getStoredServiceModes(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() => getStoredServiceModeById('TB-SVC-CP-001', liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() => getServiceModeHistory(undefined, liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect((localStorage.setItem as ReturnType<typeof vi.fn>).mock.calls).toEqual(
      []
    );

    const demoModes = getStoredServiceModes(demoSa);
    expect(demoModes.length).toBeGreaterThan(0);

    expect(() =>
      saveServiceModeRecord(demoModes[0], undefined, liveSa)
    ).toThrow(ConfigurationUnavailableError);
    expect(LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE).toMatch(
      /Service Modes/i
    );
  });

  it('throws unavailable for Configuration Notifications reads; header feed returns []', () => {
    expect(() => tellerBudNotificationService.getAll(liveSa)).toThrow(
      ConfigurationUnavailableError
    );
    expect(() =>
      tellerBudNotificationService.getById('TB-NTF-001', liveSa)
    ).toThrow(ConfigurationUnavailableError);
    expect(() =>
      tellerBudNotificationService.getSummaryMetrics(liveSa)
    ).toThrow(ConfigurationUnavailableError);

    expect(tellerBudNotificationService.getAdminNotifications(liveSa)).toEqual(
      []
    );
    expect(LIVE_SUPER_ADMIN_MOCK_NOTIFICATIONS_CONFIG_BLOCKED_MESSAGE).toMatch(
      /Configuration → Notifications/i
    );

    const before = tellerBudNotificationService.getAll(demoSa).length;
    tellerBudNotificationService.markAllAsRead('Tester', liveSa);
    expect(tellerBudNotificationService.getAll(demoSa).length).toBe(before);
  });

  it('blocks organizationService mock device reads/writes for live SA', () => {
    expect(() => organizationService.getAllGlobalDevices(liveSa)).toThrow(
      ConfigurationUnavailableError
    );

    const actor = {
      uid: 'sa-1',
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live SA',
    } as AuthenticatedUser;

    const registered = organizationService.registerDevice(actor, {
      deviceName: 'Should Not Persist',
      deviceType: 'POS Terminal',
      serialNumber: `SN-LIVE-BLOCK-${Date.now()}`,
    });
    expect(registered.success).toBe(false);
    expect(registered.error).toBe(LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE);
    expect(registered.device).toBeUndefined();

    const demoDevices = organizationService.getAllGlobalDevices(demoSa);
    expect(Array.isArray(demoDevices)).toBe(true);
  });

  it('clears live refusal when switching demo → live → demo', () => {
    const demoSettings = systemSettingsService.getSettings(demoSa);
    expect(demoSettings.platformName).toBe('TellerBud');

    expect(() => systemSettingsService.getSettings(liveSa)).toThrow(
      ConfigurationUnavailableError
    );

    expect(systemSettingsService.getSettings(demoSa).platformName).toBe(
      'TellerBud'
    );
    expect(getStoredServiceModes(demoSa).length).toBeGreaterThan(0);
  });
});
