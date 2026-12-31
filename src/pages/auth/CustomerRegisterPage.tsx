import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  UserPlus,
} from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthBrandHeader } from '@/components/auth/AuthBrandHeader';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput } from '@/components/ui/FormFields';
import { LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  getSafeInternalRedirect,
  isValidEmail,
  isValidPersonName,
  isValidPhoneNumber,
  validatePasswordStrength,
} from '@/lib/validation';

interface RegisterErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
  general?: string;
}

export function CustomerRegisterPage() {
  useDocumentTitle('Create Customer Account');

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = getSafeInternalRedirect(rawRedirect, '/account');

  const {
    isBackendLive,
    backendStatusMessage,
    loading,
    isAuthenticated,
    isAdmin,
    registerCustomer,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  if (loading) {
    return (
      <section className="py-12 sm:py-16">
        <Container className="max-w-lg">
          <LoadingState
            title="Checking Session"
            description="Verifying your ABN customer account..."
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
    const nextErrors: RegisterErrors = {};

    if (!isValidPersonName(fullName)) {
      nextErrors.fullName = 'Please enter your full name (2–80 letters).';
    }
    if (!isValidPhoneNumber(phone)) {
      nextErrors.phone = 'Please enter a valid 10–15 digit mobile number.';
    }
    if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      nextErrors.password = pwCheck.reason;
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedTerms) {
      nextErrors.terms =
        'Please accept the Terms & Conditions and Privacy Policy to continue.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const res = await registerCustomer({
      fullName,
      phone,
      email,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrors({ general: res.error ?? 'Could not create account.' });
      return;
    }

    if (res.requiresEmailVerification) {
      setVerificationSent(true);
      return;
    }

    navigate(safeRedirect, { replace: true });
  }

  const loginHref = rawRedirect
    ? `/login?redirect=${encodeURIComponent(safeRedirect)}`
    : '/login';

  return (
    <section className="py-8 sm:py-14">
      <Container className="max-w-lg">
        <div className="abn-scale-soft rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-9">
          <AuthBrandHeader />

          <div className="mt-4 text-center">
            <h1 className="font-editorial text-[28px] font-semibold leading-tight text-mocha sm:text-3xl">
              Create Your ABN Account
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-mocha-light">
              Create your customer account to manage your profile, saved
              addresses, and order tracking.
            </p>
          </div>

          {!isBackendLive && !errors.general && (
            <div className="mt-6 flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-4 text-xs text-mocha">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <span>
                <strong>Backend Disconnected:</strong>{' '}
                {backendStatusMessage ||
                  'Configure MONGODB_URI and JWT_SECRET in server/.env and start the Express server with npm run server:dev to activate customer registration.'}
              </span>
            </div>
          )}

          {verificationSent ? (
            <div className="mt-6 space-y-4 rounded-sm border border-champagne bg-champagne-soft/40 p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-champagne" />
              <h2 className="font-editorial text-2xl font-semibold text-mocha">
                Verify Your Email Address
              </h2>
              <p className="text-xs leading-relaxed text-mocha-light">
                We have sent a verification link to{' '}
                <strong className="text-mocha">{email}</strong>. Please confirm
                your email and then sign in to continue.
              </p>
              <Link
                to={loginHref}
                className="inline-flex min-h-11 items-center justify-center rounded-sm bg-mocha px-6 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-white hover:bg-mocha-dark"
              >
                Continue to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {errors.general && (
                <div
                  role="alert"
                  className="abn-alert-enter flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs font-medium text-mocha"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errors.general}</span>
                </div>
              )}

              <TextInput
                id="reg-name"
                label="Full Name"
                required
                disabled={submitting}
                placeholder="e.g. Avani Patel"
                autoComplete="name"
                value={fullName}
                error={errors.fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setErrors((prev) => ({
                    ...prev,
                    fullName: undefined,
                    general: undefined,
                  }));
                }}
              />

              <TextInput
                id="reg-phone"
                label="Mobile Number"
                type="tel"
                required
                disabled={submitting}
                placeholder="e.g. 9974253029"
                autoComplete="tel"
                value={phone}
                error={errors.phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrors((prev) => ({
                    ...prev,
                    phone: undefined,
                    general: undefined,
                  }));
                }}
              />

              <TextInput
                id="reg-email"
                label="Email Address"
                type="email"
                required
                disabled={submitting}
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                error={errors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({
                    ...prev,
                    email: undefined,
                    general: undefined,
                  }));
                }}
              />

              <div className="space-y-1.5">
                <div className="relative">
                  <TextInput
                    id="reg-password"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    disabled={submitting}
                    placeholder="Minimum 8 chars, upper, lower & number"
                    autoComplete="new-password"
                    value={password}
                    error={errors.password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((prev) => ({
                        ...prev,
                        password: undefined,
                        confirmPassword:
                          prev.confirmPassword && e.target.value === confirmPassword
                            ? undefined
                            : prev.confirmPassword,
                        general: undefined,
                      }));
                    }}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-8 inline-flex h-8 w-8 items-center justify-center text-mocha-light hover:text-mocha cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-mocha-light">
                  Use at least 8 characters with uppercase, lowercase letters, and
                  a number.
                </p>
              </div>

              <div className="relative">
                <TextInput
                  id="reg-confirm-password"
                  label="Confirm Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  disabled={submitting}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  error={errors.confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                      general: undefined,
                    }));
                  }}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((s) => !s)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute right-3 top-8 inline-flex h-8 w-8 items-center justify-center text-mocha-light hover:text-mocha cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="space-y-1 pt-1">
                <label className="flex items-start gap-2.5 text-xs text-mocha-light cursor-pointer">
                  <input
                    id="reg-terms"
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => {
                      setAcceptedTerms(e.target.checked);
                      setErrors((prev) => ({
                        ...prev,
                        terms: undefined,
                        general: undefined,
                      }));
                    }}
                    className="mt-0.5 h-4 w-4 rounded-sm border-mocha/30 accent-mocha"
                  />
                  <span>
                    I accept the{' '}
                    <Link
                      to="/terms-and-conditions"
                      className="font-semibold text-mocha underline hover:text-champagne"
                    >
                      Terms &amp; Conditions
                    </Link>{' '}
                    and{' '}
                    <Link
                      to="/privacy-policy"
                      className="font-semibold text-mocha underline hover:text-champagne"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.terms && (
                  <p role="alert" className="text-xs font-medium text-dusty-rose">
                    {errors.terms}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>
          )}

          <p className="mt-6 border-t border-brand-hairline pt-5 text-center text-xs text-mocha-light">
            Already have a customer account?{' '}
            <Link
              to={loginHref}
              className="font-semibold text-mocha underline hover:text-champagne"
            >
              Sign In
            </Link>
          </p>
        </div>
      </Container>
    </section>
  );
}
