import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClerkProvider,
  HandleSSOCallback,
  useAuth,
  useClerk,
  useSignIn,
  useSignUp,
} from '@clerk/react';
import { signOutFirebase, syncFirebaseCustomToken } from '../lib/firebase';
import { useWatch24 } from './Watch24Context';

export type OAuthStrategy = 'oauth_google' | 'oauth_facebook' | 'oauth_apple';

export interface ClerkSocialStatus {
  googleEnabled: boolean | null;
  facebookEnabled: boolean | null;
  appleEnabled: boolean | null;
}

export type PasswordSignInResult = 'complete' | 'needs_mfa_email_code';
export type SignUpStartResult = 'complete' | 'needs_otp';
export type ResetOtpVerifyResult = 'complete' | 'needs_new_password';

interface ClerkBridgeValue {
  isClerkConfigured: boolean;
  isClerkLoaded: boolean;
  isClerkSignedIn: boolean;
  socialStatus: ClerkSocialStatus;
  signInWithOAuth: (strategy: OAuthStrategy) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<PasswordSignInResult>;
  verifyMfaEmailOtp: (code: string) => Promise<void>;
  resendMfaEmailOtp: () => Promise<void>;
  startEmailSignUp: (email: string, password: string) => Promise<SignUpStartResult>;
  verifySignUpEmailOtp: (code: string) => Promise<void>;
  resendSignUpEmailOtp: () => Promise<void>;
  sendPasswordResetOtp: (email: string) => Promise<void>;
  verifyPasswordResetOtp: (code: string) => Promise<ResetOtpVerifyResult>;
  submitPasswordResetNewPassword: (newPassword: string) => Promise<void>;
  resendPasswordResetOtp: () => Promise<void>;
  resetAuthFlowState: () => Promise<void>;
  signOutClerk: () => Promise<void>;
}

const PUBLISHABLE_KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

export const isClerkKeyValid =
  Boolean(PUBLISHABLE_KEY) &&
  !PUBLISHABLE_KEY.includes('YOUR_') &&
  (PUBLISHABLE_KEY.startsWith('pk_test_') || PUBLISHABLE_KEY.startsWith('pk_live_'));

const ClerkBridgeContext = createContext<ClerkBridgeValue | null>(null);

interface ClerkLikeError {
  code?: string;
  message?: string;
  longMessage?: string;
}

function extractClerkErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    if ('longMessage' in err || 'message' in err) {
      const e = err as ClerkLikeError;
      if (e.longMessage) return e.longMessage;
      if (e.message) return e.message;
    }
    if ('errors' in err) {
      const errors = (err as { errors?: ClerkLikeError[] }).errors;
      if (Array.isArray(errors) && errors.length > 0) {
        return errors[0].longMessage || errors[0].message || fallback;
      }
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function getProviderLabel(strategy: OAuthStrategy): string {
  switch (strategy) {
    case 'oauth_google':
      return 'Google';
    case 'oauth_facebook':
      return 'Facebook';
    case 'oauth_apple':
      return 'Apple';
  }
}

const ClerkActiveBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const clerk = useClerk();
  const { signOut } = clerk;
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const {
    homeCountryCode,
    setAuthSession,
    setAuthModalOpen,
    registerExternalSignOut,
    pushToast,
  } = useWatch24();

  const [socialStatus, setSocialStatus] = useState<ClerkSocialStatus>({
    googleEnabled: null,
    facebookEnabled: null,
    appleEnabled: null,
  });

  const syncedUserIdRef = useRef<string | null>(null);
  const wasSignedInRef = useRef(false);
  const homeCountryCodeRef = useRef(homeCountryCode);
  homeCountryCodeRef.current = homeCountryCode;

  const isSsoCallback =
    typeof window !== 'undefined' && window.location.pathname === '/sso-callback';

  // Handle redirected incomplete SSO callbacks cleanly
  useEffect(() => {
    if (typeof window === 'undefined' || isSsoCallback) return;
    const params = new URLSearchParams(window.location.search);
    const authParam = params.get('auth');
    if (authParam === 'sign_in' || authParam === 'sign_up') {
      params.delete('auth');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      if (!isSignedIn) {
        setAuthModalOpen(true);
      }
    }
  }, [isSsoCallback, isSignedIn, setAuthModalOpen]);

  // Detect enabled social providers from Clerk Frontend API
  useEffect(() => {
    if (!clerk.loaded || !clerk.frontendApi) return;
    let cancelled = false;

    fetch(`https://${clerk.frontendApi}/v1/environment`)
      .then((res) => (res.ok ? res.json() : null))
      .then((env) => {
        if (cancelled || !env?.user_settings) return;
        const social = (env.user_settings.social || {}) as Record<string, { enabled?: boolean }>;
        setSocialStatus({
          googleEnabled: Boolean(social.oauth_google?.enabled),
          facebookEnabled: Boolean(social.oauth_facebook?.enabled),
          appleEnabled: Boolean(social.oauth_apple?.enabled),
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [clerk.loaded, clerk.frontendApi]);

  // Register Clerk signOut with Watch24Context logout()
  useEffect(() => {
    registerExternalSignOut(async () => {
      syncedUserIdRef.current = null;
      await signOut();
    });
  }, [registerExternalSignOut, signOut]);

  // Synchronize Clerk authentication state with Watch24 backend & Firebase Auth (custom token)
  useEffect(() => {
    if (!isLoaded) return;

    if (isSignedIn && userId) {
      if (syncedUserIdRef.current === userId) return;
      let cancelled = false;

      (async () => {
        try {
          const clerkToken = await getToken();
          if (!clerkToken || cancelled) return;

          const resp = await fetch('/api/auth/firebase-token', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${clerkToken}`,
            },
            body: JSON.stringify({ countryCode: homeCountryCodeRef.current }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            throw new Error(data.error || 'Failed to sync Watch24 session');
          }
          if (cancelled) return;

          if (data.firebaseCustomToken) {
            try {
              await syncFirebaseCustomToken(data.firebaseCustomToken);
            } catch (fbErr) {
              console.warn('Firebase custom token sign-in skipped:', fbErr);
            }
          }

          syncedUserIdRef.current = userId;
          setAuthSession(data.token, data.user);
          setAuthModalOpen(false);
          if (!wasSignedInRef.current) {
            pushToast(`Welcome, ${data.user.name}`, 'success');
          }
          wasSignedInRef.current = true;
        } catch (err) {
          if (!cancelled) {
            pushToast(
              err instanceof Error ? err.message : 'Unable to finalize sign-in session',
              'error'
            );
          }
        }
      })();

      return () => {
        cancelled = true;
      };
    }

    // Signed out in Clerk -> ensure Firebase Auth & Watch24 session are signed out too
    if (wasSignedInRef.current || syncedUserIdRef.current) {
      syncedUserIdRef.current = null;
      wasSignedInRef.current = false;
      setAuthSession(null, null);
      signOutFirebase().catch(() => {});
    } else {
      signOutFirebase().catch(() => {});
    }
  }, [isLoaded, isSignedIn, userId, getToken, setAuthSession, setAuthModalOpen, pushToast]);

  const resetAuthFlowState = useCallback(async () => {
    try {
      await signIn?.reset();
    } catch {
      // Ignore reset errors on idle instances
    }
    try {
      await signUp?.reset();
    } catch {
      // Ignore reset errors on idle instances
    }
  }, [signIn, signUp]);

  const signInWithOAuth = useCallback(
    async (strategy: OAuthStrategy) => {
      const providerName = getProviderLabel(strategy);
      if (strategy === 'oauth_google' && socialStatus.googleEnabled === false) {
        throw new Error('Google sign-in is currently unavailable. Please use Email sign-in below.');
      }
      if (strategy === 'oauth_facebook' && socialStatus.facebookEnabled === false) {
        throw new Error('Facebook sign-in is currently unavailable. Please use Email sign-in below.');
      }
      if (strategy === 'oauth_apple' && socialStatus.appleEnabled === false) {
        throw new Error('Apple sign-in is currently unavailable. Please use Email sign-in below.');
      }
      if (!signIn) {
        throw new Error('Authentication service is still loading. Please try again in a moment.');
      }

      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      const origin = window.location.origin;

      // Must open popup synchronously within the user click gesture before any await
      const popup = window.open(
        'about:blank',
        'watch24_oauth_popup',
        'width=540,height=700,menubar=no,toolbar=no,status=no,resizable=yes,scrollbars=yes'
      );

      if (popup) {
        try {
          popup.document.write(
            `<!doctype html><html><head><title>Sign in with ${providerName}</title></head><body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0b1120;color:#e2e8f0;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;"><div><div style="font-size:15px;font-weight:600;margin-bottom:6px;">Connecting to ${providerName}...</div><div style="font-size:12px;color:#94a3b8;">Complete verification in this window. It will close automatically.</div></div></body></html>`
          );
          popup.document.close();
        } catch {
          // Ignore cross-origin document access errors
        }
      } else if (inIframe) {
        throw new Error(
          `Your browser blocked the ${providerName} sign-in popup. Please allow popups for this site or click "Open Watch24 in a new tab" below.`
        );
      }

      let closedTimer: number | undefined;
      let graceTimer: number | undefined;
      let ssoSettled = false;

      try {
        // Clear any previous incomplete flow after opening popup synchronously so user-gesture isn't lost
        await signIn.reset().catch(() => {});
        await signUp?.reset().catch(() => {});

        const ssoPromise = signIn.sso({
          strategy,
          redirectUrl: `${origin}/`,
          redirectCallbackUrl: `${origin}/sso-callback`,
          ...(popup ? { popup } : {}),
        });

        let result: Awaited<typeof ssoPromise>;
        if (popup) {
          const closedWatcher = new Promise<never>((_, reject) => {
            closedTimer = window.setInterval(() => {
              if (popup.closed && !ssoSettled) {
                window.clearInterval(closedTimer);
                closedTimer = undefined;
                graceTimer = window.setTimeout(() => {
                  if (!ssoSettled) {
                    reject(
                      new Error(
                        `${providerName} sign-in window closed before completing. Please try again, open Watch24 in a new tab, or sign in with Email.`
                      )
                    );
                  }
                }, 900);
              }
            }, 400);
          });
          result = await Promise.race([ssoPromise, closedWatcher]);
        } else {
          result = await ssoPromise;
        }
        ssoSettled = true;

        if (result?.error) {
          const rawMsg = extractClerkErrorMessage(result.error, `Unable to start ${providerName} sign-in.`);
          if (rawMsg.toLowerCase().includes('not enabled') || rawMsg.toLowerCase().includes('strategy')) {
            throw new Error(`${providerName} sign-in is currently unavailable. Please sign in with Email below.`);
          }
          throw new Error(rawMsg);
        }

        // In popup mode, Clerk resolves signIn.sso() once popup-callback posts back; finalize or transfer session now
        if (popup) {
          try {
            if (!popup.closed) popup.close();
          } catch {
            // Ignore close errors
          }
          await clerk.client?.reload().catch(() => {});

          if (clerk.session) {
            return;
          }

          if (signIn.createdSessionId) {
            await clerk.setActive({ session: signIn.createdSessionId });
            return;
          }

          if (signIn.status === 'complete') {
            const { error: finErr } = await signIn.finalize();
            if (finErr) {
              throw new Error(extractClerkErrorMessage(finErr, `Unable to complete ${providerName} sign-in.`));
            }
            return;
          }

          if (signIn.isTransferable && signUp) {
            const { error: txErr } = await signUp.create({ transfer: true });
            if (txErr) {
              throw new Error(extractClerkErrorMessage(txErr, `Unable to create account with ${providerName}.`));
            }
            if (signUp.createdSessionId) {
              await clerk.setActive({ session: signUp.createdSessionId });
              return;
            }
            if (signUp.status === 'complete') {
              const { error: finErr } = await signUp.finalize();
              if (finErr) {
                throw new Error(extractClerkErrorMessage(finErr, `Unable to activate ${providerName} session.`));
              }
              return;
            }
            if (signUp.status === 'missing_requirements') {
              const missing = signUp.missingFields?.join(', ') || 'required details';
              throw new Error(
                `${providerName} did not provide required profile fields (${missing}). Please sign in with Email instead.`
              );
            }
          }

          const existingSessionId =
            signIn.existingSession?.sessionId ||
            signUp?.existingSession?.sessionId ||
            clerk.client?.lastActiveSessionId ||
            clerk.client?.sessions?.[0]?.id;
          if (existingSessionId) {
            await clerk.setActive({ session: existingSessionId });
            return;
          }

          if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
            throw new Error('Additional verification is required to complete sign-in.');
          }
        }
      } catch (err) {
        try {
          if (popup && !popup.closed) popup.close();
        } catch {
          // Ignore close errors
        }
        throw err;
      } finally {
        ssoSettled = true;
        if (closedTimer !== undefined) window.clearInterval(closedTimer);
        if (graceTimer !== undefined) window.clearTimeout(graceTimer);
      }
    },
    [clerk, signIn, signUp, socialStatus]
  );

  const signInWithPassword = useCallback(
    async (rawEmail: string, password: string): Promise<PasswordSignInResult> => {
      const cleanEmail = rawEmail.trim().toLowerCase();
      if (!cleanEmail) {
        throw new Error('Please enter a valid email address.');
      }
      if (!password) {
        throw new Error('Please enter your password.');
      }
      if (!signIn) {
        throw new Error('Authentication service is still initializing. Please try again.');
      }

      await signIn.reset().catch(() => {});
      const { error } = await signIn.password({
        emailAddress: cleanEmail,
        password,
      });
      if (error) {
        throw new Error(extractClerkErrorMessage(error, 'Invalid email address or password.'));
      }

      if (signIn.status === 'complete') {
        const { error: finErr } = await signIn.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Unable to finalize sign-in session.'));
        }
        return 'complete';
      }

      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        const supportsEmailMfa = signIn.supportedSecondFactors?.some((f) => f.strategy === 'email_code');
        if (supportsEmailMfa) {
          const { error: mfaErr } = await signIn.mfa.sendEmailCode();
          if (mfaErr) {
            throw new Error(extractClerkErrorMessage(mfaErr, 'Unable to send security verification code.'));
          }
          return 'needs_mfa_email_code';
        }
        throw new Error('Additional multi-factor verification is required for this account.');
      }

      throw new Error(`Sign-in requires an additional step (${signIn.status || 'incomplete'}).`);
    },
    [signIn]
  );

  const verifyMfaEmailOtp = useCallback(
    async (rawCode: string): Promise<void> => {
      const cleanCode = rawCode.replace(/\D/g, '').slice(0, 6);
      if (cleanCode.length !== 6) {
        throw new Error('Please enter the 6-digit security code from your email.');
      }
      if (!signIn) {
        throw new Error('Sign-in session is not ready.');
      }

      const { error } = await signIn.mfa.verifyEmailCode({ code: cleanCode });
      if (error) {
        throw new Error(extractClerkErrorMessage(error, 'Invalid or expired security code.'));
      }

      if (signIn.status === 'complete') {
        const { error: finErr } = await signIn.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Unable to activate sign-in session.'));
        }
        return;
      }

      throw new Error(`Additional verification required (${signIn.status || 'incomplete'}).`);
    },
    [signIn]
  );

  const resendMfaEmailOtp = useCallback(async (): Promise<void> => {
    if (!signIn) {
      throw new Error('No active security verification to resend.');
    }
    const { error } = await signIn.mfa.sendEmailCode();
    if (error) {
      throw new Error(extractClerkErrorMessage(error, 'Unable to resend security verification code.'));
    }
  }, [signIn]);

  const startEmailSignUp = useCallback(
    async (rawEmail: string, password: string): Promise<SignUpStartResult> => {
      const cleanEmail = rawEmail.trim().toLowerCase();
      if (!cleanEmail) {
        throw new Error('Please enter a valid email address.');
      }
      if (!password || password.length < 8) {
        throw new Error('Password must be at least 8 characters long.');
      }
      if (!signUp) {
        throw new Error('Authentication service is still initializing. Please try again.');
      }

      await signUp.reset().catch(() => {});
      const { error: createErr } = await signUp.password({
        emailAddress: cleanEmail,
        password,
      });
      if (createErr) {
        throw new Error(extractClerkErrorMessage(createErr, 'Unable to create account with this email.'));
      }

      if (signUp.status === 'complete') {
        const { error: finErr } = await signUp.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Unable to activate new user session.'));
        }
        return 'complete';
      }

      const { error: sendErr } = await signUp.verifications.sendEmailCode();
      if (sendErr) {
        throw new Error(extractClerkErrorMessage(sendErr, 'Unable to send verification code to your email.'));
      }
      return 'needs_otp';
    },
    [signUp]
  );

  const verifySignUpEmailOtp = useCallback(
    async (rawCode: string): Promise<void> => {
      const cleanCode = rawCode.replace(/\D/g, '').slice(0, 6);
      if (cleanCode.length !== 6) {
        throw new Error('Please enter the 6-digit verification code from your email.');
      }
      if (!signUp) {
        throw new Error('Sign-up session is not ready.');
      }

      const { error: verifyErr } = await signUp.verifications.verifyEmailCode({ code: cleanCode });
      if (verifyErr) {
        throw new Error(extractClerkErrorMessage(verifyErr, 'Invalid or expired verification code.'));
      }

      if (signUp.status === 'complete') {
        const { error: finErr } = await signUp.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Unable to activate new user session.'));
        }
        return;
      }

      if (signUp.status === 'missing_requirements') {
        const missing = signUp.missingFields?.join(', ') || 'required profile details';
        throw new Error(`Email verified, but additional information is required: ${missing}.`);
      }

      throw new Error(`Sign-up verification incomplete (${signUp.status || 'pending'}).`);
    },
    [signUp]
  );

  const resendSignUpEmailOtp = useCallback(async (): Promise<void> => {
    if (!signUp) {
      throw new Error('No active sign-up verification to resend.');
    }
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) {
      throw new Error(extractClerkErrorMessage(error, 'Unable to resend verification code.'));
    }
  }, [signUp]);

  const sendPasswordResetOtp = useCallback(
    async (rawEmail: string): Promise<void> => {
      const cleanEmail = rawEmail.trim().toLowerCase();
      if (!cleanEmail) {
        throw new Error('Please enter the email address for your account.');
      }
      if (!signIn) {
        throw new Error('Authentication service is still initializing. Please try again.');
      }

      await signIn.reset().catch(() => {});
      const { error: createErr } = await signIn.create({ identifier: cleanEmail });
      if (createErr) {
        throw new Error(extractClerkErrorMessage(createErr, 'Unable to locate an account for that email.'));
      }

      const { error: sendErr } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendErr) {
        throw new Error(extractClerkErrorMessage(sendErr, 'Unable to send password recovery code.'));
      }
    },
    [signIn]
  );

  const verifyPasswordResetOtp = useCallback(
    async (rawCode: string): Promise<ResetOtpVerifyResult> => {
      const cleanCode = rawCode.replace(/\D/g, '').slice(0, 6);
      if (cleanCode.length !== 6) {
        throw new Error('Please enter the 6-digit recovery code from your email.');
      }
      if (!signIn) {
        throw new Error('Password recovery session is not ready.');
      }

      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: cleanCode });
      if (error) {
        throw new Error(extractClerkErrorMessage(error, 'Invalid or expired password recovery code.'));
      }

      if (signIn.status === 'complete') {
        const { error: finErr } = await signIn.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Unable to activate sign-in session.'));
        }
        return 'complete';
      }

      return 'needs_new_password';
    },
    [signIn]
  );

  const submitPasswordResetNewPassword = useCallback(
    async (newPassword: string): Promise<void> => {
      if (!newPassword || newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters long.');
      }
      if (!signIn) {
        throw new Error('Password recovery session is not ready.');
      }

      const { error } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
      });
      if (error) {
        throw new Error(extractClerkErrorMessage(error, 'Unable to update your password.'));
      }

      if (signIn.status === 'complete') {
        const { error: finErr } = await signIn.finalize();
        if (finErr) {
          throw new Error(extractClerkErrorMessage(finErr, 'Password updated, but session failed to activate.'));
        }
        return;
      }

      if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        throw new Error('Password updated! Please sign in with your new password and complete verification.');
      }

      throw new Error(`Password reset incomplete (${signIn.status || 'pending'}).`);
    },
    [signIn]
  );

  const resendPasswordResetOtp = useCallback(async (): Promise<void> => {
    if (!signIn) {
      throw new Error('No active password recovery request to resend.');
    }
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    if (error) {
      throw new Error(extractClerkErrorMessage(error, 'Unable to resend recovery code.'));
    }
  }, [signIn]);

  const signOutClerk = useCallback(async () => {
    syncedUserIdRef.current = null;
    wasSignedInRef.current = false;
    await signOut();
    await signOutFirebase();
    setAuthSession(null, null);
  }, [signOut, setAuthSession]);

  const value = useMemo<ClerkBridgeValue>(
    () => ({
      isClerkConfigured: true,
      isClerkLoaded: isLoaded,
      isClerkSignedIn: Boolean(isSignedIn),
      socialStatus,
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
      signOutClerk,
    }),
    [
      isLoaded,
      isSignedIn,
      socialStatus,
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
      signOutClerk,
    ]
  );

  if (isSsoCallback) {
    const navigateToHome = (url = '/') => {
      window.location.replace(url);
    };

    return (
      <ClerkBridgeContext.Provider value={value}>
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080B10] flex items-center justify-center p-6">
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-sm w-full text-center space-y-3 shadow-lg">
            <div className="w-24 h-9 rounded-lg overflow-hidden border border-slate-200/80 dark:border-slate-700/70 bg-white flex items-center justify-center mx-auto animate-pulse shadow-xs">
              <img
                src="/assets/aistudio/1796725548742_9eb61ed9.png"
                alt="Watch24"
                className="w-full h-full object-cover object-center scale-[1.28]"
              />
            </div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              Completing Sign-In
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Syncing your Watch24 &amp; Firebase session...
            </p>
            <HandleSSOCallback
              navigateToApp={({ decorateUrl }) => {
                navigateToHome(decorateUrl('/'));
              }}
              navigateToSignIn={() => {
                navigateToHome('/?auth=sign_in');
              }}
              navigateToSignUp={() => {
                navigateToHome('/?auth=sign_up');
              }}
            />
          </div>
        </div>
      </ClerkBridgeContext.Provider>
    );
  }

  return <ClerkBridgeContext.Provider value={value}>{children}</ClerkBridgeContext.Provider>;
};

export const Watch24ClerkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const unconfiguredValue = useMemo<ClerkBridgeValue>(() => {
    const unconfiguredErr = () =>
      new Error('Sign-in is temporarily unavailable. Please try again shortly.');

    return {
      isClerkConfigured: false,
      isClerkLoaded: true,
      isClerkSignedIn: false,
      socialStatus: { googleEnabled: null, facebookEnabled: null, appleEnabled: null },
      signInWithOAuth: async () => {
        throw unconfiguredErr();
      },
      signInWithPassword: async () => {
        throw unconfiguredErr();
      },
      verifyMfaEmailOtp: async () => {
        throw unconfiguredErr();
      },
      resendMfaEmailOtp: async () => {
        throw unconfiguredErr();
      },
      startEmailSignUp: async () => {
        throw unconfiguredErr();
      },
      verifySignUpEmailOtp: async () => {
        throw unconfiguredErr();
      },
      resendSignUpEmailOtp: async () => {
        throw unconfiguredErr();
      },
      sendPasswordResetOtp: async () => {
        throw unconfiguredErr();
      },
      verifyPasswordResetOtp: async () => {
        throw unconfiguredErr();
      },
      submitPasswordResetNewPassword: async () => {
        throw unconfiguredErr();
      },
      resendPasswordResetOtp: async () => {
        throw unconfiguredErr();
      },
      resetAuthFlowState: async () => {},
      signOutClerk: async () => {
        await signOutFirebase();
      },
    };
  }, []);

  if (!isClerkKeyValid) {
    return (
      <ClerkBridgeContext.Provider value={unconfiguredValue}>
        {children}
      </ClerkBridgeContext.Provider>
    );
  }

  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      <ClerkActiveBridge>{children}</ClerkActiveBridge>
    </ClerkProvider>
  );
};

export function useClerkBridge(): ClerkBridgeValue {
  const ctx = useContext(ClerkBridgeContext);
  if (!ctx) throw new Error('useClerkBridge must be used inside Watch24ClerkProvider');
  return ctx;
}
