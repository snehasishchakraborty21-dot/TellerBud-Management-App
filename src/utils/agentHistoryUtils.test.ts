import { describe, expect, it } from 'vitest';
import { MOCK_AGENTS } from '../data/mockAgentData';
import {
  getAgentOperationalHistory,
  LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
} from './agentHistoryUtils';

const demoAgent = MOCK_AGENTS[0];

describe('getAgentOperationalHistory live gate', () => {
  it('refuses live Firebase Owner direct calls with unavailable (not empty)', () => {
    const result = getAgentOperationalHistory(demoAgent, {
      authSource: 'firebase',
    });
    expect(result).toEqual({
      available: false,
      message: LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
    });
    expect(result.available).toBe(false);
    expect(
      result.available === false && result.message
    ).not.toMatch(/no activity|no historical/i);
  });

  it('refuses live Firebase Super Admin direct calls with unavailable', () => {
    const result = getAgentOperationalHistory(demoAgent, {
      authSource: 'firebase',
    });
    expect(result).toEqual({
      available: false,
      message: LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
    });
  });

  it('returns demo records for local sessions including liquidity types', () => {
    const result = getAgentOperationalHistory(demoAgent, {
      authSource: 'local',
    });
    expect(result.available).toBe(true);
    if (result.available) {
      expect(result.records.length).toBeGreaterThan(0);
      const types = new Set(result.records.map((r) => r.type));
      expect(
        [...types].some(
          (t) =>
            /Walk-In|Pickup|Cash \/ Float|Agent-to-Agent Liquidity|Liquidity/i.test(
              t
            )
        )
      ).toBe(true);
    }
  });

  it('returns demo records when session is omitted (legacy demo callers)', () => {
    const result = getAgentOperationalHistory(demoAgent);
    expect(result.available).toBe(true);
    if (result.available) {
      expect(result.records.length).toBeGreaterThan(0);
    }
  });
});
