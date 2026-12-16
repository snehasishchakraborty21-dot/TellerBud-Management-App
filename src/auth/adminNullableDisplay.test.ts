import { describe, expect, it } from 'vitest';
import {
  ADMIN_UNAVAILABLE_LABEL,
  formatAdminNullableText,
  formatAdminSavedMoney,
  formatAdminWalkInAgentName,
  formatAdminWalkInPlacementUnavailable,
} from './adminNullableDisplay';

describe('adminNullableDisplay', () => {
  it('keeps absent nullable names, vendor text, and saved fees visibly unavailable', () => {
    expect(formatAdminNullableText(null)).toBe(ADMIN_UNAVAILABLE_LABEL);
    expect(formatAdminNullableText('  ')).toBe(ADMIN_UNAVAILABLE_LABEL);
    expect(formatAdminNullableText('MTN')).toBe('MTN');
    expect(formatAdminSavedMoney(null)).toBe(ADMIN_UNAVAILABLE_LABEL);
    expect(formatAdminSavedMoney('50.00')).toBe('ZMW 50.00');
    expect(formatAdminWalkInAgentName({ agentDisplayName: null })).toBe(
      ADMIN_UNAVAILABLE_LABEL
    );
    expect(
      formatAdminWalkInPlacementUnavailable({
        storeName: null,
        storeId: 'TB-STR-000001',
        boothName: null,
        boothId: 'TB-BTH-000001',
        servicePointName: null,
      })
    ).toContain(ADMIN_UNAVAILABLE_LABEL);
  });
});
