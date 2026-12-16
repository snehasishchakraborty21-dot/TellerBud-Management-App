/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CashFloatStatusHistoryCard } from './CashFloatStatusHistoryCard';

afterEach(() => {
  cleanup();
});

describe('CashFloatStatusHistoryCard completed readback', () => {
  it('renders Owner fulfilment and Agent receipt as distinct timed events', () => {
    render(
      <CashFloatStatusHistoryCard
        history={[
          {
            id: '1-submitted',
            status: 'Request Submitted',
            actor: 'TB-AGT-000001',
            timestamp: '2026-12-05T10:00:00.000Z',
          },
          {
            id: '1-decided',
            status: 'Approved',
            actor: 'TB-BOO-009901',
            timestamp: '2026-12-05T11:00:00.000Z',
          },
          {
            id: '1-owner-fulfilment',
            status: 'Owner Fulfilment Reported',
            actor: 'TB-BOO-009901',
            timestamp: '2026-12-05T12:00:00.000Z',
            manualReference: 'float-desk-9',
          },
          {
            id: '1-agent-receipt',
            status: 'Completed — Agent Confirmed Receipt of Full Amount',
            actor: 'TB-AGT-000001',
            timestamp: '2026-12-05T13:15:00.000Z',
          },
        ]}
      />
    );

    expect(screen.getByText('Owner Fulfilment Reported')).toBeTruthy();
    expect(
      screen.getByText('Completed — Agent Confirmed Receipt of Full Amount')
    ).toBeTruthy();
    expect(screen.getByText(/Manual reference: float-desk-9/i)).toBeTruthy();
    expect(screen.getAllByText(/By TB-AGT-000001/i).length).toBeGreaterThan(0);
    expect(screen.getByText('05 Dec 2026, 02:00 PM')).toBeTruthy();
    expect(screen.getByText('05 Dec 2026, 03:15 PM')).toBeTruthy();
  });
});
