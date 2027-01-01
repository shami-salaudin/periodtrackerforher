import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { ArrowLeft, Eye, EyeOff, Heart, Lock, Mail } from 'lucide-react';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from '../lib/appConfig';
import { auth, googleProvider } from '../lib/firebase';

interface SignInScreenProps {
  onSignedIn: (justCreatedEmailAccount?: boolean) => void;
}

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email & password login is not turned on yet. Enable it in Firebase Console → Authentication → Sign-in method, or use Google sign-in above.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Double-check both, tap Forgot password, or switch to Create account.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign in instead.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'Please enter a valid email address.';
    case 'auth/network-request-failed':
      return 'Network error. Check your mobile data or Wi-Fi connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet allowed in Firebase Auth → Settings → Authorized domains.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in window closed before finishing.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return err instanceof Error ? err.message : 'Could not sign in. Please try again.';
  }
}

export function SignInScreen({ onSignedIn }: SignInScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState<'google' | 'email' | 'reset' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setLoading('google');
    try {
      await signInWithPopup(auth, googleProvider);
      onSignedIn(false);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(null);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setLoading('reset');
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(
          `If an Email/Password account exists for ${trimmedEmail}, we sent a reset link. Check Inbox, Spam, and Promotions. Note: if you normally use Google sign-in (or haven’t tapped Create account yet), no reset email will arrive — tap Continue with Google above or switch to Create account.`,
        );
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setLoading(null);
      }
      return;
    }

    if (!password) {
      setError('Enter both your email and password.');
      return;
    }
    setLoading('email');
    try {
      if (mode === 'signup') {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        onSignedIn(true);
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        onSignedIn(false);
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-[#E8DFD5] rounded-3xl p-7 sm:p-9 space-y-6 animate-fade-in">
        {/* Minimal Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-baseline justify-center gap-2">
            <h1 className="font-display text-4xl text-[#2B2420] tracking-tight">Thuli</h1>
            <span className="font-tamil text-lg text-[#B85D6E]">துளி</span>
          </div>
          <p className="font-display italic text-sm text-[#964555] flex items-center justify-center gap-1.5">
            <Heart className="w-3.5 h-3.5 fill-[#B85D6E] text-[#B85D6E]" />
            Made with love by {APP_OWNER_NAME} for {APP_PARTNER_NAME}
          </p>
          <p className="text-xs text-[#6B5F56] flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3 text-[#4E6E5B]" />
            Our private little space · <span className="font-tamil">அன்புடன்</span>
          </p>
        </div>

        {/* Option 1: Google Sign-In (Free, instant) */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading !== null}
          className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] transition-colors disabled:opacity-60 min-h-[48px]"
        >
          <span className="w-5 h-5 rounded-full bg-white text-[#2B2420] text-xs font-bold inline-flex items-center justify-center">
            G
          </span>
          {loading === 'google' ? 'Signing in...' : 'Continue with Google'}
        </button>

        {/* Quiet Divider */}
        <div className="flex items-center gap-3 text-[11px] text-[#6B5F56]">
          <span className="flex-1 h-px bg-[#EFE7DD]" />
          <span>{mode === 'reset' ? 'or reset your password' : 'or sign in with email'}</span>
          <span className="flex-1 h-px bg-[#EFE7DD]" />
        </div>

        {/* Option 2: Email & Password / Reset */}
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          {mode !== 'reset' ? (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD]">
              {(['signin', 'signup'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setError('');
                    setNotice('');
                  }}
                  className={`py-2 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                    mode === tab
                      ? 'bg-white text-[#2B2420] border border-[#E8DFD5]'
                      : 'text-[#6B5F56] hover:text-[#2B2420]'
                  }`}
                >
                  {tab === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setNotice('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5F56] hover:text-[#2B2420] min-h-[32px]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to sign in
              </button>
              <p className="text-xs text-[#6B5F56] leading-relaxed">
                Enter your email below to receive a password reset link.
              </p>
            </div>
          )}

          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-[#2B2420]">Email address</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
              />
            </label>

            {mode !== 'reset' && (
              <label className="block">
                <span className="text-xs font-medium text-[#2B2420]">Password</span>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#6B5F56] hover:text-[#2B2420]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
            )}
          </div>

          {error && (
            <p className="text-xs text-[#964555] bg-[#F9EBEF] border border-[#E9CFD6] rounded-xl px-3.5 py-2.5 leading-relaxed">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-xs text-[#2F4A3A] bg-[#EAF1EC] border border-[#C9D9CF] rounded-xl px-3.5 py-2.5 leading-relaxed">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading !== null}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors disabled:opacity-60 min-h-[46px]"
          >
            <Mail className="w-4 h-4" />
            {mode === 'reset'
              ? loading === 'reset'
                ? 'Sending reset link...'
                : 'Send reset link'
              : loading === 'email'
              ? mode === 'signup'
                ? 'Creating account...'
                : 'Signing in...'
              : mode === 'signup'
              ? 'Create account'
              : 'Sign in with email'}
          </button>

          {mode === 'signin' && (
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError('');
                setNotice('');
              }}
              disabled={loading !== null}
              className="w-full text-center text-xs font-medium text-[#6B5F56] hover:text-[#2B2420] py-2 min-h-[40px]"
            >
              Forgot password?
            </button>
          )}
        </form>

        <p className="text-[11px] text-[#6B5F56] text-center leading-relaxed pt-2 border-t border-[#F3ECE3]">
          Locked strictly for just two verified accounts. Both Google and email sign-in are free with Firebase.
        </p>
      </div>
    </div>
  );
}
