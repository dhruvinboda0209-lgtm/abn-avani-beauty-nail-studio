import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthBrandHeader } from '@/components/auth/AuthBrandHeader';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput } from '@/components/ui/FormFields';
import { LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { validatePasswordStrength } from '@/lib/validation';

interface TokenValidationRecord {
  token: string;
  ok: boolean;
  error?: string;
}

export function ResetPasswordPage() {
  useDocumentTitle('Set New Password');

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get('token')?.trim() ?? '';

  const { validateResetToken, resetPasswordWithToken } = useAuth();

  const [validationRecord, setValidationRecord] =
    useState<TokenValidationRecord | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!resetToken) return;
    let active = true;

    void validateResetToken(resetToken).then((res) => {
      if (!active) return;
      setValidationRecord({
        token: resetToken,
        ok: res.ok,
        error: res.ok
          ? undefined
          : res.error ??
            'This password reset link is invalid, expired, or has already been used.',
      });
    });

    return () => {
      active = false;
    };
  }, [resetToken, validateResetToken]);

  useEffect(() => {
    if (!updated) return;
    const timer = window.setTimeout(() => {
      navigate('/login?reset=success', { replace: true });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [navigate, updated]);

  const tokenState: 'checking' | 'valid' | 'invalid' = !resetToken
    ? 'invalid'
    : validationRecord?.token !== resetToken
      ? 'checking'
      : validationRecord.ok
        ? 'valid'
        : 'invalid';

  const tokenError = !resetToken
    ? 'Missing password recovery link. Please request a fresh reset link.'
    : validationRecord?.token === resetToken
      ? validationRecord.error ?? null
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      setSubmitError(check.reason ?? 'Weak password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const res = await resetPasswordWithToken(resetToken, newPassword);
    setSubmitting(false);

    if (!res.ok) {
      const msg = res.error ?? 'Could not reset password.';
      setSubmitError(msg);
      if (/invalid|expired/i.test(msg)) {
        setValidationRecord({ token: resetToken, ok: false, error: msg });
      }
      return;
    }

    setUpdated(true);
  }

  return (
    <section className="py-8 sm:py-16">
      <Container className="max-w-lg">
        <div className="abn-scale-soft rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-9">
          <AuthBrandHeader />

          <div className="mt-4 text-center">
            <h1 className="font-editorial text-[28px] font-semibold leading-tight text-mocha sm:text-3xl">
              Set a New Password
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-mocha-light">
              Choose a strong password for your ABN account.
            </p>
          </div>

          {tokenState === 'checking' && (
            <div className="mt-6">
              <LoadingState
                title="Verifying Recovery Link"
                description="Checking your single-use password reset token..."
              />
            </div>
          )}

          {tokenState === 'invalid' && !updated && (
            <div
              role="alert"
              className="mt-6 space-y-4 rounded-sm border border-dusty-rose bg-dusty-rose-soft/55 p-5 text-center"
            >
              <AlertCircle className="mx-auto h-7 w-7 text-mocha" />
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-mocha">
                  Recovery Link Invalid or Expired
                </p>
                <p className="text-xs leading-relaxed text-mocha-light">
                  {tokenError ||
                    'This password reset link is invalid, expired, or has already been used.'}
                </p>
              </div>
              <Link
                to="/forgot-password"
                className="inline-flex min-h-11 items-center justify-center rounded-sm bg-mocha px-6 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-white hover:bg-mocha-dark"
              >
                Request New Reset Link
              </Link>
            </div>
          )}

          {updated && (
            <div
              role="status"
              className="abn-scale-soft mt-6 space-y-4 rounded-sm border border-champagne bg-champagne-soft/40 p-6 text-center"
            >
              <CheckCircle2 className="abn-pop-subtle mx-auto h-8 w-8 text-champagne" />
              <p className="text-sm font-medium text-mocha">
                Your password has been updated successfully. Redirecting to
                login...
              </p>
              <Link
                to="/login?reset=success"
                className="inline-flex min-h-11 items-center justify-center rounded-sm bg-mocha px-6 py-2.5 text-[13px] font-medium uppercase tracking-[0.1em] text-white hover:bg-mocha-dark"
              >
                Sign In Now
              </Link>
            </div>
          )}

          {tokenState === 'valid' && !updated && (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="abn-alert-enter flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs font-medium text-mocha"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="relative">
                <TextInput
                  id="new-pw"
                  label="New Password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder="Min 8 chars, upper, lower & number"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (submitError) setSubmitError(null);
                  }}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-8 inline-flex h-8 w-8 items-center justify-center text-mocha-light transition-[color,transform] duration-150 hover:text-mocha active:scale-90 cursor-pointer"
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <TextInput
                id="confirm-new-pw"
                label="Confirm New Password"
                type={showPw ? 'text' : 'password'}
                required
                autoComplete="new-password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                <Lock className="h-4 w-4" />
                {submitting ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-brand-hairline pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-mocha-light hover:text-mocha"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
