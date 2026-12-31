import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/FormFields';
import { EmptyState } from '@/components/ui/StateViews';
import type { AdminCustomerRecord } from '@/context/studioStore';
import {
  formatInrPrice,
  isValidPersonName,
  isValidPhoneNumber,
  validatePasswordStrength,
} from '@/lib/validation';
import type { ProductOrder, Profile } from '@/types';

export function AdminCustomersPanel({
  customers,
  orders,
  onToggleStatus,
}: {
  customers: AdminCustomerRecord[];
  orders: ProductOrder[];
  onToggleStatus: (
    customerId: string,
    isActive: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const customerProfiles = useMemo(
    () => customers.filter((c) => c.role === 'customer'),
    [customers]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customerProfiles;
    return customerProfiles.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.phone ?? '').includes(q)
    );
  }, [customerProfiles, searchQuery]);

  const customersWithOrders = useMemo(() => {
    const userIds = new Set(orders.map((o) => o.user_id).filter(Boolean));
    return customerProfiles.filter((c) => userIds.has(c.id)).length;
  }, [customerProfiles, orders]);

  async function handleToggle(customer: AdminCustomerRecord) {
    setFeedback(null);
    const nextActive = customer.is_active === false;
    const res = await onToggleStatus(customer.id, nextActive);
    if (!res.ok) {
      setFeedback(res.error ?? 'Could not update customer status.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
            Registered Customers
          </p>
          <p className="mt-1.5 font-editorial text-3xl font-semibold text-mocha">
            {customerProfiles.length}
          </p>
        </div>
        <div className="rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
            Customers With Orders
          </p>
          <p className="mt-1.5 font-editorial text-3xl font-semibold text-mocha">
            {customersWithOrders}
          </p>
        </div>
        <div className="rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
            Active Accounts
          </p>
          <p className="mt-1.5 font-editorial text-3xl font-semibold text-mocha">
            {customerProfiles.filter((c) => c.is_active !== false).length}
          </p>
        </div>
      </div>

      <div className="rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-mocha-light" />
          <input
            type="search"
            aria-label="Search customers by name, email, or mobile number"
            placeholder="Search by customer name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-11 w-full rounded-sm border border-mocha/20 bg-white pl-9 pr-3 text-sm text-mocha focus:border-mocha focus:outline-none"
          />
        </div>
        {feedback && (
          <p role="alert" className="mt-3 text-xs font-medium text-dusty-rose">
            {feedback}
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Customers Found"
          description="Registered ABN customer profiles will appear here once customers sign up."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((customer) => {
            const custOrders = orders.filter((o) => o.user_id === customer.id);
            const totalSpend = custOrders
              .filter((o) => o.status !== 'Cancelled')
              .reduce((sum, o) => sum + (o.total_amount ?? 0), 0);
            const isActive = customer.is_active !== false;
            const isExpanded = expandedCustomerId === customer.id;

            return (
              <article
                key={customer.id}
                className="space-y-3 rounded-sm border border-brand-hairline bg-white p-5 shadow-soft"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isActive ? 'gold' : 'rose'}>
                        {isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                      <span className="text-[11px] text-mocha-light">
                        Joined{' '}
                        {new Date(customer.created_at).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-semibold text-mocha">
                      {customer.full_name}
                    </h3>
                    <p className="text-xs text-mocha-light">
                      {customer.email || 'No email on profile'} &bull;{' '}
                      {customer.phone || 'No mobile number'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-left sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                        Orders ({custOrders.length})
                      </p>
                      <p className="font-editorial text-xl font-semibold text-mocha">
                        {formatInrPrice(totalSpend, '₹0')}
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setExpandedCustomerId(isExpanded ? null : customer.id)
                      }
                    >
                      {isExpanded ? 'Hide History' : 'Order History'}
                    </Button>

                    <Button
                      variant={isActive ? 'ghost' : 'primary'}
                      size="sm"
                      onClick={() => void handleToggle(customer)}
                    >
                      {isActive ? (
                        <>
                          <UserX className="h-3.5 w-3.5 text-dusty-rose" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="space-y-2 border-t border-brand-hairline pt-3 text-xs">
                    {custOrders.length === 0 ? (
                      <p className="text-mocha-light">
                        No website orders recorded for this customer yet.
                      </p>
                    ) : (
                      custOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-ivory/70 px-3 py-2"
                        >
                          <span>
                            <strong className="font-mono">
                              {ord.order_reference}
                            </strong>{' '}
                            &bull;{' '}
                            {new Date(ord.created_at).toLocaleDateString('en-IN')}
                          </span>
                          <div className="flex items-center gap-2">
                            <Badge tone="ivory">{ord.status}</Badge>
                            <strong className="text-mocha">
                              {formatInrPrice(ord.total_amount, 'Quote')}
                            </strong>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminProfileSection({
  profile,
  email,
  onSaveProfile,
}: {
  profile: Profile | null;
  email: string;
  onSaveProfile: (input: {
    full_name: string;
    phone: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    if (!isValidPersonName(fullName)) {
      setStatus({ type: 'error', text: 'Please enter a valid display name.' });
      return;
    }
    if (!isValidPhoneNumber(phone)) {
      setStatus({
        type: 'error',
        text: 'Please enter a valid 10–15 digit phone number.',
      });
      return;
    }

    setSaving(true);
    const res = await onSaveProfile({ full_name: fullName, phone });
    setSaving(false);

    setStatus(
      res.ok
        ? { type: 'success', text: 'Administrator profile updated.' }
        : { type: 'error', text: res.error ?? 'Could not save profile.' }
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl space-y-5 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-7"
    >
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-champagne" />
        <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
          Administrator Profile
        </h2>
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-sm border p-3 text-xs font-medium ${
            status.type === 'success'
              ? 'border-champagne bg-champagne-soft/45 text-mocha'
              : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-champagne" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <TextInput
        id="admin-profile-email"
        label="Administrator Email"
        value={email}
        disabled
      />
      <TextInput
        id="admin-profile-name"
        label="Display Name"
        required
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
      />
      <TextInput
        id="admin-profile-phone"
        label="Contact Mobile Number"
        type="tel"
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />

      <Button type="submit" variant="primary" size="md" disabled={saving}>
        {saving ? 'Saving...' : 'Save Admin Profile'}
      </Button>
    </form>
  );
}

export function AdminChangePasswordSection({
  onChangePassword,
}: {
  onChangePassword: (input: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    if (!currentPassword) {
      setStatus({ type: 'error', text: 'Please enter your current password.' });
      return;
    }
    const check = validatePasswordStrength(newPassword);
    if (!check.valid) {
      setStatus({ type: 'error', text: check.reason ?? 'Weak password.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setSaving(true);
    const res = await onChangePassword({ currentPassword, newPassword });
    setSaving(false);

    if (!res.ok) {
      setStatus({
        type: 'error',
        text: res.error ?? 'Could not change administrator password.',
      });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatus({
      type: 'success',
      text: 'Administrator password updated cleanly in MongoDB.',
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="max-w-xl space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-7"
    >
      <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
        Change Administrator Password
      </h2>
      <p className="text-xs leading-relaxed text-mocha-light">
        Passwords are hashed with bcrypt before storage and verified against your
        current password.
      </p>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-sm border p-3 text-xs font-medium ${
            status.type === 'success'
              ? 'border-champagne bg-champagne-soft/45 text-mocha'
              : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-champagne" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <TextInput
        id="admin-cp-current"
        label="Current Password"
        type={showPw ? 'text' : 'password'}
        required
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />

      <div className="relative">
        <TextInput
          id="admin-cp-new"
          label="New Password"
          type={showPw ? 'text' : 'password'}
          required
          placeholder="Min 8 chars, upper, lower & number"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="pr-11"
        />
        <button
          type="button"
          onClick={() => setShowPw((s) => !s)}
          aria-label={showPw ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-8 inline-flex h-8 w-8 items-center justify-center text-mocha-light hover:text-mocha cursor-pointer"
        >
          {showPw ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      <TextInput
        id="admin-cp-confirm"
        label="Confirm New Password"
        type={showPw ? 'text' : 'password'}
        required
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />

      <Button type="submit" variant="primary" size="md" disabled={saving}>
        <Lock className="h-4 w-4" />
        {saving ? 'Updating Password...' : 'Update Admin Password'}
      </Button>
    </form>
  );
}
