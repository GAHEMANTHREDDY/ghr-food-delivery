import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  type ConfirmationResult,
} from 'firebase/auth';
import { ArrowRight, KeyRound, Lock, Mail, Phone, ShieldCheck, User as UserIcon } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';
import { syncCustomerProfile } from '../lib/dbService';
import { isValidEmail, normalizePhoneE164 } from '../utils/orderMath';
import { LoginScene3D } from './LoginScene3D';
import { IMAGES } from '../data/catalog';

type AuthTab = 'otp' | 'email' | 'register' | 'forgot' | 'staff';

interface LoginExperienceProps {
  onSuccess: (welcomeName: string) => void;
  onExploreGuest: () => void;
}

function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or enable Email/Phone auth in Firebase Console.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Invalid email or password. Please verify your credentials.';
  }
  if (code === 'auth/user-not-found') {
    return 'No account found for this email. Switch to Register to create one.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account already exists with this email. Sign in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Enter a valid 10-digit Indian mobile number or international +country number.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Incorrect OTP code. Please check your SMS and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes before retrying.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in window was closed before completion.';
  }
  if (code === 'auth/billing-not-enabled') {
    return 'Real SMS OTP requires SMS billing enabled on your Firebase project or using a configured Firebase test phone number.';
  }
  if (code === 'auth/captcha-check-failed' || code === 'auth/invalid-app-credential') {
    return 'reCAPTCHA verification failed. Refresh the page and ensure this domain is authorized in Firebase Authentication.';
  }
  return error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
}

export function LoginExperience({ onSuccess, onExploreGuest }: LoginExperienceProps) {
  const [tab, setTab] = useState<AuthTab>('otp');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [welcomeName, setWelcomeName] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = 'ra-recaptcha-container';

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const triggerWelcome = (name: string) => {
    setWelcomeName(name);
    window.setTimeout(() => {
      onSuccess(name);
    }, 1750);
  };

  const ensureRecaptcha = (): RecaptchaVerifier => {
    if (!recaptchaRef.current) {
      recaptchaRef.current = new RecaptchaVerifier(auth, recaptchaContainerId, {
        size: 'invisible',
      });
    }
    return recaptchaRef.current;
  };

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const normalized = normalizePhoneE164(phoneInput);
    if (!normalized) {
      setError('Please enter a valid 10-digit mobile number (e.g., 98480 11223) or +country code.');
      return;
    }
    setBusy(true);
    try {
      const verifier = ensureRecaptcha();
      const result = await signInWithPhoneNumber(auth, normalized, verifier);
      setConfirmation(result);
      setResendSeconds(45);
      setNotice(`Verification code sent to ${normalized}.`);
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaRef.current = null;
      }
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!confirmation) {
      setError('Please request an OTP code first.');
      return;
    }
    if (!/^\d{4,8}$/.test(otpCode.trim())) {
      setError('Enter the 6-digit SMS code sent to your phone.');
      return;
    }
    setBusy(true);
    try {
      const cred = await confirmation.confirm(otpCode.trim());
      const profile = await syncCustomerProfile(cred.user.uid, {
        fullName: cred.user.displayName || 'Valued Guest',
        phone: cred.user.phoneNumber || normalizePhoneE164(phoneInput) || undefined,
      });
      triggerWelcome(profile.fullName);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await syncCustomerProfile(cred.user.uid, {
        fullName: cred.user.displayName || cred.user.email?.split('@')[0] || 'Guest',
        email: cred.user.email || email.trim(),
      });
      triggerWelcome(profile.fullName);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      await syncCustomerProfile(cred.user.uid, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: normalizePhoneE164(phoneInput) || undefined,
      });
      triggerWelcome(fullName.trim());
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!isValidEmail(email)) {
      setError('Enter the email address associated with your account.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const profile = await syncCustomerProfile(cred.user.uid, {
        fullName: cred.user.displayName || 'Guest',
        email: cred.user.email || undefined,
      });
      triggerWelcome(profile.fullName);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#09090B] text-[#F5F2EB]">
      {/* Ambient restaurant photo behind WebGL fog */}
      <img
        src={IMAGES.heroDining}
        alt=""
        aria-hidden="true"
        className="fixed inset-0 w-full h-full object-cover opacity-[0.14] pointer-events-none"
      />
      <div className="fixed inset-0 bg-gradient-to-b from-[#09090B]/70 via-[#09090B]/40 to-[#09090B]/90 pointer-events-none" />

      {/* Three.js 3D Royal Crest & Particle Canvas */}
      <LoginScene3D transitioning={Boolean(welcomeName)} />

      {/* Invisible reCAPTCHA anchor for real-time Firebase Phone Auth */}
      <div id={recaptchaContainerId} />

      {/* Welcome Transition Overlay */}
      {welcomeName && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090B]/92 text-center px-6 animate-welcome-exit"
          role="status"
          aria-live="polite"
        >
          <p className="text-xs tracking-[0.26em] uppercase text-[#E5C77B] mb-3">
            Jubilee Hills · Hyderabad
          </p>
          <h2 className="font-display text-4xl md:text-6xl gold-gradient-text font-semibold mb-3">
            Welcome, {welcomeName}
          </h2>
          <p className="text-sm text-[#C8C1B4]">Preparing your dining room experience…</p>
        </div>
      )}

      {/* Foreground 3-Column Stage (left brand | center 3D showcase | right auth card) */}
      <main className="relative z-10 min-h-screen max-w-[1440px] mx-auto px-6 lg:px-12 py-10 grid grid-cols-1 lg:grid-cols-[minmax(300px,1fr)_minmax(340px,1.05fr)_minmax(380px,420px)] items-center gap-10 lg:gap-8">
        {/* Left Hero Brand Zone */}
        <div className="max-w-md w-full mx-auto lg:mx-0 text-center lg:text-left animate-fade-up rounded-2xl bg-[#09090B]/55 lg:bg-transparent p-4 lg:p-0">
          <div className="inline-flex items-center gap-3 text-xs tracking-[0.2em] uppercase text-[#E5C77B] mb-5">
            <span className="w-8 h-px bg-[#C9A24B]" aria-hidden="true" />
            <span>Jubilee Hills · Hyderabad</span>
          </div>

          <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-[1.06] tracking-tight mb-4 [text-wrap:balance]">
            <span className="gold-gradient-text whitespace-nowrap">REDDY ANNA</span>
            <span className="block text-[#F5F2EB] text-2xl xl:text-3xl font-medium tracking-[0.14em] mt-2">
              RESTAURANT
            </span>
          </h1>

          <div className="w-36 h-px gold-shimmer-line my-5 mx-auto lg:mx-0" aria-hidden="true" />

          <p className="text-sm xl:text-base text-[#E5C77B] tracking-[0.06em] mb-3">
            Premium Food &amp; Dining Experience
          </p>

          <p className="text-sm text-[#C8C1B4] leading-relaxed max-w-sm mx-auto lg:mx-0 mb-6">
            Authentic South &amp; North Indian craft, live GPS-tracked doorstep delivery, candlelit
            table reservations with scannable QR passes, and member loyalty privileges.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 text-[11px] text-[#C8C1B4] mb-7">
            <span>Mon–Sun · 12 PM – 12:30 AM</span>
            <span aria-hidden="true">·</span>
            <span>Delivery &amp; Dine-In</span>
            <span aria-hidden="true">·</span>
            <span>QR Pass</span>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
            <button
              type="button"
              onClick={onExploreGuest}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#111115]/95 border border-[#C9A24B]/60 text-[#F5F2EB] text-sm font-medium hover:bg-[#1C1A16] hover:border-[#E5C77B] transition-colors whitespace-nowrap"
            >
              <span>Explore Menu as Guest</span>
              <ArrowRight className="w-4 h-4 text-[#E5C77B]" />
            </button>
          </div>
        </div>

        {/* Center Spacer reserving clear viewport showcase for the Three.js 3D RA Crest */}
        <div className="hidden lg:block min-h-[520px] pointer-events-none" aria-hidden="true" />

        {/* Right Luxury Solid-RGBA Login Card (no backdrop-filter for WebGL perf) */}
        <section
          aria-label="Member Sign In"
          className="w-full max-w-[420px] mx-auto lg:ml-auto lg:mr-0 rounded-2xl bg-[#0E0E12]/94 border border-[#C9A24B]/35 p-6 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.65)] animate-scale-in"
        >
          <div className="mb-5">
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB] mb-1">
              {tab === 'otp' && 'Sign in with Mobile OTP'}
              {tab === 'email' && 'Sign in with Email'}
              {tab === 'register' && 'Create Member Account'}
              {tab === 'forgot' && 'Reset Password'}
              {tab === 'staff' && 'Admin & Partner Access'}
            </h2>
            <p className="text-xs text-[#C8C1B4]">
              {tab === 'otp' && 'Real-time SMS verification via Firebase Phone Auth.'}
              {tab === 'email' && 'Access orders, reservations, and loyalty rewards.'}
              {tab === 'register' && 'Save delivery addresses and earn loyalty points.'}
              {tab === 'forgot' && 'Receive a secure password reset link by email.'}
              {tab === 'staff' && 'Authorized kitchen, delivery, and admin sign-in.'}
            </p>
          </div>

          {/* Interactive Auth Tab Selector */}
          <div
            role="tablist"
            aria-label="Sign in methods"
            className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#18181F] mb-5"
          >
            {(
              [
                { id: 'otp', label: 'OTP' },
                { id: 'email', label: 'Email' },
                { id: 'register', label: 'Register' },
                { id: 'staff', label: 'Admin' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setError('');
                  setNotice('');
                }}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-[#C9A24B] text-[#09090B]'
                    : 'text-[#C8C1B4] hover:text-[#F5F2EB]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg bg-red-950/60 border border-red-500/40 px-3.5 py-2.5 text-xs text-red-200 leading-relaxed"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-4 rounded-lg bg-[#231E12] border border-[#C9A24B]/40 px-3.5 py-2.5 text-xs text-[#F3DFB0] leading-relaxed"
            >
              {notice}
            </div>
          )}

          {/* OTP Form */}
          {tab === 'otp' && !confirmation && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label htmlFor="ra-phone" className="block text-xs font-medium text-[#C8C1B4] mb-1.5">
                  Mobile number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="ra-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="98480 11223"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full rounded-xl bg-[#141419] border border-white/15 pl-10 pr-4 py-3 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none font-mono-tabular"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Sending OTP…' : 'Send Real-Time OTP Code'}
              </button>
            </form>
          )}

          {tab === 'otp' && confirmation && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="ra-otp" className="block text-xs font-medium text-[#C8C1B4] mb-1.5">
                  Enter 6-digit OTP code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="ra-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full rounded-xl bg-[#141419] border border-white/15 pl-10 pr-4 py-3 text-sm tracking-[0.25em] text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none font-mono-tabular"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Verifying…' : 'Verify & Enter Dining Room'}
              </button>
              <div className="flex items-center justify-between text-xs text-[#C8C1B4]">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    setOtpCode('');
                  }}
                  className="hover:text-[#E5C77B]"
                >
                  Change number
                </button>
                <button
                  type="button"
                  disabled={resendSeconds > 0 || busy}
                  onClick={handleSendOtp}
                  className="hover:text-[#E5C77B] disabled:opacity-50"
                >
                  {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {/* Email / Staff Login Form */}
          {(tab === 'email' || tab === 'staff') && (
            <form onSubmit={handleEmailLogin} className="space-y-3.5">
              <div>
                <label htmlFor="ra-email" className="block text-xs font-medium text-[#C8C1B4] mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="ra-email"
                    type="email"
                    autoComplete="email"
                    placeholder="guest@reddyanna.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl bg-[#141419] border border-white/15 pl-10 pr-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ra-pass" className="block text-xs font-medium text-[#C8C1B4] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="ra-pass"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-[#141419] border border-white/15 pl-10 pr-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setTab('forgot');
                    setError('');
                  }}
                  className="text-xs text-[#E5C77B] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Signing in…' : tab === 'staff' ? 'Sign In to Portal' : 'Sign In'}
              </button>
            </form>
          )}

          {/* Register Form */}
          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label htmlFor="ra-reg-name" className="block text-xs font-medium text-[#C8C1B4] mb-1">
                  Full name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#C9A24B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="ra-reg-name"
                    type="text"
                    placeholder="Your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl bg-[#141419] border border-white/15 pl-10 pr-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ra-reg-email" className="block text-xs font-medium text-[#C8C1B4] mb-1">
                  Email address
                </label>
                <input
                  id="ra-reg-email"
                  type="email"
                  placeholder="guest@reddyanna.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
              <div>
                <label htmlFor="ra-reg-phone" className="block text-xs font-medium text-[#C8C1B4] mb-1">
                  Mobile number (optional)
                </label>
                <input
                  id="ra-reg-phone"
                  type="tel"
                  placeholder="98480 11223"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="ra-reg-pass" className="block text-xs font-medium text-[#C8C1B4] mb-1">
                  Password
                </label>
                <input
                  id="ra-reg-pass"
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Creating account…' : 'Create Account'}
              </button>
            </form>
          )}

          {/* Forgot Password Form */}
          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="ra-reset-email" className="block text-xs font-medium text-[#C8C1B4] mb-1.5">
                  Account email
                </label>
                <input
                  id="ra-reset-email"
                  type="email"
                  placeholder="guest@reddyanna.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#141419] border border-white/15 px-4 py-2.5 text-sm text-[#F5F2EB] placeholder:text-[#78716C] focus:border-[#C9A24B] focus:outline-none"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] disabled:opacity-60 transition-colors"
              >
                {busy ? 'Sending link…' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => setTab('email')}
                className="w-full text-xs text-[#C8C1B4] hover:text-[#F5F2EB]"
              >
                Back to Email Sign In
              </button>
            </form>
          )}

          {/* Divider & Google SSO */}
          <div className="my-5 flex items-center gap-3 text-xs text-[#8A857C]">
            <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
            <span>or</span>
            <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-xl bg-[#18181F] border border-white/15 text-[#F5F2EB] text-sm font-medium hover:border-[#C9A24B]/60 hover:bg-[#1E1E26] disabled:opacity-60 transition-colors flex items-center justify-center gap-2.5"
          >
            <ShieldCheck className="w-4 h-4 text-[#E5C77B]" />
            <span>Continue with Google</span>
          </button>

          <div className="mt-4 pt-3.5 border-t border-white/10 flex items-center justify-between text-xs text-[#A8A29E]">
            <span>Secure Firebase Auth</span>
            <button
              type="button"
              onClick={onExploreGuest}
              className="text-[#E5C77B] hover:underline font-medium"
            >
              Skip to menu
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
