import { describe, expect, it } from 'vitest';
import {
  compatibleLegacyExecutionMethod,
  customerDestinationFitsIdentifierBounds,
  customerProcedureReadiness,
  deriveAgentExecutionMethod,
  deriveCustomerExecutionMethod,
  destinationRepresentationLength,
  draftFromConfiguration,
  emptyProviderDraft,
  hasUnsavedProviderConfigurationChanges,
  methodsRequireGeneratedTemplate,
  parseProviderConfigurationDetail,
  parseProviderConfigurationList,
  parseTransactionTypes,
  toSaveableProviderDraft,
  validateProviderDraftForSave,
  wholeKwachaCanRepresentNgwee,
} from './cashPickupProviderConfiguration';
import { formatTransactionTypes } from '../types/cashPickupPhase1';
import { normalizeZambiaReceivingMobile } from '../utils/zambiaReceivingMobile';
import {
  canApproveReceivingDestination,
  isHistoricalReceivingIdentifier,
  parseAdminReceivingAccountList,
  parseBusinessOwnerCashPickupProviderApprovals,
  parseReceivingAccountDetail,
} from './boothReceivingAccounts';

describe('Zambia receiving mobile numbers', () => {
  it('normalizes accepted Zambia forms to canonical E.164', () => {
    expect(normalizeZambiaReceivingMobile('0977000222')).toBe('+260977000222');
    expect(normalizeZambiaReceivingMobile('260977000222')).toBe('+260977000222');
    expect(normalizeZambiaReceivingMobile('+260977000222')).toBe('+260977000222');
    expect(normalizeZambiaReceivingMobile('977000222')).toBe('+260977000222');
  });

  it('rejects invalid numbers including a leading local zero', () => {
    expect(normalizeZambiaReceivingMobile('097700022')).toBeNull();
    expect(normalizeZambiaReceivingMobile('+260077000222')).toBeNull();
    expect(normalizeZambiaReceivingMobile('1234567890')).toBeNull();
  });
});

describe('provider configuration contract parsing', () => {
  it('lists catalog readiness without fabricating saved records', () => {
    const parsed = parseProviderConfigurationList({
      providers: [
        {
          vendorType: 'mno',
          vendorName: 'MTN',
          vendorCode: 'MTN-ZM',
          configured: false,
          approvalStatus: 'unconfigured',
          activationStatus: 'disabled',
          officiallyConfirmed: false,
          version: 0,
        },
      ],
    });
    expect(parsed?.[0].configured).toBe(false);
    expect(parsed?.[0].mobileNumberTransactionSupported).toBeNull();
  });

  it('does not default missing mobile-number support to true', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
        version: 1,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
        supportedTransactionTypes: ['deposit'],
        supportedDestinationTypes: ['msisdn'],
        beneficiaryIdentifierTypes: ['msisdn'],
        identifierMinLength: 9,
        identifierMaxLength: 16,
        executionMethod: 'none',
      },
      history: [],
    });
    expect(detail?.configuration?.mobileNumberTransactionSupported).toBe(false);
  });

  it('maps legacy executionMethod without overwriting independent methods', () => {
    expect(deriveCustomerExecutionMethod(undefined, 'customer_native_dialler')).toBe(
      'customer_native_dialler'
    );
    expect(deriveAgentExecutionMethod(undefined, 'agent_manual_in_app_ussd')).toBe(
      'agent_manual_in_app_ussd'
    );
    expect(deriveAgentExecutionMethod(undefined, 'customer_native_dialler')).toBe(
      'none'
    );
    expect(
      deriveCustomerExecutionMethod('customer_native_dialler', 'agent_manual_in_app_ussd')
    ).toBe('customer_native_dialler');
  });

  it('requires a generated template for customer or generated agent dialler methods', () => {
    expect(
      methodsRequireGeneratedTemplate({
        executionMethod: 'none',
        customerExecutionMethod: 'customer_native_dialler',
        agentExecutionMethod: 'agent_manual_in_app_ussd',
      })
    ).toBe(true);
    expect(
      methodsRequireGeneratedTemplate({
        executionMethod: 'agent_manual_in_app_ussd',
        customerExecutionMethod: 'none',
        agentExecutionMethod: 'agent_manual_in_app_ussd',
      })
    ).toBe(false);
  });

  it('validates Manual In-App USSD without requiring an Agent template', () => {
    const draft = {
      ...emptyProviderDraft(),
      agentExecutionMethod: 'agent_manual_in_app_ussd' as const,
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
    };
    expect(validateProviderDraftForSave(draft)).toBeNull();
    expect(
      validateProviderDraftForSave({
        ...draft,
        officiallyConfirmed: false,
      })
    ).toMatch(/Official confirmation/);
  });

  it('requires a generated Agent template and does not preconfirm mobile-number support', () => {
    const draft = {
      ...emptyProviderDraft(),
      agentExecutionMethod: 'agent_in_app_dialler' as const,
      officiallyConfirmed: true,
    };
    expect(draft.mobileNumberTransactionSupported).toBe(false);
    expect(draft.officiallyConfirmed).toBe(true);
    expect(validateProviderDraftForSave({
      ...emptyProviderDraft(),
      agentExecutionMethod: 'agent_in_app_dialler',
    })).toMatch(/USSD template/);
    expect(validateProviderDraftForSave(draft)).toMatch(/USSD template/);
  });

  it('keeps Customer Phone Dialler template requirements when Agent manual USSD is also selected', () => {
    const draft = {
      ...emptyProviderDraft(),
      customerExecutionMethod: 'customer_native_dialler' as const,
      agentExecutionMethod: 'agent_manual_in_app_ussd' as const,
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
    };
    expect(validateProviderDraftForSave(draft)).toMatch(/USSD template/);
    expect(compatibleLegacyExecutionMethod(draft)).toBe('customer_native_dialler');
  });

  it('retains purchase and ignores unknown transaction types', () => {
    expect(parseTransactionTypes(['deposit', 'purchase', 'settlement', 'withdrawal'])).toEqual([
      'deposit',
      'purchase',
      'withdrawal',
    ]);
    expect(parseTransactionTypes(['purchase'])).toEqual(['purchase']);
    expect(parseTransactionTypes(['cash'])).toEqual([]);
    expect(formatTransactionTypes(['deposit', 'withdrawal', 'purchase'])).toBe(
      'Deposit, Withdrawal, Purchase'
    );
    expect(emptyProviderDraft().supportedTransactionTypes).toEqual(['deposit', 'withdrawal']);
    expect(
      validateProviderDraftForSave({
        ...emptyProviderDraft(),
        supportedTransactionTypes: [],
      })
    ).toMatch(/at least one supported transaction/);
    expect(
      validateProviderDraftForSave({
        ...emptyProviderDraft(),
        supportedTransactionTypes: ['purchase'],
      })
    ).toBeNull();
  });

  it('does not drop purchase when parsing a saved configuration', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        vendorType: 'mno',
        vendorName: 'MTN',
        vendorCode: 'MTN-ZM',
        version: 2,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
        supportedTransactionTypes: ['deposit', 'withdrawal', 'purchase'],
        supportedDestinationTypes: ['msisdn'],
        beneficiaryIdentifierTypes: ['msisdn'],
        identifierMinLength: 9,
        identifierMaxLength: 16,
        executionMethod: 'none',
      },
      history: [],
    });
    expect(detail?.configuration?.supportedTransactionTypes).toEqual([
      'deposit',
      'withdrawal',
      'purchase',
    ]);
  });
});

describe('Customer procedure contract', () => {
  const stored = {
    vendorType: 'mno',
    vendorName: 'MTN',
    vendorCode: 'MTN-ZM',
    version: 2,
    approvalStatus: 'draft',
    activationStatus: 'disabled',
    supportedTransactionTypes: ['deposit', 'withdrawal'],
    supportedDestinationTypes: ['msisdn'],
    beneficiaryIdentifierTypes: ['msisdn'],
    identifierMinLength: 9,
    identifierMaxLength: 16,
    executionMethod: 'customer_native_dialler',
    customerExecutionMethod: 'customer_native_dialler',
    officiallyConfirmed: true,
    ussd: {
      officiallyConfirmed: true,
      template: '*123*{destination}*{amount}#',
      placeholders: ['destination', 'amount'],
    },
  };

  it('loads an existing Customer procedure without inventing formats', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...stored,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'e164',
        },
      },
      history: [],
    });
    expect(detail?.configuration?.customerProcedure).toEqual({
      officiallyConfirmed: true,
      amountRepresentation: 'integer_ngwee',
      destinationRepresentation: 'e164',
    });
  });

  it('keeps omitted and null Customer procedures readable', () => {
    const omitted = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: stored,
      history: [],
    });
    const explicitNull = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: { ...stored, customerProcedure: null },
      history: [],
    });
    expect(omitted?.configuration?.customerProcedure).toBeUndefined();
    expect(explicitNull?.configuration?.customerProcedure).toBeNull();
  });

  it('does not invent missing amount or destination representations', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...stored,
        customerProcedure: { officiallyConfirmed: false },
      },
      history: [],
    });
    expect(detail?.configuration?.customerProcedure).toEqual({
      officiallyConfirmed: false,
      amountRepresentation: '',
      destinationRepresentation: '',
    });
  });

  it('does not treat Agent or shared USSD confirmation as Customer confirmation', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...stored,
        officiallyConfirmed: true,
        agentExecutionMethod: 'agent_manual_in_app_ussd',
        mobileNumberTransactionSupported: true,
        customerProcedure: {
          officiallyConfirmed: false,
          amountRepresentation: 'integer_kwacha',
          destinationRepresentation: 'national',
        },
      },
      history: [],
    });
    expect(detail?.configuration?.officiallyConfirmed).toBe(true);
    expect(detail?.configuration?.ussd?.officiallyConfirmed).toBe(true);
    expect(detail?.configuration?.customerProcedure?.officiallyConfirmed).toBe(false);
  });

  it('validates Customer Native Dialler formats, confirmation, placeholders and identifier bounds', () => {
    const complete = {
      ...emptyProviderDraft(),
      customerExecutionMethod: 'customer_native_dialler' as const,
      officiallyConfirmed: true,
      ussd: {
        officiallyConfirmed: true,
        template: '*123*{destination}*{amount}#',
        placeholders: ['destination', 'amount'],
      },
      customerProcedure: {
        officiallyConfirmed: true,
        amountRepresentation: 'integer_ngwee' as const,
        destinationRepresentation: 'e164' as const,
      },
    };
    expect(validateProviderDraftForSave(complete)).toBeNull();
    expect(
      validateProviderDraftForSave({
        ...complete,
        customerProcedure: {
          officiallyConfirmed: false,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'e164',
        },
      })
    ).toMatch(/Customer procedure confirmation/);
    expect(
      validateProviderDraftForSave({
        ...complete,
        ussd: {
          officiallyConfirmed: true,
          template: '*123*{destination}#',
          placeholders: ['destination'],
        },
      })
    ).toMatch(/\{destination\} and \{amount\}/);
    expect(
      validateProviderDraftForSave({
        ...complete,
        ussd: {
          officiallyConfirmed: true,
          template: '*123*{destination}*{amount}*otp#',
          placeholders: ['destination', 'amount'],
        },
      })
    ).toMatch(/USSD template/);
    expect(
      validateProviderDraftForSave({
        ...complete,
        identifierMaxLength: 9,
      })
    ).toMatch(/identifier length/);
  });

  it('allows Decimal Kwacha to be saved as recognized but non-executable', () => {
    const draft = {
      ...emptyProviderDraft(),
      customerExecutionMethod: 'customer_native_dialler' as const,
      officiallyConfirmed: true,
      ussd: {
        officiallyConfirmed: true,
        template: '*123*{destination}*{amount}#',
        placeholders: ['destination', 'amount'],
      },
      customerProcedure: {
        officiallyConfirmed: true,
        amountRepresentation: 'decimal_kwacha' as const,
        destinationRepresentation: 'local_nine' as const,
      },
    };
    expect(validateProviderDraftForSave(draft)).toBeNull();
    expect(
      customerProcedureReadiness({
        customerExecutionMethod: 'customer_native_dialler',
        customerProcedure: draft.customerProcedure,
        approvalStatus: 'draft',
        activationStatus: 'disabled',
        identifierMinLength: 9,
        identifierMaxLength: 16,
      })
    ).toBe('Unsupported format');
  });

  it('rejects fractional Whole Kwacha amounts without rounding', () => {
    expect(wholeKwachaCanRepresentNgwee(15000)).toBe(true);
    expect(wholeKwachaCanRepresentNgwee(15025)).toBe(false);
  });

  it('maps all four destination representations to backend lengths', () => {
    expect(destinationRepresentationLength('e164')).toBe(13);
    expect(destinationRepresentationLength('international_digits')).toBe(12);
    expect(destinationRepresentationLength('national')).toBe(10);
    expect(destinationRepresentationLength('local_nine')).toBe(9);
    expect(customerDestinationFitsIdentifierBounds('e164', 9, 16)).toBe(true);
    expect(customerDestinationFitsIdentifierBounds('e164', 9, 9)).toBe(false);
  });

  it('preserves omitted versus null Customer procedure save semantics', () => {
    const omitted = toSaveableProviderDraft({
      ...emptyProviderDraft(),
      agentExecutionMethod: 'agent_manual_in_app_ussd',
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
    });
    const cleared = toSaveableProviderDraft({
      ...emptyProviderDraft(),
      customerProcedure: null,
      agentExecutionMethod: 'agent_manual_in_app_ussd',
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
    });
    const preserved = toSaveableProviderDraft({
      ...emptyProviderDraft(),
      agentExecutionMethod: 'agent_manual_in_app_ussd',
      officiallyConfirmed: true,
      mobileNumberTransactionSupported: true,
      customerProcedure: {
        officiallyConfirmed: true,
        amountRepresentation: 'integer_kwacha',
        destinationRepresentation: 'national',
      },
    });
    expect('customerProcedure' in omitted).toBe(false);
    expect(cleared.customerProcedure).toBeNull();
    expect(preserved.customerProcedure).toEqual({
      officiallyConfirmed: true,
      amountRepresentation: 'integer_kwacha',
      destinationRepresentation: 'national',
    });
  });

  it('keeps Agent-only configuration valid without Customer formats', () => {
    expect(
      validateProviderDraftForSave({
        ...emptyProviderDraft(),
        agentExecutionMethod: 'agent_manual_in_app_ussd',
        officiallyConfirmed: true,
        mobileNumberTransactionSupported: true,
      })
    ).toBeNull();
  });

  it('copies stored Customer procedure settings into the draft', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...stored,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_kwacha',
          destinationRepresentation: 'local_nine',
        },
      },
      history: [],
    });
    expect(draftFromConfiguration(detail!.configuration!).customerProcedure).toEqual({
      officiallyConfirmed: true,
      amountRepresentation: 'integer_kwacha',
      destinationRepresentation: 'local_nine',
    });
  });

  it('detects unsaved provider configuration edits against the saved record', () => {
    const detail = parseProviderConfigurationDetail({
      vendorCode: 'MTN-ZM',
      configuration: {
        ...stored,
        customerProcedure: {
          officiallyConfirmed: true,
          amountRepresentation: 'integer_ngwee',
          destinationRepresentation: 'e164',
        },
      },
      history: [],
    });
    const saved = draftFromConfiguration(detail!.configuration!);
    expect(hasUnsavedProviderConfigurationChanges(saved, detail!.configuration)).toBe(false);
    expect(
      hasUnsavedProviderConfigurationChanges(
        { ...saved, verificationNotes: 'Changed notes' },
        detail!.configuration
      )
    ).toBe(true);
  });
});

describe('receiving account contract parsing', () => {
  it('keeps list views masked and preserves historical identifier types', () => {
    const list = parseAdminReceivingAccountList({
      accounts: [
        {
          businessId: 'TB-BIZ-000001',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          vendorCode: 'ZANACO-ZM',
          vendorName: 'Zanaco',
          version: 1,
          verificationStatus: 'verified',
          submissionStatus: 'submitted',
          maskedDestination: '*******890',
        },
      ],
    });
    expect(list?.[0].maskedDestination).toBe('*******890');
    expect(isHistoricalReceivingIdentifier('bank_account')).toBe(true);
    expect(
      canApproveReceivingDestination({
        destinationType: 'bank_account',
        destinationValue: '1234567890',
      })
    ).toBe(false);
    expect(
      canApproveReceivingDestination({
        destinationType: 'msisdn',
        destinationValue: '+260977000222',
      })
    ).toBe(true);
    expect(isHistoricalReceivingIdentifier('agent_code')).toBe(false);
    expect(
      canApproveReceivingDestination({
        destinationType: 'agent_code',
        destinationValue: '001234567',
      })
    ).toBe(true);
    expect(
      canApproveReceivingDestination({
        destinationType: 'agent_code',
        destinationValue: 'TB-AGT-890001',
      })
    ).toBe(false);
  });

  it('requires the backend ownership flag on Super Admin detail', () => {
    const detail = parseReceivingAccountDetail(
      {
        businessId: 'TB-BIZ-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'MTN-ZM',
        vendorName: 'MTN',
        version: 1,
        verificationStatus: 'unverified',
        destinationType: 'msisdn',
        destinationValue: '+260977000222',
        ownershipIndependentlyVerified: false,
        history: [],
      },
      { requireAdminOwnershipFlag: true }
    );
    expect(detail?.ownershipIndependentlyVerified).toBe(false);
    expect(detail?.pendingDestinationValue).toBeNull();
    expect(
      parseReceivingAccountDetail(
        {
          businessId: 'TB-BIZ-000001',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          vendorCode: 'MTN-ZM',
          vendorName: 'MTN',
          version: 1,
          destinationType: 'msisdn',
          destinationValue: '+260977000222',
        },
        { requireAdminOwnershipFlag: true }
      )
    ).toBeNull();
  });

  it('parses verified and pending destination values independently', () => {
    const detail = parseReceivingAccountDetail({
      businessId: 'TB-BIZ-000001',
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'MTN-ZM',
      vendorName: 'MTN',
      version: 2,
      verificationStatus: 'pending_reverification',
      destinationType: 'msisdn',
      destinationValue: '+260977000333',
      verifiedDestinationValue: '+260977000222',
      pendingDestinationValue: '+260977000333',
      history: [],
    });
    expect(detail?.verifiedDestinationValue).toBe('+260977000222');
    expect(detail?.pendingDestinationValue).toBe('+260977000333');
  });

  it('parses Owner approved providers and rejects unexpected catalog entries', () => {
    const parsed = parseBusinessOwnerCashPickupProviderApprovals({
      businessId: 'TB-BIZ-000001',
      providers: [{ vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' }],
    });
    expect(parsed?.providers).toHaveLength(1);
    expect(
      parseBusinessOwnerCashPickupProviderApprovals({
        businessId: 'TB-BIZ-000001',
        providers: [],
      })?.providers
    ).toEqual([]);
    expect(
      parseBusinessOwnerCashPickupProviderApprovals({
        businessId: 'TB-BIZ-000001',
        providers: [{ vendorType: 'mno', vendorName: 'Unknown', vendorCode: 'OTHER-ZM' }],
      })
    ).toBeNull();
  });
});
