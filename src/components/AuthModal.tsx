import React, { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw, X } from 'lucide-react';
import { useClerkBridge, type OAuthStrategy } from '../context/ClerkBridge';
import { useWatch24 } from '../context/Watch24Context';

type AuthMode = 'sign_in' | 'sign_up' | 'forgot_password';
type ModalStep = 'form' | 'otp' | 'new_password';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, pushToast } = useWatch24();
  const {
    isClerkConfigured,
    signInWithOAuth,
    signInWithPassword,
    verifyMfaEmailOtp,
    resendMfaEmailOtp,
    startEmailSignUp,
    verifySignUpEmailOtp,
    resendSignUpEmailOtp,
    sendPasswordResetOtp,
    verifyPasswordResetOtp,
    submitPasswordResetNewPassword,
    resendPasswordResetOtp,
    resetAuthFlowState,
  } = useClerkBridge();

  const [mode, setMode] = useState<AuthMode>('sign_in');
  const [step, setStep] = useState<ModalStep>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isMfaStep, setIsMfaStep] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<OAuthStrategy | null>(null);
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  useEffect(() => {
    if (!authModalOpen) {
      setMode('sign_in');
      setStep('form');
      setPassword('');
      setNewPassword('');
      setShowPassword(false);
      setOtpCode('');
      setIsMfaStep(false);
      setError(null);
      setOauthLoading(null);
      setLoading(false);
      setResendCooldown(0);
    }
  }, [authModalOpen]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  if (!authModalOpen) return null;

  const switchMode = (nextMode: AuthMode) => {
    if (loading || oauthLoading) return;
    setMode(nextMode);
    setStep('form');
    setOtpCode('');
    setNewPassword('');
    setIsMfaStep(false);
    setError(null);
    void resetAuthFlowState();
  };

  const handleOAuth = async (strategy: OAuthStrategy) => {
    if (loading || oauthLoading) return;
    setError(null);
    setOauthLoading(strategy);
    try {
      await signInWithOAuth(strategy);
    } catch (err) {
      const label =
        strategy === 'oauth_google' ? 'Google' : strategy === 'oauth_facebook' ? 'Facebook' : 'Apple';
      setError(err instanceof Error ? err.message : `Unable to start ${label} sign-in`);
    } finally {
      setOauthLoading(null);
    }
  };

  const handlePrimarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || oauthLoading) return;
    setError(null);
    setLoading(true);

    try {
      if (mode === 'sign_in') {
        const result = await signInWithPassword(email, password);
        if (result === 'needs_mfa_email_code') {
          setIsMfaStep(true);
          setOtpCode('');
          setStep('otp');
          setResendCooldown(30);
          pushToast(`Security verification code sent to ${email.trim().toLowerCase()}`, 'info');
          setLoading(false);
        }
        return;
      }

      if (mode === 'sign_up') {
        const result = await startEmailSignUp(email, password);
        if (result === 'needs_otp') {
          setOtpCode('');
          setStep('otp');
          setResendCooldown(30);
          pushToast(`Verification code sent to ${email.trim().toLowerCase()}`, 'info');
          setLoading(false);
        }
        return;
      }

      // mode === 'forgot_password'
      await sendPasswordResetOtp(email);
      setOtpCode('');
      setStep('otp');
      setResendCooldown(30);
      pushToast(`Recovery code sent to ${email.trim().toLowerCase()}`, 'info');
      setLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed');
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || oauthLoading) return;
    setError(null);
    setLoading(true);

    try {
      if (isMfaStep) {
        await verifyMfaEmailOtp(otpCode);
        return;
      }
      if (mode === 'sign_up') {
        await verifySignUpEmailOtp(otpCode);
        return;
      }
      if (mode === 'forgot_password') {
        const res = await verifyPasswordResetOtp(otpCode);
        if (res === 'needs_new_password') {
          setNewPassword('');
          setStep('new_password');
          setLoading(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || oauthLoading) return;
    setError(null);
    setLoading(true);
    try {
      await submitPasswordResetNewPassword(newPassword);
      pushToast('Password updated successfully', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      if (isMfaStep) {
        await resendMfaEmailOtp();
      } else if (mode === 'sign_up') {
        await resendSignUpEmailOtp();
      } else if (mode === 'forgot_password') {
        await resendPasswordResetOtp();
      }
      setResendCooldown(30);
      pushToast('A new 6-digit code has been sent to your email', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification code');
    } finally {
      setLoading(false);
    }
  };

  const modalTitle =
    mode === 'sign_up'
      ? 'Create Watch24 Account'
      : mode === 'forgot_password'
      ? 'Reset Your Password'
      : 'Sign in to Watch24';

  return (
    <div className="fixed inset-0 z-[1200] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-[66px] h-6 rounded-md overflow-hidden border border-slate-200/80 dark:border-slate-700/70 bg-white flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/1796725548742_9eb61ed9.png"
                alt="Watch24"
                className="w-full h-full object-cover object-center scale-[1.28]"
              />
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">{modalTitle}</h2>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!isClerkConfigured && (
            <div className="p-3 text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg leading-relaxed">
              Sign-in is temporarily unavailable. Please try again shortly.
            </div>
          )}

          {/* Top Social Buttons: Google, Facebook, Apple */}
          {step === 'form' && mode !== 'forgot_password' && (
            <>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => handleOAuth('oauth_google')}
                  disabled={loading || Boolean(oauthLoading)}
                  className="w-full py-2.5 px-4 bg-white dark:bg-[#0B1120] hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>
                    {oauthLoading === 'oauth_google' ? 'Redirecting to Google...' : 'Continue with Google'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOAuth('oauth_facebook')}
                  disabled={loading || Boolean(oauthLoading)}
                  className="w-full py-2.5 px-4 bg-[#1877F2] hover:bg-[#166FE5] rounded-lg text-sm font-medium text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
                  </svg>
                  <span>
                    {oauthLoading === 'oauth_facebook'
                      ? 'Redirecting to Facebook...'
                      : 'Continue with Facebook'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOAuth('oauth_apple')}
                  disabled={loading || Boolean(oauthLoading)}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 rounded-lg text-sm font-medium text-white dark:text-slate-900 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
                  </svg>
                  <span>
                    {oauthLoading === 'oauth_apple' ? 'Redirecting to Apple...' : 'Continue with Apple'}
                  </span>
                </button>

                {inIframe && typeof window !== 'undefined' && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-snug">
                    Google, Facebook, and Apple open in a popup (blocked inside iframes by those providers). If a provider fails or popups are blocked,{' '}
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                    >
                      open Watch24 in a new tab
                    </a>{' '}
                    or use Email + 6-digit code below.
                  </p>
                )}
              </div>

              {/* OR WITH EMAIL Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  OR WITH EMAIL
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              {/* Sign In / Create Account Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => switchMode('sign_in')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'sign_in'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('sign_up')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    mode === 'sign_up'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </>
          )}

          {error && (
            <div className="p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg">
              {error}
            </div>
          )}

          {step === 'form' && (
            <form onSubmit={handlePrimarySubmit} className="space-y-3.5">
              {mode === 'forgot_password' && (
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>Enter your email to receive a 6-digit recovery code.</span>
                  <button
                    type="button"
                    onClick={() => switchMode('sign_in')}
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Back
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {mode !== 'forgot_password' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    {mode === 'sign_in' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot_password')}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={mode === 'sign_up' ? 8 : undefined}
                      autoComplete={mode === 'sign_up' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'sign_up' ? 'Min. 8 chars, Aa1!' : 'Enter your password'}
                      className="w-full pl-9 pr-9 py-2 text-sm bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {mode === 'sign_up' && (
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Use 8+ characters with uppercase, lowercase, a number, and a symbol.
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || Boolean(oauthLoading)}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                {loading
                  ? mode === 'sign_in'
                    ? 'Signing In...'
                    : mode === 'sign_up'
                    ? 'Sending Verification Code...'
                    : 'Sending Recovery Code...'
                  : mode === 'sign_in'
                  ? 'Sign In'
                  : mode === 'sign_up'
                  ? 'Create Account & Send Code'
                  : 'Send Recovery Code'}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                <span className="truncate">
                  {mode === 'forgot_password' ? 'Recovery code sent to ' : 'Code sent to '}
                  <strong className="text-slate-900 dark:text-white">{email.trim().toLowerCase()}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setOtpCode('');
                    setIsMfaStep(false);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Change
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full px-3 py-2.5 text-center text-lg font-mono tracking-[0.45em] bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                {loading
                  ? 'Verifying Code...'
                  : mode === 'forgot_password'
                  ? 'Verify Recovery Code'
                  : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive the email?</span>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || loading}
                  className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 'new_password' && (
            <form onSubmit={handleSetNewPassword} className="space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                Code verified for <strong className="text-slate-900 dark:text-white">{email.trim().toLowerCase()}</strong>. Choose a new password below.
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 8 chars, Aa1!"
                    className="w-full pl-9 pr-9 py-2 text-sm bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Use 8+ characters with uppercase, lowercase, a number, and a symbol.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || newPassword.length < 8}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                {loading ? 'Updating Password...' : 'Reset Password & Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
