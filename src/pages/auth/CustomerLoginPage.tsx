import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  LogIn,
  ShoppingBag,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthBrandHeader } from '@/components/auth/AuthBrandHeader';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput } from '@/components/ui/FormFields';
import { LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getSafeInternalRedirect, isValidEmail } from '@/lib/validation';

export function CustomerLoginPage() {
  useDocumentTitle('Sign In');

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const resetSuccess = searchParams.get('reset') === 'success';
  const safeRedirect = getSafeInternalRedirect(rawRedirect, '/account');
  const fromCheckout = safeRedirect.startsWith('/checkout');

  const {
    isBackendLive,
    backendStatusMessage,
    loading,
    isAuthenticated,
    isAdmin,
    signInCustomer,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <section className="py-12 sm:py-16">
        <Container className="max-w-lg">
          <LoadingState
            title="Checking Session"
            description="Verifying your ABN account..."
          />
        </Container>
      </section>
    );
  }

  if (isAuthenticated) {
    const destination = isAdmin ? '/admin/dashboard' : safeRedirect;
    return <Navigate to={destination} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    let hasFieldError = false;
    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address.');
      hasFieldError = true;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      hasFieldError = true;
    } else {
      setPasswordError(undefined);
    }

    if (hasFieldError) return;

    setSubmitting(true);
    const res = await signInCustomer(email, password, rememberMe);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Sign in failed.');
      return;
    }

    const isAdminRole = res.role === 'admin' || res.role === 'staff';
    navigate(isAdminRole ? '/admin/dashboard' : safeRedirect, { replace: true });
  }

  const registerHref = rawRedirect
    ? `/register?redirect=${encodeURIComponent(safeRedirect)}`
    : '/register';

  return (
    <section className="py-8 sm:py-14">
      <Container className="max-w-lg">
        <div className="abn-scale-soft rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-9">
          <AuthBrandHeader />

          <div className="mt-4 text-center">
            <h1 className="font-editorial text-[28px] font-semibold leading-tight text-mocha sm:text-3xl">
              Sign In
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-mocha-light">
              Sign in with your ABN account email and password.
            </p>
          </div>

          {resetSuccess && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-sm border border-champagne bg-champagne-soft/45 p-3.5 text-xs font-medium text-mocha"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <span>
                Your password has been updated. Please sign in with your new
                password.
              </span>
            </div>
          )}

          {fromCheckout && (
            <div className="mt-5 flex items-start gap-2.5 rounded-sm border border-champagne/45 bg-champagne-soft/40 p-3.5 text-xs text-mocha">
              <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <span>
                Please sign in or create an account to proceed with your website
                order. Your selected items and customisations are preserved.
              </span>
            </div>
          )}

          {!isBackendLive && !error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-3.5 text-xs text-mocha">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <span>
                <strong>Backend Disconnected:</strong>{' '}
                {backendStatusMessage ||
                  'Unable to reach the ABN backend server. Please verify the server is running.'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="abn-alert-enter flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs font-medium text-mocha"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <TextInput
              id="login-email"
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              disabled={submitting}
              placeholder="you@example.com"
              value={email}
              error={emailError}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
                if (error) setError(null);
              }}
            />

            <div className="relative">
              <TextInput
                id="login-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                disabled={submitting}
                placeholder="Enter your password"
                value={password}
                error={passwordError}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(undefined);
                  if (error) setError(null);
                }}
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-8 inline-flex h-8 w-8 items-center justify-center text-mocha-light transition-[color,transform] duration-150 hover:text-mocha active:scale-90 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <label className="inline-flex items-center gap-2 text-xs text-mocha-light cursor-pointer">
                <input
                  id="login-remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-mocha/30 accent-mocha"
                />
                <span>Keep me signed in</span>
              </label>

              <Link
                to="/forgot-password"
                className="text-xs font-medium text-mocha-light underline hover:text-mocha"
              >
                Forgot Password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Login'}
            </Button>
          </form>

          <div className="mt-6 space-y-3 border-t border-brand-hairline pt-5 text-center text-xs text-mocha-light">
            <p>New to ABN – Avani Beauty and Nail Studio?</p>
            <Link
              to={registerHref}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-sm border border-mocha/35 px-4 py-2 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:border-mocha hover:bg-ivory"
            >
              Create New Account
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
