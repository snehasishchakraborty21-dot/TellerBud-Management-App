import { describe, expect, it } from 'vitest';
import {
  assertAuthEmulatorNotAgainstProductionFunctions,
  assertDevEmulatorHosts,
  assertStep24ZEmulatorHosts,
  resolveDevEmulatorProfile,
  STEP24Z_AUTH_EMULATOR_HOST,
  STEP24Z_FUNCTIONS_EMULATOR_HOST,
  STEP24Z_FUNCTIONS_EMULATOR_PORT,
  STEP26G_AUTH_EMULATOR_HOST,
  STEP26G_FUNCTIONS_EMULATOR_HOST,
  STEP26G_FUNCTIONS_EMULATOR_PORT,
} from './firebase';

describe('assertAuthEmulatorNotAgainstProductionFunctions', () => {
  it('allows production Auth with production Functions', () => {
    expect(() =>
      assertAuthEmulatorNotAgainstProductionFunctions(false, false)
    ).not.toThrow();
  });

  it('allows Auth emulator with Functions emulator', () => {
    expect(() =>
      assertAuthEmulatorNotAgainstProductionFunctions(true, true)
    ).not.toThrow();
  });

  it('blocks Auth emulator against production Functions', () => {
    expect(() =>
      assertAuthEmulatorNotAgainstProductionFunctions(true, false)
    ).toThrow(/Refusing to call production Functions/);
  });
});

describe('resolveDevEmulatorProfile', () => {
  it('defaults to step24z for empty or unknown profile strings', () => {
    expect(resolveDevEmulatorProfile('')).toBe('step24z');
    expect(resolveDevEmulatorProfile('other')).toBe('step24z');
  });

  it('reads the mocked Vite profile when the argument is omitted', () => {
    const env = import.meta.env as Record<string, string | undefined>;
    const previous = env.VITE_FIREBASE_EMULATOR_PROFILE;
    try {
      env.VITE_FIREBASE_EMULATOR_PROFILE = 'step26g';
      expect(resolveDevEmulatorProfile()).toBe('step26g');
      env.VITE_FIREBASE_EMULATOR_PROFILE = 'step24z';
      expect(resolveDevEmulatorProfile()).toBe('step24z');
    } finally {
      env.VITE_FIREBASE_EMULATOR_PROFILE = previous;
    }
  });

  it('accepts step26g aliases', () => {
    expect(resolveDevEmulatorProfile('step26g')).toBe('step26g');
    expect(resolveDevEmulatorProfile('26G')).toBe('step26g');
  });
});

describe('assertStep24ZEmulatorHosts', () => {
  it('allows the dedicated 9119/5021 loopback map', () => {
    expect(() =>
      assertStep24ZEmulatorHosts(
        STEP24Z_AUTH_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_PORT
      )
    ).not.toThrow();
  });

  it('blocks default Auth emulator port 9099 on the Step 24Z profile', () => {
    expect(() =>
      assertStep24ZEmulatorHosts('127.0.0.1:9099', '127.0.0.1', 5021)
    ).toThrow(/step24z/i);
  });

  it('blocks Functions port that is not 5021 on the Step 24Z profile', () => {
    expect(() =>
      assertStep24ZEmulatorHosts('127.0.0.1:9119', '127.0.0.1', 5001)
    ).toThrow(/step24z/i);
  });
});

describe('assertDevEmulatorHosts Step 26G profile', () => {
  it('allows the sa_reads 9099/5001 loopback map', () => {
    expect(() =>
      assertDevEmulatorHosts(
        STEP26G_AUTH_EMULATOR_HOST,
        STEP26G_FUNCTIONS_EMULATOR_HOST,
        STEP26G_FUNCTIONS_EMULATOR_PORT,
        'step26g'
      )
    ).not.toThrow();
  });

  it('rejects Step 24Z hosts under the Step 26G profile', () => {
    expect(() =>
      assertDevEmulatorHosts(
        STEP24Z_AUTH_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_PORT,
        'step26g'
      )
    ).toThrow(/step26g/i);
  });

  it('rejects mixed 26G Auth with 24Z Functions', () => {
    expect(() =>
      assertDevEmulatorHosts(
        STEP26G_AUTH_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_HOST,
        STEP24Z_FUNCTIONS_EMULATOR_PORT,
        'step26g'
      )
    ).toThrow(/step26g/i);
  });

  it('rejects non-loopback Auth hosts', () => {
    expect(() =>
      assertDevEmulatorHosts(
        'auth.example.com',
        STEP26G_FUNCTIONS_EMULATOR_HOST,
        STEP26G_FUNCTIONS_EMULATOR_PORT,
        'step26g'
      )
    ).toThrow(/loopback/i);
  });
});
