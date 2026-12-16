import { BusinessProfile } from '../types/businessProfile';

/**
 * `import.meta.env.PROD` is constant-folded by Vite, so production bundles
 * keep an empty object and drop these demo profiles. Development and Vitest
 * keep every profile. Phone and email validators stay in both builds.
 */
export const MOCK_BUSINESS_PROFILES: Record<string, BusinessProfile> = import.meta.env.PROD
  ? {}
  : {
  'BIZ-LUS-001': {
    // 1. Business Identity
    businessName: 'Lusaka Central Express Agency',
    businessId: 'BIZ-LUS-001',
    accountStatus: 'Active',
    businessType: 'Agency Banking & Financial Services',
    registrationNumber: 'PACRA-2023-884920',
    dateRegistered: '14 Jan 2023',
    logoInitials: 'LC',

    // 2. Business Contact Details
    primaryContactPerson: 'Chileshe Mwamba',
    businessPhone: '+260 97 123 4567',
    businessEmail: 'info@lusakacentralagency.co.zm',
    alternativePhone: '+260 96 789 0123',

    // 3. Business Address
    streetAddress: 'Plot 4821, Cairo Road',
    area: 'Central Business District',
    city: 'Lusaka',
    province: 'Lusaka Province',
    country: 'Zambia',

    // 4. Business Owner Information
    ownerName: 'Chileshe Mwamba',
    ownerId: 'USR-BO-001',
    ownerPhone: '+260 97 712 3456',
    ownerEmail: 'chileshe.mwamba@tellerbud.co.zm',
    accountRole: 'Business Owner',

    // 5. Operational Information
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 8,
    agentsOnline: 6,
    activeAgents: 6,
    accountCreationDate: '15 Jan 2023',
  },
  'BIZ-KAB-001': {
    businessName: 'Kabwata Market Agency',
    businessId: 'BIZ-KAB-001',
    accountStatus: 'Active',
    businessType: 'Mobile Money & Cash Distribution',
    registrationNumber: 'PACRA-2023-912401',
    dateRegistered: '02 Mar 2023',
    logoInitials: 'KM',
    primaryContactPerson: 'Taonga Banda',
    businessPhone: '+260 96 445 6677',
    businessEmail: 'info@kabwata-agency.co.zm',
    alternativePhone: '+260 97 223 4455',
    streetAddress: 'Shop 14, Kabwata Market Commercial Plaza, Burma Road',
    area: 'Kabwata',
    city: 'Lusaka',
    province: 'Lusaka Province',
    country: 'Zambia',
    ownerName: 'Taonga Banda',
    ownerId: 'USR-BO-002',
    ownerPhone: '+260 96 445 6677',
    ownerEmail: 'taonga.banda@kabwata-agency.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 5,
    agentsOnline: 4,
    activeAgents: 4,
    accountCreationDate: '02 Mar 2023',
  },
  'BIZ-COP-002': {
    businessName: 'Copperbelt Financial Services',
    businessId: 'BIZ-COP-002',
    accountStatus: 'Active',
    businessType: 'Micro-Banking & Agent Liquidity Hub',
    registrationNumber: 'PACRA-2022-773412',
    dateRegistered: '20 Nov 2022',
    logoInitials: 'CF',
    primaryContactPerson: 'Joseph Mwale',
    businessPhone: '+260 97 123 9988',
    businessEmail: 'info@copperbelt-fin.co.zm',
    alternativePhone: '+260 95 667 8899',
    streetAddress: 'Plot 102, Independence Avenue, City Square',
    area: 'City Square',
    city: 'Kitwe',
    province: 'Copperbelt Province',
    country: 'Zambia',
    ownerName: 'Joseph Mwale',
    ownerId: 'USR-BO-003',
    ownerPhone: '+260 97 123 9988',
    ownerEmail: 'joseph.mwale@copperbelt-fin.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 6,
    agentsOnline: 5,
    activeAgents: 5,
    accountCreationDate: '20 Nov 2022',
  },
  'BIZ-COP-003': {
    businessName: 'Copperbelt Liquidity Hub',
    businessId: 'BIZ-COP-003',
    accountStatus: 'Active',
    businessType: 'Wholesale Liquidity & Agency Banking',
    registrationNumber: 'PACRA-2023-948102',
    dateRegistered: '15 Jul 2023',
    logoInitials: 'CL',
    primaryContactPerson: 'Mulenga Chanda',
    businessPhone: '+260 95 332 1100',
    businessEmail: 'info@copperbeltliquidity.co.zm',
    alternativePhone: '+260 97 889 0011',
    streetAddress: 'Stand 45, President Avenue Commercial Zone',
    area: 'President Avenue',
    city: 'Ndola',
    province: 'Copperbelt Province',
    country: 'Zambia',
    ownerName: 'Mulenga Chanda',
    ownerId: 'USR-BO-004',
    ownerPhone: '+260 95 332 1100',
    ownerEmail: 'm.chanda@copperbeltliquidity.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 4,
    agentsOnline: 3,
    activeAgents: 3,
    accountCreationDate: '15 Jul 2023',
  },
  'BIZ-NDO-001': {
    businessName: 'Ndola Copperbelt Agency',
    businessId: 'BIZ-NDO-001',
    accountStatus: 'Active',
    businessType: 'Retail Cash & Utility Payment Services',
    registrationNumber: 'PACRA-2023-956201',
    dateRegistered: '10 Aug 2023',
    logoInitials: 'NC',
    primaryContactPerson: 'Kasonde Musonda',
    businessPhone: '+260 96 771 8822',
    businessEmail: 'info@ndola-agency.co.zm',
    alternativePhone: '+260 97 334 5566',
    streetAddress: 'Plot 18, Broadway Commercial Center',
    area: 'Broadway',
    city: 'Ndola',
    province: 'Copperbelt Province',
    country: 'Zambia',
    ownerName: 'Kasonde Musonda',
    ownerId: 'USR-BO-005',
    ownerPhone: '+260 96 771 8822',
    ownerEmail: 'kasonde.musonda@ndola-agency.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 3,
    agentsOnline: 0,
    activeAgents: 0,
    accountCreationDate: '10 Aug 2023',
  },
  'BIZ-LIV-001': {
    businessName: 'Livingstone Tourist Kiosk Agency',
    businessId: 'BIZ-LIV-001',
    accountStatus: 'Active',
    businessType: 'Cross-Border Exchange & Kiosk Operations',
    registrationNumber: 'PACRA-2024-102948',
    dateRegistered: '05 May 2024',
    logoInitials: 'LT',
    primaryContactPerson: 'Lubinda Mwanawasa',
    businessPhone: '+260 97 882 3344',
    businessEmail: 'info@livingstone-kiosk.co.zm',
    alternativePhone: '+260 96 445 7788',
    streetAddress: 'Mosi-oa-Tunya Road, Curio Market Front',
    area: 'Curio Market',
    city: 'Livingstone',
    province: 'Southern Province',
    country: 'Zambia',
    ownerName: 'Lubinda Mwanawasa',
    ownerId: 'USR-BO-006',
    ownerPhone: '+260 97 882 3344',
    ownerEmail: 'lubinda.m@livingstone-kiosk.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 2,
    agentsOnline: 1,
    activeAgents: 1,
    accountCreationDate: '05 May 2024',
  },
  'BIZ-CHI-001': {
    businessName: 'Chipata Eastern Financial Agency',
    businessId: 'BIZ-CHI-001',
    accountStatus: 'Pending',
    businessType: 'Agricultural Pay-Out & Agency Banking',
    registrationNumber: 'PACRA-2026-118204',
    dateRegistered: '28 Aug 2026',
    logoInitials: 'CP',
    primaryContactPerson: 'Aliness Phiri',
    businessPhone: '+260 97 445 9900',
    businessEmail: 'info@chipata-fin.co.zm',
    alternativePhone: '',
    streetAddress: 'Great East Road, Down Town Market',
    area: 'Down Town',
    city: 'Chipata',
    province: 'Eastern Province',
    country: 'Zambia',
    ownerName: 'Aliness Phiri',
    ownerId: 'USR-BO-007',
    ownerPhone: '+260 97 445 9900',
    ownerEmail: 'aliness.phiri@chipata-fin.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 0,
    agentsOnline: 0,
    activeAgents: 0,
    accountCreationDate: '28 Aug 2026',
  },
  'BIZ-KBW-001': {
    businessName: 'Kabwe Central Agency',
    businessId: 'BIZ-KBW-001',
    accountStatus: 'Suspended',
    businessType: 'Express Cash Points & Float Kiosk',
    registrationNumber: 'PACRA-2023-899432',
    dateRegistered: '18 Feb 2023',
    logoInitials: 'KC',
    primaryContactPerson: 'Given Chilufya',
    businessPhone: '+260 95 112 7788',
    businessEmail: 'info@kabwe-central.co.zm',
    alternativePhone: '+260 97 334 1122',
    streetAddress: 'Plot 55, Independence Way, Industrial Area',
    area: 'Industrial Area',
    city: 'Kabwe',
    province: 'Central Province',
    country: 'Zambia',
    ownerName: 'Given Chilufya',
    ownerId: 'USR-BO-008',
    ownerPhone: '+260 95 112 7788',
    ownerEmail: 'given.c@kabwe-central.co.zm',
    accountRole: 'Business Owner',
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    registeredAgents: 3,
    agentsOnline: 0,
    activeAgents: 0,
    accountCreationDate: '18 Feb 2023',
  },
};

if (!import.meta.env.PROD) {
  // Aliases for new standard TB-BIZ-000000 IDs. Omitted from production
  // bundles together with the demo profiles above.
  MOCK_BUSINESS_PROFILES['TB-BIZ-000001'] = { ...MOCK_BUSINESS_PROFILES['BIZ-LUS-001'], businessId: 'TB-BIZ-000001' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000002'] = { ...MOCK_BUSINESS_PROFILES['BIZ-KAB-001'], businessId: 'TB-BIZ-000002' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000003'] = { ...MOCK_BUSINESS_PROFILES['BIZ-COP-002'], businessId: 'TB-BIZ-000003' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000004'] = { ...MOCK_BUSINESS_PROFILES['BIZ-COP-003'], businessId: 'TB-BIZ-000004' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000005'] = { ...MOCK_BUSINESS_PROFILES['BIZ-NDO-001'], businessId: 'TB-BIZ-000005' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000006'] = { ...MOCK_BUSINESS_PROFILES['BIZ-LIV-001'], businessId: 'TB-BIZ-000006' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000007'] = { ...MOCK_BUSINESS_PROFILES['BIZ-CHI-001'], businessId: 'TB-BIZ-000007' };
  MOCK_BUSINESS_PROFILES['TB-BIZ-000008'] = { ...MOCK_BUSINESS_PROFILES['BIZ-KBW-001'], businessId: 'TB-BIZ-000008' };
}

/**
 * Validates a Zambian phone number string.
 * Supports standard formats:
 * - +260 97 123 4567 / +260 96 1234567 / +260 77 1234567 / +260 76 1234567 / +260 95...
 * - 0971234567 / 0961234567 / 0771234567
 * - +260971234567
 */
export function isValidZambianPhoneNumber(phone: string): boolean {
  if (!phone) return false;
  // Strip spaces, dashes, parentheses
  const cleaned = phone.replace(/[\s\-()]/g, '');
  // Matches:
  // +260 followed by (95|96|97|75|76|77|98|78) and 7 digits
  // 0 followed by (95|96|97|75|76|77|98|78) and 7 digits
  // 260 followed by (95|96|97|75|76|77|98|78) and 7 digits
  const zambiaRegex = /^(?:\+?260|0)[79][5-8]\d{7}$/;
  return zambiaRegex.test(cleaned);
}

/**
 * Validates standard email address format.
 */
export function isValidEmail(email: string): boolean {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}
