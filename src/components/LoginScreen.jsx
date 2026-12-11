import { useState } from 'react';
import { Eye, EyeOff, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

function mapAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/pending-approval') {
    return 'Your account is awaiting Admin approval.';
  }
  if (code === 'auth/rejected-approval') {
    return 'Your registration request was rejected by the Admin.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email/username or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment.';
  }
  return err?.message || 'Authentication failed.';
}

export default function LoginScreen() {
  const { login, register, resetPassword, isFirebaseConfigured } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingNotice, setPendingNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPendingNotice('');
    setErrorNotice('');

    if (mode === 'register' && password !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setErrorNotice(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        toast.success('Password reset link sent to your email.');
        setMode('login');
      } else if (mode === 'register') {
        const res = await register(email, password, fullName);
        if (res?.alreadyApproved) {
          toast.success('Your account is already approved! Please login.');
          setPendingNotice('');
        } else {
          const msg = 'Your account is awaiting Admin approval.';
          toast.info(msg);
          setPendingNotice(msg);
        }
        setPassword('');
        setConfirmPassword('');
        setMode('login');
      } else {
        await login(email, password);
        toast.success('Signed in successfully!');
      }
    } catch (err) {
      const msg = mapAuthError(err);
      toast.error(msg);
      if (err?.code === 'auth/pending-approval' || err?.code === 'auth/rejected-approval') {
        setPendingNotice(msg);
      } else {
        setErrorNotice(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#e5d4be] via-[#f4ede2] to-[#d7be9e] flex items-center justify-center p-4 sm:p-6">
      {/* Ambient Orbs & Light Shapes for Rich Glass Refraction */}
      <div className="pointer-events-none absolute -top-20 -left-20 w-96 h-96 rounded-full bg-[#9c744c]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-20 w-[28rem] h-[28rem] rounded-full bg-[#7c5633]/30 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-gradient-to-tr from-[#b88b5e]/30 via-white/50 to-[#9c744c]/25 blur-2xl" />
      <div className="pointer-events-none absolute top-16 right-1/4 w-48 h-48 rounded-full bg-white/50 blur-2xl" />

      {/* Transparent Frosted Glass Card */}
      <div className="relative z-10 w-full max-w-[370px] rounded-3xl bg-white/28 backdrop-blur-2xl backdrop-saturate-150 border border-white/60 ring-1 ring-inset ring-white/45 shadow-[0_24px_64px_rgba(72,48,24,0.18)] p-7 sm:p-8">
        <div className="space-y-5">
          {/* Minimal Brand Title */}
          <div className="flex items-center justify-center gap-2.5">
            <img
              src="/icon-192.png"
              alt="Bondly"
              className="w-8 h-8 rounded-xl object-cover shadow-xs"
            />
            <h1 className="text-xl font-bold text-stone-900 tracking-tight">
              {mode === 'login'
                ? 'Bondly Login'
                : mode === 'register'
                ? 'Create Account'
                : 'Reset Password'}
            </h1>
          </div>

          {pendingNotice && (
            <div className="rounded-xl bg-amber-50/90 backdrop-blur-xs border border-amber-200/90 p-3 text-xs text-amber-900 flex items-start gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{pendingNotice}</span>
            </div>
          )}

          {errorNotice && (
            <div className="rounded-xl bg-red-50/95 backdrop-blur-xs border border-red-200 p-3 text-xs font-medium text-red-700">
              {errorNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/45 backdrop-blur-md border border-white/65 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:bg-white/75 focus:border-[#9c744c]/60 transition-colors"
              />
            )}

            <input
              type={mode === 'login' ? 'text' : 'email'}
              required
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete={mode === 'login' ? 'username' : 'email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'login' ? 'Email or Username' : 'Email'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/45 backdrop-blur-md border border-white/65 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:bg-white/75 focus:border-[#9c744c]/60 transition-colors"
            />

            {mode !== 'reset' && (
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Create Password' : 'Password'}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white/45 backdrop-blur-md border border-white/65 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:bg-white/75 focus:border-[#9c744c]/60 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-800"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {mode === 'register' && (
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm Password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/45 backdrop-blur-md border border-white/65 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:bg-white/75 focus:border-[#9c744c]/60 transition-colors"
              />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full btn-brand font-semibold py-2.5 rounded-xl text-sm shadow-sm mt-1"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'reset'
                ? 'Send Reset Link'
                : mode === 'register'
                ? 'Register'
                : 'Login'}
            </button>
          </form>

          <div className="text-center text-xs text-stone-600 space-y-1.5 pt-1">
            {mode === 'login' && (
              <>
                <p>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setPendingNotice('');
                      setMode('register');
                    }}
                    className="font-semibold text-stone-900 underline"
                  >
                    Register
                  </button>
                </p>
                {isFirebaseConfigured && (
                  <p>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingNotice('');
                        setMode('reset');
                      }}
                      className="text-stone-500 hover:text-stone-900 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </p>
                )}
              </>
            )}

            {mode === 'register' && (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-semibold text-stone-900 underline"
                >
                  Login
                </button>
              </p>
            )}

            {mode === 'reset' && (
              <p>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-semibold text-stone-900 underline"
                >
                  Back to Login
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
