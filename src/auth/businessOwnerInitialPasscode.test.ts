import { describe, expect, it } from 'vitest';
import {
  applicationHasOwnerInitialPasscodeAudit,
  buildIssueBusinessOwnerInitialPasscodePayload,
  mapBusinessOwnerInitialPasscodeError,
  parseIssueBusinessOwnerInitialPasscodeResponse,
} from './businessOwnerInitialPasscode';
import { OWNER_INITIAL_PASSCODE_AUDIT_ACTION } from '../types/businessOwnerInitialPasscode';

describe('buildIssueBusinessOwnerInitialPasscodePayload', () => {
  it('builds allowlisted payload for matching six-digit passcodes', () => {
    expect(
      buildIssueBusinessOwnerInitialPasscodePayload({
        businessOwnerId: 'TB-BOO-000123',
        passcode: '135791',
        confirmPasscode: '135791',
      })
    ).toEqual({
      businessOwnerId: 'TB-BOO-000123',
      passcode: '135791',
      confirmPasscode: '135791',
    });
  });

  it('rejects mismatched confirm and invalid Owner IDs', () => {
    expect(() =>
      buildIssueBusinessOwnerInitialPasscodePayload({
        businessOwnerId: 'TB-BOO-000123',
        passcode: '135791',
        confirmPasscode: '111111',
      })
    ).toThrow(/matching/i);
    expect(() =>
      buildIssueBusinessOwnerInitialPasscodePayload({
        businessOwnerId: 'bad',
        passcode: '135791',
        confirmPasscode: '135791',
      })
    ).toThrow(/TB-BOO/);
  });
});

describe('parseIssueBusinessOwnerInitialPasscodeResponse', () => {
  const sample = {
    businessOwnerId: 'TB-BOO-000123',
    businessId: 'TB-BIZ-000123',
    email: 'owner@example.com',
    passcodeIssued: true,
    alreadyIssued: false,
    ownerStatus: 'active',
    authLinkOutcome: 'linked',
    adminHandoff: {
      method: 'admin_typed_out_of_band',
      instruction: 'Confirm the passcode you entered.',
    },
  };

  it('parses successful issuance without credential fields', () => {
    expect(parseIssueBusinessOwnerInitialPasscodeResponse(sample)).toMatchObject(
      {
        passcodeIssued: true,
        alreadyIssued: false,
        email: 'owner@example.com',
        authLinkOutcome: 'linked',
      }
    );
  });

  it('parses alreadyIssued without inventing a passcode', () => {
    const got = parseIssueBusinessOwnerInitialPasscodeResponse({
      ...sample,
      passcodeIssued: false,
      alreadyIssued: true,
      authLinkOutcome: 'already_linked',
    });
    expect(got.alreadyIssued).toBe(true);
    expect(got.passcodeIssued).toBe(false);
    expect(got).not.toHaveProperty('passcode');
  });

  it('rejects responses that include protected credential fields', () => {
    expect(() =>
      parseIssueBusinessOwnerInitialPasscodeResponse({
        ...sample,
        passcode: '135791',
      })
    ).toThrow(/protected credential/i);
  });
});

describe('applicationHasOwnerInitialPasscodeAudit', () => {
  it('detects the Admin initial issuance audit action', () => {
    expect(
      applicationHasOwnerInitialPasscodeAudit([
        { action: OWNER_INITIAL_PASSCODE_AUDIT_ACTION },
      ])
    ).toBe(true);
    expect(applicationHasOwnerInitialPasscodeAudit([{ action: 'Other' }])).toBe(
      false
    );
  });
});

describe('mapBusinessOwnerInitialPasscodeError', () => {
  it('maps already-exists and ambiguous network codes', () => {
    expect(
      mapBusinessOwnerInitialPasscodeError({ code: 'functions/already-exists' })
    ).toMatchObject({ kind: 'already_exists' });
    expect(
      mapBusinessOwnerInitialPasscodeError({
        code: 'functions/deadline-exceeded',
      })
    ).toMatchObject({ kind: 'ambiguous' });
  });
});
