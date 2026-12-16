import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  UserCog,
  Tablet,
  ArrowRight,
  ArrowLeft,
  Lock,
  Mail,
  Phone,
  Eye,
  EyeOff,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/auth';
import { resolveExecutivePostLoginPath } from '../auth/executiveLoginRedirect';
import {
  EXECUTIVE_RECAPTCHA_CONTAINER_ID,
  isValidExecutivePhoneE164,
  normalizeExecutivePhoneE164,
} from '../auth/executivePhoneAuth';
import {
  getPostAuthLandingPath,
  isBusinessOwnerPortalEnabled,
  isDemoUiEnabled,
} from '../config/productionSafety';
import { isFirebaseClientConfigured } from '../lib/firebase';
import {
  clearBusinessAdminPasscodeSignOut,
  isValidBusinessAdminLoginPasscode,
  isValidBusinessAdminLoginPhone,
  peekBusinessAdminPasscodeSignOut,
} from '../auth/businessAdminAuth';

function portalQueryForRole(role: UserRole): string {
  if (role === 'super_admin') return 'admin';
  if (role === 'business_owner') return 'business-owner';
  if (role === 'business_admin') return 'business-admin';
  if (role === 'executive') return 'executive';
  return 'admin';
}

/** Live Owner: email + 6-digit passcode. Demo Owner (no Firebase): public ID. */
function isLiveOwnerEmailPasscodePortal(role: UserRole | null): boolean {
  return role === 'business_owner' && isFirebaseClientConfigured();
}

function isBusinessIdPasscodePortal(
  role: UserRole | null
): role is 'business_owner' | 'business_admin' {
  if (role === 'business_admin') return true;
  // Demo-only Owner still uses TB-BOO public ID when Firebase is not configured.
  return role === 'business_owner' && !isFirebaseClientConfigured();
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedLoginRole,
    setSelectedLoginRole,
    login,
    sendExecutivePhoneCode,
    verifyExecutivePhoneCode,
    resetExecutivePhoneSignIn,
    resendEmailVerification,
    isLoading,
  } = useAuth();
  const businessOwnerEnabled = isBusinessOwnerPortalEnabled();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(false);
  const [forgotPasswordModal, setForgotPasswordModal] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [awaitingEmailVerification, setAwaitingEmailVerification] =
    useState<boolean>(false);
  const [inboxMessage, setInboxMessage] = useState<string | null>(null);
  const [baPasscodeNotice, setBaPasscodeNotice] = useState<string | null>(null);
  const [isResendingVerification, setIsResendingVerification] =
    useState<boolean>(false);
  const [executivePhone, setExecutivePhone] = useState<string>('+260');
  const [executiveSmsCode, setExecutiveSmsCode] = useState<string>('');
  const [executiveCodeSent, setExecutiveCodeSent] = useState<boolean>(false);
  const [executiveSentTo, setExecutiveSentTo] = useState<string | null>(null);

  const resetExecutiveFormState = () => {
    setExecutivePhone('+260');
    setExecutiveSmsCode('');
    setExecutiveCodeSent(false);
    setExecutiveSentTo(null);
    resetExecutivePhoneSignIn();
  };

  // One-time BA passcode-change notice after sign-out (never from URL query).
  // If the shared Staff Directory guard already sent the session to another
  // portal, follow the armed handoff back to Business Admin sign-in.
  useEffect(() => {
    const state = location.state as { baPasscodeNotice?: unknown } | null;
    const stateNotice =
      state && typeof state.baPasscodeNotice === 'string'
        ? state.baPasscodeNotice.trim()
        : '';
    const handoffNotice = peekBusinessAdminPasscodeSignOut()?.trim() ?? '';
    const notice = stateNotice || handoffNotice;
    if (!notice) return;
    setBaPasscodeNotice(notice);
    const portal = new URLSearchParams(location.search).get('portal');
    if (portal !== 'business-admin') {
      navigate(
        { pathname: '/login', search: '?portal=business-admin' },
        { replace: true, state: { baPasscodeNotice: notice } }
      );
      return;
    }
    clearBusinessAdminPasscodeSignOut();
    if (stateNotice) {
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: {} }
      );
    }
  }, [location.state, location.pathname, location.search, navigate]);

  // Sync URL search params with portal role
  useEffect(() => {
    const portalParam = searchParams.get('portal');
    if (portalParam === 'executive') {
      setSelectedLoginRole('executive');
    } else if (portalParam === 'admin') {
      setSelectedLoginRole('super_admin');
    } else if (portalParam === 'business-owner' && businessOwnerEnabled) {
      setSelectedLoginRole('business_owner');
    } else if (portalParam === 'business-admin' && businessOwnerEnabled) {
      setSelectedLoginRole('business_admin');
    } else if (
      (portalParam === 'business-owner' || portalParam === 'business-admin') &&
      !businessOwnerEnabled
    ) {
      // Portal flag off: do not force Owner — fall back to Admin sign-in.
      setSelectedLoginRole('super_admin');
      setSearchParams({ portal: 'admin' }, { replace: true });
      return;
    } else if (!businessOwnerEnabled) {
      // Portal flag off: Admin default (Executive via ?portal=executive).
      setSelectedLoginRole('super_admin');
      if (portalParam !== 'admin') {
        setSearchParams({ portal: 'admin' }, { replace: true });
        return;
      }
    } else {
      // Default /login: portal picker (Admin + Business Owner; BA / Executive remain).
      setSelectedLoginRole(null);
    }
    setEmail('');
    setPassword('');
    setErrorMessage(null);
    setExecutivePhone('+260');
    setExecutiveSmsCode('');
    setExecutiveCodeSent(false);
    setExecutiveSentTo(null);
    resetExecutivePhoneSignIn();
  }, [searchParams, setSelectedLoginRole, setSearchParams, businessOwnerEnabled, resetExecutivePhoneSignIn]);

  // Validation for email (Admin / live Owner) or Business Admin / demo Owner ID
  const isInputValid = (val: string): boolean => {
    if (selectedLoginRole === 'business_admin') {
      return isValidBusinessAdminLoginPhone(val);
    }
    if (isBusinessIdPasscodePortal(selectedLoginRole)) {
      return val.trim().length >= 3;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  };

  const isPasscodeValid = (val: string): boolean => {
    if (isLiveOwnerEmailPasscodePortal(selectedLoginRole)) {
      return /^\d{6}$/.test(val);
    }
    if (selectedLoginRole === 'business_admin') {
      return isValidBusinessAdminLoginPasscode(val);
    }
    return val.trim().length > 0;
  };

  const executivePhoneNormalized = normalizeExecutivePhoneE164(executivePhone);
  const executivePhoneValid = isValidExecutivePhoneE164(executivePhoneNormalized);
  const executiveCodeValid = /^\d{6}$/.test(executiveSmsCode.trim());

  const isFormValid =
    selectedLoginRole !== null &&
    selectedLoginRole !== 'executive' &&
    isInputValid(email) &&
    isPasscodeValid(password);

  const handleSelectPortal = (role: UserRole) => {
    setEmail('');
    setPassword('');
    setErrorMessage(null);
    resetExecutiveFormState();
    setSelectedLoginRole(role);
    setSearchParams({ portal: portalQueryForRole(role) });
  };

  const handleBackToPortalSelection = () => {
    setEmail('');
    setPassword('');
    setErrorMessage(null);
    setAwaitingEmailVerification(false);
    setInboxMessage(null);
    resetExecutiveFormState();
    setSelectedLoginRole(null);
    setSearchParams({});
  };

  const handleExecutiveSendCode = async () => {
    if (isLoading || !executivePhoneValid) {
      setErrorMessage(
        'Enter a valid Zambian mobile number as +260 followed by exactly nine digits.'
      );
      return;
    }
    setErrorMessage(null);
    const result = await sendExecutivePhoneCode(
      executivePhoneNormalized,
      EXECUTIVE_RECAPTCHA_CONTAINER_ID
    );
    if (result.success) {
      setExecutiveCodeSent(true);
      setExecutiveSentTo(result.phoneE164 || executivePhoneNormalized);
      setExecutiveSmsCode('');
      return;
    }
    setErrorMessage(result.error || 'Could not send the verification code.');
  };

  const handleExecutiveVerifyCode = async () => {
    if (isLoading || !executiveCodeValid) {
      setErrorMessage('Enter the 6-digit verification code from the SMS.');
      return;
    }
    setErrorMessage(null);
    const code = executiveSmsCode.trim();
    // Clear from the input immediately after read — keep code out of the DOM after submit.
    setExecutiveSmsCode('');
    const result = await verifyExecutivePhoneCode(code);
    if (result.success) {
      navigate(
        resolveExecutivePostLoginPath(
          (location.state as { from?: unknown } | null)?.from
        ),
        { replace: true }
      );
      return;
    }
    setErrorMessage(
      result.error ||
        'This account is not authorised for the Executive tablet portal.'
    );
    if (
      result.error?.includes('expired') ||
      result.error?.includes('Request a verification code')
    ) {
      setExecutiveCodeSent(false);
      setExecutiveSentTo(null);
      resetExecutivePhoneSignIn();
    }
  };

  const handleExecutiveChangeNumber = () => {
    setErrorMessage(null);
    setExecutiveSmsCode('');
    setExecutiveCodeSent(false);
    setExecutiveSentTo(null);
    resetExecutivePhoneSignIn();
  };

  const handleExecutiveResendCode = async () => {
    setExecutiveSmsCode('');
    setErrorMessage(null);
    resetExecutivePhoneSignIn();
    setExecutiveCodeSent(false);
    await handleExecutiveSendCode();
  };

  const handleRetrySignInAfterVerification = () => {
    setAwaitingEmailVerification(false);
    setInboxMessage(null);
    setErrorMessage(null);
    setPassword('');
  };

  const handleResendVerification = async () => {
    if (!password.trim() || isResendingVerification || isLoading) {
      setErrorMessage(
        'Enter your password again to resend the verification email.'
      );
      return;
    }
    setErrorMessage(null);
    setIsResendingVerification(true);
    try {
      const result = await resendEmailVerification(email, password);
      setPassword('');
      if (result.success) {
        setInboxMessage(
          result.error ||
            'Check your inbox for a verification link. After you verify, sign in again.'
        );
      } else {
        setErrorMessage(
          result.error || 'Could not resend the verification email.'
        );
      }
    } finally {
      setIsResendingVerification(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || !selectedLoginRole || isLoading) return;

    setErrorMessage(null);
    setInboxMessage(null);

    const result = await login(email, password, selectedLoginRole);

    if (isBusinessIdPasscodePortal(selectedLoginRole)) {
      // Never keep Owner / BA passcode in the form after a submit attempt.
      setPassword('');
    }

    // Email/password submit never applies to Executive (isFormValid excludes it;
    // Executive uses verifyExecutivePhoneCode). selectedLoginRole is narrowed here.
    if (result.success) {
      setAwaitingEmailVerification(false);
      navigate(getPostAuthLandingPath(selectedLoginRole), { replace: true });
      return;
    }

    if (result.needsEmailVerification) {
      // Never keep the password after triggering verification.
      setPassword('');
      setAwaitingEmailVerification(true);
      setInboxMessage(
        result.error ||
          'Check your inbox for a verification link. After you verify, sign in again.'
      );
      setErrorMessage(null);
      return;
    }

    setAwaitingEmailVerification(false);
    setErrorMessage(
      result.error ||
        (selectedLoginRole === 'super_admin'
          ? 'Invalid administrator email or password.'
          : selectedLoginRole === 'business_admin'
            ? 'Invalid Business Admin phone or passcode.'
            : isLiveOwnerEmailPasscodePortal(selectedLoginRole)
              ? 'The email or passcode is incorrect.'
              : 'Invalid Business Owner ID or passcode.')
    );
  };

  return (
    <main
      id="tellerbud-auth-main"
      className="relative w-full min-h-[100dvh] md:h-[100dvh] md:max-h-[100dvh] bg-white flex flex-col justify-between overflow-x-hidden md:overflow-hidden select-none"
      style={{
        paddingTop: 'clamp(20px, 3vh, 32px)',
      }}
    >
      {/* Subtle Oceanic-Green Radial Background Accent (Minimal & Financial Grade) */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(13,147,170,0.06)_0%,rgba(13,147,170,0.015)_45%,rgba(255,255,255,0)_75%)]"
        aria-hidden="true"
      />

      {/* Main Content Container */}
      <div className="relative z-10 w-full flex-1 flex flex-col justify-center items-center">
        
        {/* ========================================================= */}
        {/* 2 & 3. HORIZONTAL BRANDING ROW (Logo on Left, Text on Right) */}
        {/* ========================================================= */}
        <section
          id="tellerbud-branding-header"
          aria-label="TellerBud Brand Identity"
          className="w-full flex items-center justify-center px-4 shrink-0"
        >
          <div className="flex items-center justify-center gap-3.5 sm:gap-4">
            {/* Official Transparent TellerBud Logo (68–76px) */}
            <div className="w-[68px] h-[68px] sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center transition-transform duration-200 hover:scale-[1.03]">
              <img
                src="/assets/branding/tellerbud-logo-transparent.png"
                alt="TellerBud official logo"
                className="max-h-full max-w-full object-contain object-center select-none"
                loading="eager"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.endsWith('/tellerbud-logo-transparent.png')) {
                    target.src = '/tellerbud-logo-transparent.png';
                  } else if (!target.src.endsWith('/assets/branding/tellerbud-admin-logo.png')) {
                    target.src = '/assets/branding/tellerbud-admin-logo.png';
                    target.classList.add('mix-blend-multiply');
                  }
                }}
              />
            </div>

            {/* Brand Title and Management Web Application Subtitle */}
            <div className="flex flex-col justify-center text-left">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#102025] tracking-tight leading-none">
                TellerBud
              </span>
              <span className="text-[10px] sm:text-[11.5px] font-bold text-[#0D93AA] uppercase tracking-[0.2em] leading-tight mt-1 whitespace-nowrap">
                MANAGEMENT WEB APPLICATION
              </span>
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 4, 5 & 6. PORTAL-SELECTION VIEW OR DEDICATED SIGN-IN VIEW */}
        {/* ========================================================= */}
        {!selectedLoginRole ? (
          /* ------------------------------------------------------- */
          /* PORTAL-SELECTION SECTION                                */
          /* ------------------------------------------------------- */
          <section
            id="portal-selection-section"
            aria-label="Portal Selection"
            className="w-full flex-1 flex flex-col justify-center items-center px-4 sm:px-6 md:px-10 animate-in fade-in duration-200"
          >
            {/* 4. Portal Heading and Supporting Text */}
            <div
              className="text-center shrink-0"
              style={{
                marginTop: 'clamp(12px, 2.2vh, 22px)',
                marginBottom: 'clamp(14px, 2.5vh, 24px)',
              }}
            >
              <h1 className="text-xl sm:text-2xl font-bold text-[#102025] tracking-tight">
                Select Your Portal
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 font-normal mt-1 leading-normal max-w-md mx-auto">
                Choose the appropriate portal to securely access your TellerBud account.
              </p>
            </div>

            {/* 5 & 6. Full-Width Portal Cards Container */}
            {/* container: width: calc(100% - 80px), max-width: 1180px */}
            <div className="w-[calc(100%-32px)] sm:w-[calc(100%-48px)] md:w-[calc(100%-80px)] max-w-[1180px] mx-auto">
              <div
                className={`grid grid-cols-1 gap-5 md:gap-6 w-full items-stretch ${
                  businessOwnerEnabled
                    ? 'md:grid-cols-2 xl:grid-cols-4'
                    : 'md:grid-cols-2 max-w-3xl mx-auto'
                }`}
              >
                
                {/* Card 1: TellerBud Admin */}
                <div
                  id="portal-card-admin"
                  role="button"
                  tabIndex={0}
                  aria-label="TellerBud Admin: Platform administration and operational management. Click to open Admin Sign-In."
                  onClick={() => handleSelectPortal('super_admin')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPortal('super_admin');
                    }
                  }}
                  className="group relative w-full h-full min-h-[180px] sm:min-h-[195px] md:min-h-[205px] bg-white border border-gray-200/90 hover:border-[#0D93AA] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] focus-visible:ring-offset-2"
                >
                  {/* Top: Icon, Title & Supporting Text */}
                  <div>
                    {/* Oceanic-Green Shield Icon Container */}
                    <div className="w-11 h-11 rounded-xl bg-cyan-50/90 border border-cyan-100 text-[#0D93AA] flex items-center justify-center mb-3.5 transition-colors group-hover:bg-[#0D93AA] group-hover:text-white group-hover:border-[#0D93AA]">
                      <ShieldCheck className="w-5.5 h-5.5 transition-colors" />
                    </div>

                    {/* Portal Title */}
                    <h2 className="text-base sm:text-lg font-bold text-[#102025] tracking-tight group-hover:text-[#0D93AA] transition-colors">
                      TellerBud Admin
                    </h2>

                    {/* Supporting Text */}
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Platform administration and operational management
                    </p>
                  </div>

                  {/* Bottom: Continue Label & Arrow Icon */}
                  <div className="pt-3.5 mt-4 flex items-center justify-between border-t border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 group-hover:text-[#0D93AA] transition-colors">
                      Continue to Admin
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-gray-50 group-hover:bg-cyan-50 text-gray-400 group-hover:text-[#0D93AA] flex items-center justify-center transition-all group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Card 2: Executive */}
                <div
                  id="portal-card-executive"
                  role="button"
                  tabIndex={0}
                  aria-label="TellerBud Executive: Field tablet onboarding assignments. Click to open Executive Sign-In."
                  onClick={() => handleSelectPortal('executive')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPortal('executive');
                    }
                  }}
                  className="group relative w-full h-full min-h-[180px] sm:min-h-[195px] md:min-h-[205px] bg-white border border-gray-200/90 hover:border-[#0D93AA] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-cyan-50/90 border border-cyan-100 text-[#0D93AA] flex items-center justify-center mb-3.5 transition-colors group-hover:bg-[#0D93AA] group-hover:text-white group-hover:border-[#0D93AA]">
                      <Tablet className="w-5.5 h-5.5 transition-colors" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#102025] tracking-tight group-hover:text-[#0D93AA] transition-colors">
                      TellerBud Executive
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Field tablet onboarding and assignment management
                    </p>
                  </div>
                  <div className="pt-3.5 mt-4 flex items-center justify-between border-t border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 group-hover:text-[#0D93AA] transition-colors">
                      Continue to Executive
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-gray-50 group-hover:bg-cyan-50 text-gray-400 group-hover:text-[#0D93AA] flex items-center justify-center transition-all group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Card 3: Business Owner */}
                {businessOwnerEnabled && (
                <div
                  id="portal-card-business-owner"
                  role="button"
                  tabIndex={0}
                  aria-label="Business Owner: Business, Agent and transaction management. Click to open Business Owner Sign-In."
                  onClick={() => handleSelectPortal('business_owner')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPortal('business_owner');
                    }
                  }}
                  className="group relative w-full h-full min-h-[180px] sm:min-h-[195px] md:min-h-[205px] bg-white border border-gray-200/90 hover:border-[#0D93AA] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] focus-visible:ring-offset-2"
                >
                  {/* Top: Icon, Title & Supporting Text */}
                  <div>
                    {/* Oceanic-Green Building Icon Container */}
                    <div className="w-11 h-11 rounded-xl bg-cyan-50/90 border border-cyan-100 text-[#0D93AA] flex items-center justify-center mb-3.5 transition-colors group-hover:bg-[#0D93AA] group-hover:text-white group-hover:border-[#0D93AA]">
                      <Building2 className="w-5.5 h-5.5 transition-colors" />
                    </div>

                    {/* Portal Title */}
                    <h2 className="text-base sm:text-lg font-bold text-[#102025] tracking-tight group-hover:text-[#0D93AA] transition-colors">
                      Business Owner
                    </h2>

                    {/* Supporting Text */}
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Business, Agent and transaction management
                    </p>
                  </div>

                  {/* Bottom: Continue Label & Arrow Icon */}
                  <div className="pt-3.5 mt-4 flex items-center justify-between border-t border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 group-hover:text-[#0D93AA] transition-colors">
                      Continue to Business
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-gray-50 group-hover:bg-cyan-50 text-gray-400 group-hover:text-[#0D93AA] flex items-center justify-center transition-all group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
                )}

                {/* Card 4: Business Admin */}
                {businessOwnerEnabled && (
                <div
                  id="portal-card-business-admin"
                  role="button"
                  tabIndex={0}
                  aria-label="Business Admin: Day-to-day business operations. Click to open Business Admin Sign-In."
                  onClick={() => handleSelectPortal('business_admin')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPortal('business_admin');
                    }
                  }}
                  className="group relative w-full h-full min-h-[180px] sm:min-h-[195px] md:min-h-[205px] bg-white border border-gray-200/90 hover:border-[#0D93AA] rounded-2xl p-6 sm:p-7 flex flex-col justify-between shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] focus-visible:ring-offset-2"
                >
                  <div>
                    <div className="w-11 h-11 rounded-xl bg-cyan-50/90 border border-cyan-100 text-[#0D93AA] flex items-center justify-center mb-3.5 transition-colors group-hover:bg-[#0D93AA] group-hover:text-white group-hover:border-[#0D93AA]">
                      <UserCog className="w-5.5 h-5.5 transition-colors" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#102025] tracking-tight group-hover:text-[#0D93AA] transition-colors">
                      Business Admin
                    </h2>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Day-to-day business operations for provisioned Admins
                    </p>
                  </div>
                  <div className="pt-3.5 mt-4 flex items-center justify-between border-t border-gray-100">
                    <span className="text-xs font-semibold text-gray-500 group-hover:text-[#0D93AA] transition-colors">
                      Continue to Admin Portal
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-gray-50 group-hover:bg-cyan-50 text-gray-400 group-hover:text-[#0D93AA] flex items-center justify-center transition-all group-hover:translate-x-0.5">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
                )}

              </div>

              {/* Website registration entry — demo / local only (blocked in production hosting). */}
              {isDemoUiEnabled() && (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => navigate('/business-signup')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#0D93AA] hover:bg-teal-50/50 text-xs font-semibold text-slate-700 hover:text-[#0D93AA] transition-all cursor-pointer shadow-2xs"
                >
                  <span>New Business? Submit Registration Request on TellerBud Website</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              )}
            </div>
          </section>
        ) : (
          /* ------------------------------------------------------- */
          /* DEDICATED PORTAL SIGN-IN VIEW                           */
          /* ------------------------------------------------------- */
          <section
            id="portal-signin-section"
            aria-label={
              selectedLoginRole === 'super_admin'
                ? 'TellerBud Admin Sign-In'
                : selectedLoginRole === 'executive'
                  ? 'TellerBud Executive Sign-In'
                  : selectedLoginRole === 'business_admin'
                    ? 'Business Admin Sign-In'
                    : 'Business Owner Sign-In'
            }
            className="w-full max-w-md mx-auto px-4 py-4 sm:py-6 animate-in fade-in duration-200 shrink-0"
          >
            <div className="bg-white border border-gray-200/90 rounded-2xl shadow-sm p-6 sm:p-7">
              
              {/* Back to Portal Selection Bar */}
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-gray-100">
                {businessOwnerEnabled || selectedLoginRole === 'executive' ? (
                  <button
                    type="button"
                    id="btn-back-to-portals"
                    onClick={
                      businessOwnerEnabled
                        ? handleBackToPortalSelection
                        : () => {
                            setEmail('');
                            setPassword('');
                            setErrorMessage(null);
                            resetExecutiveFormState();
                            setSelectedLoginRole('super_admin');
                            setSearchParams({ portal: 'admin' }, { replace: true });
                          }
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#0D93AA] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D93AA] rounded px-1 py-0.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>
                      {businessOwnerEnabled ? 'Select Portal' : 'Admin Sign-In'}
                    </span>
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-gray-500">
                    Secure Admin access
                  </span>
                )}

                {/* Portal Badge */}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-[#0D93AA] border border-cyan-100">
                  {selectedLoginRole === 'super_admin' ? (
                    <>
                      <ShieldCheck className="w-3 h-3 text-[#0D93AA]" />
                      <span>Admin Portal</span>
                    </>
                  ) : selectedLoginRole === 'executive' ? (
                    <>
                      <Tablet className="w-3 h-3 text-[#0D93AA]" />
                      <span>Executive Portal</span>
                    </>
                  ) : selectedLoginRole === 'business_admin' ? (
                    <>
                      <UserCog className="w-3 h-3 text-[#0D93AA]" />
                      <span>Business Admin Portal</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="w-3 h-3 text-[#0D93AA]" />
                      <span>Business Portal</span>
                    </>
                  )}
                </span>
              </div>

              {/* Title & Subtitle */}
              <div className="mb-5">
                <h2 className="text-lg sm:text-xl font-bold text-[#102025] tracking-tight">
                  {selectedLoginRole === 'super_admin'
                    ? 'TellerBud Admin Sign-In'
                    : selectedLoginRole === 'executive'
                      ? 'TellerBud Executive Sign-In'
                      : selectedLoginRole === 'business_admin'
                        ? 'Business Admin Sign-In'
                        : 'Business Owner Sign-In'}
                </h2>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  {selectedLoginRole === 'super_admin'
                    ? 'Enter administrator credentials to access platform operations.'
                    : selectedLoginRole === 'executive'
                      ? 'Sign in with your provisioned Executive Firebase phone identity. Access requires tellerbudRole executive.'
                      : selectedLoginRole === 'business_admin'
                        ? 'Enter your Zambia phone number and the passcode created by your Business Owner. Access requires a confirmed Business Admin session.'
                        : isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                          ? 'Enter your application email and six-digit passcode to manage business, agents and transactions.'
                          : 'Enter your Business Owner ID and passcode to manage business, agents and transactions.'}
                </p>
              </div>

              {/* One-time BA passcode notice after self-service change */}
              {baPasscodeNotice && selectedLoginRole === 'business_admin' && (
                <div
                  role="status"
                  className="mb-4 p-3 bg-cyan-50 border border-cyan-100 rounded-xl flex items-start gap-2.5 text-xs font-medium text-[#0B7F93]"
                >
                  <Lock className="w-4 h-4 text-[#0D93AA] shrink-0 mt-0.5" />
                  <span>{baPasscodeNotice}</span>
                </div>
              )}

              {/* Error Alert */}
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-red-700"
                >
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Email verification required — portal remains locked */}
              {awaitingEmailVerification && selectedLoginRole === 'super_admin' && (
                <div
                  role="status"
                  className="mb-4 p-4 bg-cyan-50 border border-cyan-100 rounded-xl space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Mail className="w-4 h-4 text-[#0D93AA] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[#102025]">
                        Check your inbox
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {inboxMessage ||
                          'A verification email was sent. Verify your address, then sign in again. The Admin portal stays locked until verification and role checks succeed.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={handleRetrySignInAfterVerification}
                      className="flex-1 py-2 px-4 bg-[#0D93AA] hover:bg-[#0b8296] text-white font-bold rounded-xl text-sm transition-colors"
                    >
                      I&apos;ve verified — sign in again
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResendVerification()}
                      disabled={isResendingVerification}
                      className="flex-1 py-2 px-4 bg-white border border-[#0D93AA]/40 text-[#0D93AA] hover:bg-cyan-50 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-xl text-xs transition-colors"
                    >
                      {isResendingVerification
                        ? 'Sending…'
                        : 'Resend verification email'}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Re-enter your password below to resend or to sign in after
                    verifying. The password is not stored.
                  </p>
                </div>
              )}

              {selectedLoginRole === 'executive' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (executiveCodeSent) {
                      void handleExecutiveVerifyCode();
                    } else {
                      void handleExecutiveSendCode();
                    }
                  }}
                  className="space-y-3.5"
                >
                  {/* Invisible reCAPTCHA host — must remain mounted for Send code. */}
                  <div id={EXECUTIVE_RECAPTCHA_CONTAINER_ID} />

                  {!executiveCodeSent ? (
                    <>
                      <div>
                        <label
                          htmlFor="executive-phone"
                          className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                        >
                          Mobile Number
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                          <input
                            id="executive-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            value={executivePhone}
                            onChange={(e) =>
                              setExecutivePhone(
                                normalizeExecutivePhoneE164(e.target.value)
                              )
                            }
                            placeholder="+260971234567"
                            required
                            disabled={isLoading}
                            className="w-full pl-10 pr-3.5 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400 disabled:opacity-60"
                          />
                        </div>
                        <p className="mt-1.5 text-[10px] text-gray-500 leading-relaxed">
                          Exact format:{' '}
                          <span className="font-mono">+260XXXXXXXXX</span> (nine
                          digits after +260).
                        </p>
                      </div>
                      <button
                        type="submit"
                        id="btn-executive-send-code"
                        disabled={!executivePhoneValid || isLoading}
                        className="w-full py-2.5 px-4 bg-[#0D93AA] hover:bg-[#0b8296] active:bg-[#096e80] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm transition-all shadow-xs hover:shadow-md flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40"
                      >
                        {isLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Sending code…</span>
                          </>
                        ) : (
                          <span>Send code</span>
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <div
                        role="status"
                        className="p-3 bg-cyan-50 border border-cyan-100 rounded-xl text-xs text-slate-600 leading-relaxed"
                      >
                        Enter the 6-digit code sent to{' '}
                        <span className="font-mono font-semibold text-[#102025]">
                          {executiveSentTo || executivePhoneNormalized}
                        </span>
                        . Access requires{' '}
                        <span className="font-mono">
                          tellerbudRole === &quot;executive&quot;
                        </span>
                        .
                      </div>
                      <div>
                        <label
                          htmlFor="executive-sms-code"
                          className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                        >
                          Verification Code
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                          <input
                            id="executive-sms-code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            value={executiveSmsCode}
                            onChange={(e) =>
                              setExecutiveSmsCode(
                                e.target.value.replace(/\D/g, '').slice(0, 6)
                              )
                            }
                            placeholder="••••••"
                            required
                            disabled={isLoading}
                            className="w-full pl-10 pr-3.5 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] tracking-widest focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400 disabled:opacity-60"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        id="btn-executive-verify-code"
                        disabled={!executiveCodeValid || isLoading}
                        className="w-full py-2.5 px-4 bg-[#0D93AA] hover:bg-[#0b8296] active:bg-[#096e80] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm transition-all shadow-xs hover:shadow-md flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40"
                      >
                        {isLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Verifying…</span>
                          </>
                        ) : (
                          <span>Verify code</span>
                        )}
                      </button>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button
                          type="button"
                          onClick={() => void handleExecutiveResendCode()}
                          disabled={isLoading}
                          className="flex-1 py-2 px-3 bg-white border border-[#0D93AA]/40 text-[#0D93AA] hover:bg-cyan-50 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-xl text-xs transition-colors"
                        >
                          Resend code
                        </button>
                        <button
                          type="button"
                          onClick={handleExecutiveChangeNumber}
                          disabled={isLoading}
                          className="flex-1 py-2 px-3 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-xl text-xs transition-colors"
                        >
                          Change number
                        </button>
                      </div>
                    </>
                  )}

                  {businessOwnerEnabled && (
                    <button
                      type="button"
                      onClick={handleBackToPortalSelection}
                      className="w-full py-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Change Portal</span>
                    </button>
                  )}
                </form>
              ) : (
              /* Sign-In Form */
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Username or Email Address Field */}
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                  >
                    {isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                      ? 'Email Address'
                      : selectedLoginRole === 'business_owner'
                        ? 'Business Owner ID'
                        : selectedLoginRole === 'business_admin'
                          ? 'Phone Number'
                          : 'Email Address'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      id="login-email"
                      type={
                        selectedLoginRole === 'business_admin'
                          ? 'tel'
                          : isBusinessIdPasscodePortal(selectedLoginRole)
                            ? 'text'
                            : 'email'
                      }
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                          ? 'owner@business.com'
                          : selectedLoginRole === 'business_owner'
                            ? 'TB-BOO-000001'
                            : selectedLoginRole === 'business_admin'
                              ? '+260XXXXXXXXX'
                              : 'name@domain.com'
                      }
                      required
                      autoComplete={
                        selectedLoginRole === 'business_admin'
                          ? 'tel'
                          : isBusinessIdPasscodePortal(selectedLoginRole)
                            ? 'username'
                            : 'email'
                      }
                      className="w-full pl-10 pr-3.5 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400"
                    />
                  </div>
                </div>

                {/* Password / Passcode Field with Show/Hide Toggle */}
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                  >
                    {isBusinessIdPasscodePortal(selectedLoginRole) ||
                    isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                      ? 'Passcode'
                      : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) =>
                        setPassword(
                          isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                            ? e.target.value.replace(/\D/g, '').slice(0, 6)
                            : e.target.value
                        )
                      }
                      placeholder={
                        isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                          ? '••••••'
                          : '••••••••'
                      }
                      inputMode={
                        isLiveOwnerEmailPasscodePortal(selectedLoginRole) ||
                        selectedLoginRole === 'business_admin'
                          ? 'numeric'
                          : undefined
                      }
                      maxLength={
                        isLiveOwnerEmailPasscodePortal(selectedLoginRole)
                          ? 6
                          : selectedLoginRole === 'business_admin'
                            ? 12
                            : undefined
                      }
                      required
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2 p-1 text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Remember Me & Forgot Password */}
                <div className="flex items-center justify-between pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-600 font-medium select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded text-[#0D93AA] focus:ring-[#0D93AA]/30 border-gray-300 cursor-pointer"
                    />
                    <span>Remember Me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => setForgotPasswordModal(true)}
                    className="text-xs font-semibold text-[#0D93AA] hover:text-[#0b8296] transition-colors cursor-pointer focus:outline-none focus:underline"
                  >
                    Forgot Password?
                  </button>
                </div>

                {/* Sign In & Secondary Action */}
                <div className="pt-1.5 space-y-2">
                  <button
                    type="submit"
                    id="btn-submit-signin"
                    disabled={!isFormValid || isLoading}
                    className="w-full py-2.5 px-4 bg-[#0D93AA] hover:bg-[#0b8296] active:bg-[#096e80] disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm transition-all shadow-xs hover:shadow-md flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <span>
                        Sign In as{' '}
                        {selectedLoginRole === 'super_admin'
                          ? 'TellerBud Admin'
                          : selectedLoginRole === 'business_admin'
                            ? 'Business Admin'
                            : 'Business Owner'}
                      </span>
                    )}
                  </button>

                  {businessOwnerEnabled && (
                    <button
                      type="button"
                      onClick={handleBackToPortalSelection}
                      className="w-full py-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus:underline"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Change Portal</span>
                    </button>
                  )}
                </div>
              </form>
              )}
            </div>
          </section>
        )}

      </div>

      {/* ========================================================= */}
      {/* 7. FOOTER (Pushed to bottom, always visible without scroll) */}
      {/* ========================================================= */}
      <footer
        id="tellerbud-auth-footer"
        className="relative z-10 w-full text-center text-xs text-gray-500 space-y-0.5 select-none shrink-0"
        style={{
          paddingTop: 'clamp(10px, 1.8vh, 18px)',
          paddingBottom: 'clamp(12px, 2vh, 20px)',
        }}
      >
        <p className="font-medium tracking-wide leading-tight text-gray-500">
          Secure access for authorised users only
        </p>
        <p className="text-gray-400 text-[11px] leading-tight">
          © 2026 TellerBud. All rights reserved.
        </p>
      </footer>

      {/* Forgot Password Modal */}
      {forgotPasswordModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-gray-100 text-center">
            <div className="w-12 h-12 rounded-xl bg-cyan-50 text-[#0D93AA] flex items-center justify-center mx-auto mb-3">
              <Mail className="w-6 h-6" />
            </div>
            <h3
              id="reset-password-heading"
              className="text-base font-bold text-[#102025] mb-1"
            >
              Reset Password
            </h3>
            <p className="text-xs text-gray-600 mb-5 leading-relaxed">
              Password reset links are managed via TellerBud Identity Security.
              Contact the system administrator or your registered security channel.
            </p>
            <button
              type="button"
              onClick={() => setForgotPasswordModal(false)}
              className="w-full py-2.5 bg-[#0D93AA] text-white text-xs font-semibold rounded-xl hover:bg-[#0b8296] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/40"
            >
              Back to Login
            </button>
          </div>
        </div>
      )}
    </main>
  );
};
