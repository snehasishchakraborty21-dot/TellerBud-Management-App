import { describe, expect, it } from 'vitest';
import { attemptDemoBusinessLogin } from './demoBusinessAuth';

describe('demo Business Admin credentials', () => {
  it('keeps demo BA distinct from Owner credentials', () => {
    const ba = attemptDemoBusinessLogin('test2@gmail.com', '12345', {
      allowDemo: true,
    });
    expect(ba?.role).toBe('business_admin');
    expect(ba?.authSource).toBe('local');

    const owner = attemptDemoBusinessLogin('test1@gmail.com', '12345', {
      allowDemo: true,
    });
    expect(owner?.role).toBe('business_owner');
    expect(owner?.role).not.toBe('business_admin');
  });

  it('does not invent a Super Admin role from demo BA login', () => {
    const ba = attemptDemoBusinessLogin(
      'mwape.banda@lusakaagency.zm',
      'password123',
      { allowDemo: true }
    );
    expect(ba?.role).toBe('business_admin');
    expect(ba?.role).not.toBe('super_admin');
    expect(ba?.role).not.toBe('business_owner');
  });
});
