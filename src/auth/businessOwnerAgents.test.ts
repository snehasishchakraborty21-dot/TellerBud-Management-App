import { describe, expect, it } from 'vitest';
import {
  LIVE_OWNER_AGENTS_EFFECTIVE_NOTE,
  LIVE_OWNER_AGENTS_OPEN_SHIFT_NOTE,
  formatOwnerAgentCurrentPlacement,
  formatOwnerAgentOpenShiftPlacement,
  mapBusinessOwnerAgentsError,
  ownerAgentAvailabilityPreferenceLabel,
  ownerAgentEffectiveAvailabilityLabel,
  parseBusinessOwnerAgentView,
  parseGetBusinessOwnerAgentResponse,
  parseListBusinessOwnerAgentsResponse,
} from './businessOwnerAgents';

function sampleAgent(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Synth BoothAgent',
    accountStatus: 'Active',
    storeId: 'TB-STR-000001',
    boothId: 'TB-BTH-000001',
    storeName: 'Cairo Road',
    boothName: 'Counter 1',
    authProvisioned: true,
    createdAt: '2026-12-01T10:00:00.000Z',
    availabilityPreference: true,
    availabilityUpdatedAt: '2026-12-06T08:00:00.000Z',
    effectiveAvailable: true,
    openShift: {
      shiftId: 'TB-SHF-000001',
      startedAt: '2026-12-06T07:00:00.000Z',
      businessDate: '2026-12-06',
      storeId: 'TB-STR-000002',
      boothId: 'TB-BTH-000002',
      storeName: 'Shift Store',
      boothName: 'Shift Booth',
      servicePointName: null,
    },
    phone: '+260977000000',
    authUid: 'firebase-uid-secret',
    ...overrides,
  };
}

describe('parseBusinessOwnerAgentView', () => {
  it('parses allowlisted facts and drops phone/Auth UID', () => {
    const parsed = parseBusinessOwnerAgentView(sampleAgent());
    expect(parsed).not.toBeNull();
    expect(parsed?.publicAgentId).toBe('TB-AGT-000001');
    expect(parsed?.effectiveAvailable).toBe(true);
    expect(parsed).not.toHaveProperty('phone');
    expect(parsed).not.toHaveProperty('authUid');
    expect(JSON.stringify(parsed)).not.toMatch(/\+260977|firebase-uid/i);
  });

  it('treats null preference/effectiveAvailable as unavailable data, not Offline', () => {
    const unprovisioned = parseBusinessOwnerAgentView(
      sampleAgent({
        authProvisioned: false,
        availabilityPreference: null,
        availabilityUpdatedAt: null,
        effectiveAvailable: null,
        openShift: null,
      })
    );
    expect(unprovisioned?.availabilityPreference).toBeNull();
    expect(unprovisioned?.effectiveAvailable).toBeNull();
    expect(
      ownerAgentAvailabilityPreferenceLabel(null)
    ).toBe('Account data unavailable');
    expect(ownerAgentEffectiveAvailabilityLabel(null)).toBe(
      'Availability data unavailable'
    );
    expect(ownerAgentEffectiveAvailabilityLabel(false)).toBe(
      'Not available for new offers'
    );
    expect(ownerAgentEffectiveAvailabilityLabel(true)).toBe(
      'Available for new offers'
    );
    expect(ownerAgentAvailabilityPreferenceLabel(false)).toBe(
      'Prefers Offline'
    );
  });

  it('keeps current booth distinct from open-shift snapshot', () => {
    const parsed = parseBusinessOwnerAgentView(sampleAgent())!;
    expect(formatOwnerAgentCurrentPlacement(parsed)).toContain('Cairo Road');
    expect(formatOwnerAgentCurrentPlacement(parsed)).toContain('Counter 1');
    expect(
      formatOwnerAgentOpenShiftPlacement(parsed.openShift!)
    ).toContain('Shift Booth');
    expect(LIVE_OWNER_AGENTS_OPEN_SHIFT_NOTE).toMatch(/shift start/i);
    expect(LIVE_OWNER_AGENTS_EFFECTIVE_NOTE).toMatch(/Available for new offers/i);
  });

  it('rejects invalid publicAgentId / account status', () => {
    expect(
      parseBusinessOwnerAgentView(
        sampleAgent({ publicAgentId: 'AGT-1' })
      )
    ).toBeNull();
    expect(
      parseBusinessOwnerAgentView(
        sampleAgent({ accountStatus: 'Pending' })
      )
    ).toBeNull();
  });
});

describe('list/get parsing and errors', () => {
  it('filters invalid list rows and keeps pagination', () => {
    const page = parseListBusinessOwnerAgentsResponse({
      agents: [
        sampleAgent(),
        sampleAgent({ publicAgentId: 'BAD', displayName: 'Bad' }),
        sampleAgent({
          publicAgentId: 'TB-AGT-000002',
          displayName: 'Second',
          effectiveAvailable: false,
        }),
      ],
      nextPageToken: 'tok-2',
    });
    expect(page.agents.map((a) => a.publicAgentId)).toEqual([
      'TB-AGT-000001',
      'TB-AGT-000002',
    ]);
    expect(page.nextPageToken).toBe('tok-2');
  });

  it('maps not-found for stale/foreign detail', () => {
    expect(
      mapBusinessOwnerAgentsError({
        code: 'functions/not-found',
        message: 'Agent was not found.',
      }).kind
    ).toBe('not_found');
  });

  it('rejects invalid get payloads', () => {
    let err: unknown;
    try {
      parseGetBusinessOwnerAgentResponse({ agent: null });
    } catch (e) {
      err = e;
    }
    expect(err).toMatchObject({ kind: 'invalid_argument' });
  });
});
