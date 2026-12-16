/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { CashFloatActionPanel } from './CashFloatActionPanel';

afterEach(() => {
  cleanup();
});

describe('CashFloatActionPanel live completed vs owner_fulfilled', () => {
  it('shows owner_fulfilled as awaiting Agent confirmation with no actions', () => {
    const onInitiateAction = vi.fn();
    render(
      <CashFloatActionPanel
        status="Fulfilment Reported"
        onInitiateAction={onInitiateAction}
        liveDecisionOnly
        fulfilmentMethod="Physical Cash Handover"
        fulfilmentReportedAt="2026-12-05T12:00:00.000Z"
        fulfilmentManualReference="desk-42"
      />
    );

    expect(
      screen.getByText(/Fulfilment Reported — Awaiting Agent Confirmation/i)
    ).toBeTruthy();
    expect(screen.getByText(/Method: Physical Cash Handover/i)).toBeTruthy();
    expect(screen.getByText(/Ref: desk-42/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Report Fulfilment/i })
    ).toBeNull();
    expect(screen.queryByText(/wallet debit/i)).toBeNull();
  });

  it('shows completed distinctly with Agent Lusaka time, agent id, and no actions', () => {
    const onInitiateAction = vi.fn();
    render(
      <CashFloatActionPanel
        status="Completed"
        onInitiateAction={onInitiateAction}
        liveDecisionOnly
        fulfilmentMethod="Manual Float Transfer"
        fulfilmentReportedAt="2026-12-05T12:00:00.000Z"
        fulfilmentManualReference="float-desk-9"
        agentReceiptConfirmedAt="2026-12-05T13:15:00.000Z"
        agentReceiptConfirmedByPublicAgentId="TB-AGT-000001"
      />
    );

    expect(
      screen.getByText(/Completed — Agent Confirmed Receipt of Full Amount/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/does not mean a wallet debit, provider transfer/i)
    ).toBeTruthy();
    expect(screen.getByText(/Owner method: Manual Float Transfer/i)).toBeTruthy();
    expect(screen.getByText(/Owner ref: float-desk-9/i)).toBeTruthy();
    expect(screen.getByText(/Confirmed by TB-AGT-000001/i)).toBeTruthy();
    // Africa/Lusaka via formatWithdrawalDate
    expect(screen.getByText(/Agent confirmed 05 Dec 2026, 03:15 PM/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reject/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Report Fulfilment/i })
    ).toBeNull();
  });

  it('tolerates completed with missing optional receipt display fields', () => {
    const { container } = render(
      <CashFloatActionPanel
        status="Completed"
        onInitiateAction={vi.fn()}
        liveDecisionOnly
        fulfilmentMethod="Physical Cash Handover"
        fulfilmentReportedAt="2026-12-05T12:00:00.000Z"
      />
    );

    const panel = within(container);
    expect(
      panel.getByText(/Completed — Agent Confirmed Receipt of Full Amount/i)
    ).toBeTruthy();
    expect(panel.queryByText(/Confirmed by TB-/i)).toBeNull();
    expect(panel.queryByText(/^Agent confirmed /i)).toBeNull();
    expect(panel.queryByRole('button')).toBeNull();
  });
});
