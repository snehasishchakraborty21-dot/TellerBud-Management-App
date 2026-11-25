import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  AUTH_LINKING_PENDING_MESSAGE,
  SETUP_LINK_INVALID_MESSAGE,
  isAuthLinkingComplete,
  isAuthLinkingPending,
  isExactSixDigitPasscode,
  mapBusinessOwnerPasscodeSetupError,
  validatePasscodeSetupForm,
} from '../auth/businessOwnerPasscodeSetup';
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import { completeBusinessOwnerPasscodeSetup } from '../services/businessOwnerPasscodeSetupService';

type SetupPhase =
  | 'ready'
  | 'invalid_link'
  | 'linking_pending'
  | 'submitting';

/**
 * Owner Portal Set Passcode screen.
 * Redeems `?token=` via `completeBusinessOwnerPasscodeSetup`.
 */
export const SetupPasscodePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Hold token only in memory — stripped from the URL after successful redemption.
  const [setupToken, setSetupToken] = useState<string>(() =>
    (searchParams.get('token') || '').trim()
  );
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [phase, setPhase] = useState<SetupPhase>(() =>
    (searchParams.get('token') || '').trim() ? 'ready' : 'invalid_link'
  );

  useEffect(() => {
    if (phase === 'invalid_link' && !setupToken) {
      setErrorMessage(SETUP_LINK_INVALID_MESSAGE);
    }
  }, [phase, setupToken]);

  const formLocked =
    phase === 'invalid_link' ||
    phase === 'linking_pending' ||
    phase === 'submitting';

  const isFormValid = useMemo(() => {
    return (
      setupToken.length > 0 &&
      isExactSixDigitPasscode(passcode) &&
      isExactSixDigitPasscode(confirmPasscode) &&
      passcode === confirmPasscode
    );
  }, [setupToken, passcode, confirmPasscode]);

  const clearSecretsFromForm = () => {
    setPasscode('');
    setConfirmPasscode('');
  };

  const stripTokenFromUrl = () => {
    setSearchParams({}, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formLocked || phase !== 'ready') return;

    setErrorMessage(null);
    setStatusMessage(null);

    const validation = validatePasscodeSetupForm({
      token: setupToken,
      passcode,
      confirmPasscode,
    });
    if (validation.ok === false) {
      setErrorMessage(validation.message);
      clearSecretsFromForm();
      return;
    }

    setPhase('submitting');
    try {
      const result = await completeBusinessOwnerPasscodeSetup({
        token: setupToken,
        passcode,
        confirmPasscode,
      });

      // Token is consumed — remove from URL and memory; never store passcodes.
      clearSecretsFromForm();
      setSetupToken('');
      stripTokenFromUrl();

      if (isAuthLinkingComplete(result)) {
        // Drop any prior Admin/Executive Firebase session so PublicLoginRoute
        // does not bounce away from the Business Owner sign-in portal.
        if (isFirebaseClientConfigured()) {
          try {
            await signOut(getFirebaseAuth());
          } catch {
            /* continue to Owner login even if sign-out fails */
          }
        }
        navigate('/login?portal=business-owner', { replace: true });
        return;
      }

      if (isAuthLinkingPending(result)) {
        setPhase('linking_pending');
        setStatusMessage(AUTH_LINKING_PENDING_MESSAGE);
        return;
      }

      setPhase('invalid_link');
      setErrorMessage(SETUP_LINK_INVALID_MESSAGE);
    } catch (err) {
      clearSecretsFromForm();
      const mapped = mapBusinessOwnerPasscodeSetupError(err);
      if (mapped.kind === 'invalid_link') {
        setSetupToken('');
        stripTokenFromUrl();
        setPhase('invalid_link');
        setErrorMessage(mapped.message);
        return;
      }
      setPhase('ready');
      setErrorMessage(mapped.message);
    }
  };

  return (
    <main
      id="tellerbud-passcode-setup-main"
      className="relative w-full min-h-[100dvh] md:h-[100dvh] md:max-h-[100dvh] bg-white flex flex-col justify-between overflow-x-hidden md:overflow-hidden select-none"
      style={{
        paddingTop: 'clamp(20px, 3vh, 32px)',
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,rgba(13,147,170,0.06)_0%,rgba(13,147,170,0.015)_45%,rgba(255,255,255,0)_75%)]"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full flex-1 flex flex-col justify-center items-center">
        <section
          id="tellerbud-branding-header"
          aria-label="TellerBud Brand Identity"
          className="w-full flex items-center justify-center px-4 shrink-0"
        >
          <div className="flex items-center justify-center gap-3.5 sm:gap-4">
            <div className="w-[68px] h-[68px] sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center">
              <img
                src="/assets/branding/tellerbud-logo-transparent.png"
                alt="TellerBud official logo"
                className="max-h-full max-w-full object-contain object-center select-none"
                loading="eager"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.endsWith('/tellerbud-logo-transparent.png')) {
                    target.src = '/tellerbud-logo-transparent.png';
                  } else if (
                    !target.src.endsWith('/assets/branding/tellerbud-admin-logo.png')
                  ) {
                    target.src = '/assets/branding/tellerbud-admin-logo.png';
                    target.classList.add('mix-blend-multiply');
                  }
                }}
              />
            </div>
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

        <section
          id="portal-passcode-setup-section"
          aria-label="Set Business Owner Passcode"
          className="w-full max-w-md mx-auto px-4 py-4 sm:py-6 animate-in fade-in duration-200 shrink-0"
        >
          <div className="bg-white border border-gray-200/90 rounded-2xl shadow-sm p-6 sm:p-7">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-gray-100">
              <span className="text-xs font-semibold text-gray-500">
                Secure Owner setup
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-[#0D93AA] border border-cyan-100">
                <Building2 className="w-3 h-3 text-[#0D93AA]" />
                <span>Business Portal</span>
              </span>
            </div>

            <div className="mb-5">
              <h2 className="text-lg sm:text-xl font-bold text-[#102025] tracking-tight">
                Set Your Portal Passcode
              </h2>
              <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                Choose a personal 6-digit passcode for Business Owner sign-in.
                This link can be used only once.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs font-medium text-red-700"
              >
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {phase === 'linking_pending' && statusMessage && (
              <div
                role="status"
                className="mb-4 p-4 bg-cyan-50 border border-cyan-100 rounded-xl flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#0D93AA] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#102025]">
                    Setup is still being completed
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {statusMessage}
                  </p>
                </div>
              </div>
            )}

            {phase !== 'linking_pending' && phase !== 'invalid_link' && (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="setup-passcode"
                    className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                  >
                    6-Digit Passcode
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      id="setup-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={6}
                      value={passcode}
                      onChange={(e) =>
                        setPasscode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      disabled={formLocked}
                      required
                      className="w-full pl-10 pr-10 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400 disabled:opacity-60"
                      placeholder="••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((prev) => !prev)}
                      disabled={formLocked}
                      className="absolute right-3 top-2 p-1 text-gray-400 hover:text-gray-600 focus:outline-none cursor-pointer disabled:opacity-50"
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                    >
                      {showPasscode ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-confirm-passcode"
                    className="block text-[10.5px] font-bold text-gray-700 uppercase tracking-wider mb-1"
                  >
                    Confirm Passcode
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                    <input
                      id="setup-confirm-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="new-password"
                      maxLength={6}
                      value={confirmPasscode}
                      onChange={(e) =>
                        setConfirmPasscode(
                          e.target.value.replace(/\D/g, '').slice(0, 6)
                        )
                      }
                      disabled={formLocked}
                      required
                      className="w-full pl-10 pr-3.5 py-2 bg-gray-50/70 border border-gray-200 rounded-xl text-sm text-[#102025] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0D93AA]/30 focus:border-[#0D93AA] transition-all font-medium placeholder:text-gray-400 disabled:opacity-60"
                      placeholder="••••••"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!isFormValid || formLocked}
                  className="w-full py-2.5 px-4 bg-[#0D93AA] hover:bg-[#0b8296] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-sm transition-colors"
                >
                  {phase === 'submitting' ? 'Saving…' : 'Save Passcode'}
                </button>
              </form>
            )}

            {(phase === 'invalid_link' || phase === 'linking_pending') && (
              <button
                type="button"
                onClick={() =>
                  navigate('/login?portal=business-owner', { replace: true })
                }
                className="w-full mt-2 py-2.5 px-4 bg-white border border-gray-200 hover:border-[#0D93AA] text-[#102025] hover:text-[#0D93AA] font-semibold rounded-xl text-sm transition-colors"
              >
                Go to Business Owner Sign-In
              </button>
            )}
          </div>
        </section>
      </div>

      <footer className="relative z-10 w-full py-4 text-center text-[10px] text-gray-400">
        © {new Date().getFullYear()} TellerBud. All rights reserved.
      </footer>
    </main>
  );
};
