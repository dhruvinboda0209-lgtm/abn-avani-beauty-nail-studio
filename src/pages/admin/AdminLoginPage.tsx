import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput } from '@/components/ui/FormFields';
import { LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AdminLoginPage() {
  useDocumentTitle('Admin Portal Login');

  const navigate = useNavigate();
  const {
    isBackendLive,
    backendStatusMessage,
    loading,
    isAuthenticated,
    isAdmin,
    signInAdmin,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <section className="py-16">
        <Container className="max-w-lg">
          <LoadingState
            title="Verifying Admin Session"
            description="Checking administrator permissions..."
          />
        </Container>
      </section>
    );
  }

  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Please enter your administrator email address.');
      return;
    }
    if (!password) {
      setError('Please enter your administrator password.');
      return;
    }
    setSubmitting(true);
    const result = await signInAdmin(email, password);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Authentication failed.');
      return;
    }

    navigate('/admin/dashboard', { replace: true });
  }

  return (
    <section className="py-8 sm:py-16">
      <Container className="max-w-lg">
        <div className="rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-9">
          <div className="flex flex-col items-center text-center">
            <BrandLogo size="md" />
            <Badge tone="gold" className="mt-4">
              <ShieldCheck className="h-3 w-3 text-champagne" />
              Authorised Personnel Only
            </Badge>
            <h1 className="mt-3 font-editorial text-[28px] font-semibold leading-tight text-mocha sm:text-3xl">
              ABN Admin Portal
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-mocha-light">
              Secure administrator login for managing products, pricing, stock,
              images, appointments, and customer orders. Public registration is
              disabled for admin access.
            </p>
          </div>

          {isAuthenticated && !isAdmin && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3.5 text-xs font-medium text-mocha"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You are currently signed in with a customer account. Customer
                accounts cannot access the Admin Dashboard.
              </span>
            </div>
          )}

          {!isBackendLive && !error && (
            <div className="mt-6 flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-4 text-xs text-mocha">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
              <p className="leading-relaxed">
                <strong>Backend Disconnected:</strong>{' '}
                {backendStatusMessage ||
                  'Configure MONGODB_URI & JWT_SECRET in server/.env, create your admin via npm run setup:admin, and run npm run server:dev.'}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs font-medium text-mocha"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <TextInput
              id="admin-email"
              label="Administrator Email"
              type="email"
              required
              autoComplete="email"
              disabled={submitting}
              placeholder="admin@avanibeauty.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <div className="relative">
              <TextInput
                id="admin-password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                disabled={submitting}
                placeholder="Enter administrator password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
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

            <div className="flex justify-end">
              <Link
                to="/forgot-password?portal=admin"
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
              <Lock className="h-4 w-4" />
              {submitting ? 'Verifying Admin Role...' : 'Sign In to Admin Portal'}
            </Button>
          </form>
        </div>
      </Container>
    </section>
  );
}
