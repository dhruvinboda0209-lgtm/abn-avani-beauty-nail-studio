import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthBrandHeader } from '@/components/auth/AuthBrandHeader';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput } from '@/components/ui/FormFields';
import { useAuth } from '@/context/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isValidEmail } from '@/lib/validation';

export function ForgotPasswordPage() {
  useDocumentTitle('Reset Your Password');

  const backPath = '/login';

  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cooldown > 0) return;
    setError(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setSubmitting(true);
    const res = await sendPasswordReset(email, '/reset-password');
    setSubmitting(false);

    if (!res.ok) {
      setError(
        res.error ??
          'Unable to send the password recovery email right now. Please try again.'
      );
      return;
    }

    setSent(true);
    setCooldown(60);
  }

  return (
    <section className="py-8 sm:py-16">
      <Container className="max-w-lg">
        <div className="abn-scale-soft rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-9">
          <AuthBrandHeader />

          <div className="mt-4 text-center">
            <h1 className="font-editorial text-[28px] font-semibold leading-tight text-mocha sm:text-3xl">
              Reset Your Password
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-mocha-light">
              Enter your registered email address and we will send you a
              time-limited, single-use password recovery link.
            </p>
          </div>

          {sent ? (
            <div
              role="status"
              className="abn-scale-soft mt-6 space-y-4 rounded-sm border border-champagne bg-champagne-soft/40 p-5 text-center"
            >
              <CheckCircle2 className="mx-auto h-7 w-7 text-champagne" />
              <p className="text-sm leading-relaxed text-mocha">
                If an account exists for <strong>{email}</strong>, a
                time-limited password recovery link has been dispatched. Please
                check your inbox and spam folder.
              </p>
              {cooldown > 0 && (
                <p className="text-xs text-mocha-light">
                  Resend available in {cooldown}s
                </p>
              )}
            </div>
          ) : (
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
                id="reset-email"
                label="Registered Email Address"
                type="email"
                required
                autoComplete="email"
                disabled={submitting}
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting || cooldown > 0}
                className="w-full"
              >
                <Mail className="h-4 w-4" />
                {submitting ? 'Sending Link...' : 'Send Reset Link'}
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-brand-hairline pt-4 text-center">
            <Link
              to={backPath}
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
