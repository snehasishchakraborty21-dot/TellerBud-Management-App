/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockCreate = vi.fn();

vi.mock('../../services/adminTellerBudEmployeesService', () => ({
  createAdminTellerBudEmployeeWithReconcile: (...args: unknown[]) =>
    mockCreate(...args),
}));

import { CreateTellerBudEmployeeModal } from './CreateTellerBudEmployeeModal';

const CREATED = {
  executiveId: 'TB-EMP-000010',
  name: 'Ada Executive',
  jobTitle: 'Onboarding Executive',
  status: 'active' as const,
  phoneE164: '+260970026001',
  authLinked: true,
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderModal(sessionKey = 'sa-1|sa-employees') {
  return render(
    <MemoryRouter>
      <CreateTellerBudEmployeeModal
        isOpen
        sessionKey={sessionKey}
        onClose={() => undefined}
      />
    </MemoryRouter>
  );
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Ada Executive' },
  });
  fireEvent.change(screen.getByLabelText('Phone (+260)'), {
    target: { value: '+260970026001' },
  });
  fireEvent.change(screen.getByLabelText('Job title (optional)'), {
    target: { value: 'Onboarding Executive' },
  });
}

describe('CreateTellerBudEmployeeModal', () => {
  it('rejects invalid name and phone before calling create', async () => {
    renderModal();
    fireEvent.change(screen.getByLabelText('Phone (+260)'), {
      target: { value: '0970026001' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(
        screen.getByText(/name must be 1 to 120 characters/i)
      ).toBeTruthy();
    });
    expect(mockCreate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Ada Executive' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(
        screen.getByText(/phoneE164 must be \+260 followed by exactly nine digits/i)
      ).toBeTruthy();
    });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('reuses the same idempotency key when retrying the same details', async () => {
    mockCreate
      .mockResolvedValueOnce({
        ok: false,
        error: {
          kind: 'already_exists',
          message: 'This phone is already bound to another TellerBud employee.',
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        result: { employee: CREATED, created: true },
      });
    renderModal();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    const firstKey = (mockCreate.mock.calls[0][0] as { idempotencyKey: string })
      .idempotencyKey;
    expect(firstKey).toMatch(/^[A-Za-z0-9_-]{8,128}$/);

    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
    expect(
      (mockCreate.mock.calls[1][0] as { idempotencyKey: string }).idempotencyKey
    ).toBe(firstKey);
  });

  it('ignores a second submit while the first create is in flight', async () => {
    let resolveCreate: (value: unknown) => void = () => undefined;
    mockCreate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        })
    );
    renderModal();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Creating…' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Creating…' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Creating…' }).closest('form')!);
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    resolveCreate({
      ok: true,
      result: { employee: CREATED, created: true },
    });
    await waitFor(() => {
      expect(screen.getByText('TB-EMP-000010')).toBeTruthy();
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('shows a binding conflict without claiming an overwrite', async () => {
    mockCreate.mockResolvedValueOnce({
      ok: false,
      error: {
        kind: 'failed_precondition',
        message: 'This phone is already used by another TellerBud role.',
      },
    });
    renderModal();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(
        screen.getByText(/already used by another TellerBud role/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Existing employee records were not overwritten/i)
    ).toBeTruthy();
    expect(screen.queryByText('TB-EMP-000010')).toBeNull();
  });

  it('shows an unresolved ambiguous result and does not create again by itself', async () => {
    mockCreate.mockResolvedValueOnce({
      ok: false,
      needsRefresh: true,
      idempotencyKey: 'create_key_amb',
      error: {
        kind: 'ambiguous',
        message:
          'The employee change could not be confirmed. Refresh and verify the result before retrying.',
      },
    });
    renderModal();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(screen.getByText(/could not be confirmed/i)).toBeTruthy();
    });
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('TB-EMP-000010')).toBeNull();
  });

  it('shows a success receipt with the TB-EMP ID, masked phone, and detail link', async () => {
    mockCreate.mockResolvedValueOnce({
      ok: true,
      result: { employee: CREATED, created: true },
    });
    renderModal();
    fillValidForm();
    expect(screen.getByText(/Masked preview: \+260 97 ••• 6001/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(screen.getByText('TB-EMP-000010')).toBeTruthy();
    });
    expect(screen.getByText('+260 97 ••• 6001')).toBeTruthy();
    expect(screen.queryByText('+260970026001')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'View TB-EMP-000010' }).getAttribute('href')
    ).toBe('/super-admin/people/agents/TB-EMP-000010');
    expect(screen.queryByText(/authUid|claim|token|credential/i)).toBeNull();
    expect(mockCreate.mock.calls[0][0]).toMatchObject({
      name: 'Ada Executive',
      phoneE164: '+260970026001',
      jobTitle: 'Onboarding Executive',
    });
  });

  it('clears the form and receipt when the session changes', async () => {
    mockCreate.mockResolvedValueOnce({
      ok: true,
      result: { employee: CREATED, created: true },
    });
    const view = renderModal('sa-1|sa-employees');
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create Employee' }));
    await waitFor(() => {
      expect(screen.getByText('TB-EMP-000010')).toBeTruthy();
    });

    view.rerender(
      <MemoryRouter>
        <CreateTellerBudEmployeeModal
          isOpen
          sessionKey="sa-2|sa-employees"
          onClose={() => undefined}
        />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.queryByText('TB-EMP-000010')).toBeNull();
    });
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Phone (+260)') as HTMLInputElement).value).toBe(
      ''
    );
  });
});
