import { describe, expect, it } from 'vitest';
import { assertAuthEmulatorNotAgainstProductionFunctions } from './firebase';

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
