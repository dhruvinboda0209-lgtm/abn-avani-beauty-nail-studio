import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { OrderBillSummaryCard } from '@/components/orders/OrderBillSummaryCard';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput, TextareaField } from '@/components/ui/FormFields';
import { SafeImage } from '@/components/ui/SafeImage';
import { EmptyState, LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useCart } from '@/context/cartStore';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ORDER_TIMELINE_STAGES } from '@/lib/constants';
import { openRazorpayCheckoutModal } from '@/lib/razorpay';
import { formatInrPrice, validatePasswordStrength } from '@/lib/validation';
import {
  computeCartItemLineTotal,
  formatCustomisationSummary,
  getPaymentBadgeTone,
} from '@/services/orderService';

type AccountTab =
  | 'orders'
  | 'appointments'
  | 'profile'
  | 'addresses'
  | 'cart'
  | 'settings';

const VALID_ACCOUNT_TABS: readonly AccountTab[] = [
  'orders',
  'appointments',
  'profile',
  'addresses',
  'cart',
  'settings',
];

function MyOrdersSection({
  orders,
}: {
  orders: ReturnType<typeof useAuth>['customerOrders'];
}) {
  const {
    createRazorpayOrder,
    verifyRazorpayPayment,
    reportRazorpayFailure,
    selectOrderCodPayment,
  } = useStudioData();
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [orderNoticeById, setOrderNoticeById] = useState<
    Record<string, { type: 'success' | 'error'; text: string }>
  >({});

  async function handlePayOnlineExisting(orderId: string) {
    setPayingOrderId(orderId);
    setOrderNoticeById((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });

    const createRes = await createRazorpayOrder({ existingOrderId: orderId });
    if (!createRes.ok || !createRes.razorpayOrderId || !createRes.keyId) {
      setPayingOrderId(null);
      setOrderNoticeById((prev) => ({
        ...prev,
        [orderId]: {
          type: 'error',
          text: createRes.error ?? 'Could not initiate online payment.',
        },
      }));
      return;
    }

    const rzpOrderId = createRes.razorpayOrderId;
    const modal = await openRazorpayCheckoutModal({
      options: {
        key: createRes.keyId,
        amount: createRes.amountPaise ?? 0,
        currency: createRes.currency ?? 'INR',
        name: 'ABN – Avani Beauty and Nail Studio',
        description: `Order Payment`,
        order_id: rzpOrderId,
        prefill: createRes.prefill,
        handler: async (rzpRes) => {
          const v = await verifyRazorpayPayment(rzpRes);
          setPayingOrderId(null);
          setOrderNoticeById((prev) => ({
            ...prev,
            [orderId]: v.ok
              ? {
                  type: 'success',
                  text: 'Online payment verified and updated.',
                }
              : {
                  type: 'error',
                  text: v.error ?? 'Payment verification failed.',
                },
          }));
        },
        modal: {
          ondismiss: () => {
            setPayingOrderId(null);
            void reportRazorpayFailure({
              razorpay_order_id: rzpOrderId,
              reason: 'Customer cancelled payment from My Orders.',
              cancelled: true,
            });
            setOrderNoticeById((prev) => ({
              ...prev,
              [orderId]: {
                type: 'error',
                text: 'Payment cancelled. You can retry online payment anytime.',
              },
            }));
          },
        },
      },
      onFailure: (failure) => {
        setPayingOrderId(null);
        const reason =
          failure?.error?.description ||
          failure?.error?.reason ||
          'Payment failed.';
        void reportRazorpayFailure({
          razorpay_order_id: rzpOrderId,
          reason,
          cancelled: false,
        });
        setOrderNoticeById((prev) => ({
          ...prev,
          [orderId]: { type: 'error', text: reason },
        }));
      },
    });

    if (!modal.opened) {
      setPayingOrderId(null);
      setOrderNoticeById((prev) => ({
        ...prev,
        [orderId]: {
          type: 'error',
          text: modal.error ?? 'Could not open Razorpay Checkout.',
        },
      }));
    }
  }

  async function handleSelectCod(orderId: string) {
    setPayingOrderId(orderId);
    const res = await selectOrderCodPayment(orderId);
    setPayingOrderId(null);
    setOrderNoticeById((prev) => ({
      ...prev,
      [orderId]: res.ok
        ? { type: 'success', text: 'Cash on Delivery selected cleanly.' }
        : { type: 'error', text: res.error ?? 'Could not select COD.' },
    }));
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        title="No Website Orders Yet"
        description="Once you place an order for Press-On Nails or Traditional Mobile Covers, your order summary and live status tracking will appear here."
        action={
          <>
            <LinkButton to="/press-on-nails" variant="primary" size="sm">
              Explore Press-On Nails
            </LinkButton>
            <LinkButton to="/mobile-covers" variant="outline" size="sm">
              Explore Mobile Covers
            </LinkButton>
          </>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {orders.map((order) => {
        const isCancelled = order.status === 'Cancelled';
        const activeStepIdx = ORDER_TIMELINE_STAGES.findIndex(
          (stage) => stage.status === order.status
        );
        const canCompletePayment =
          !isCancelled &&
          !order.awaiting_price_confirmation &&
          order.total_amount !== null &&
          order.total_amount > 0 &&
          !['Paid', 'COD Collected', 'Refunded'].includes(order.payment_status);
        const orderNotice = orderNoticeById[order.id];

        return (
          <article
            key={order.id}
            className="abn-card-lift space-y-5 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-6"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-brand-hairline pb-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-mocha">
                    {order.order_reference}
                  </span>
                  <Badge tone={isCancelled ? 'neutral' : 'gold'}>
                    {order.status}
                  </Badge>
                  <Badge tone={getPaymentBadgeTone(order.payment_status)}>
                    {order.payment_method} &bull; {order.payment_status}
                  </Badge>
                  {order.accepted_at && !isCancelled && (
                    <Badge tone="mocha">Order Confirmed</Badge>
                  )}
                </div>
                <p className="text-xs text-mocha-light">
                  Ordered on{' '}
                  {new Date(order.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Total Bill Amount
                </p>
                <p className="text-lg font-semibold text-mocha">
                  {order.awaiting_price_confirmation
                    ? 'Awaiting Price Confirmation'
                    : formatInrPrice(order.total_amount, 'Awaiting Confirmation')}
                </p>
              </div>
            </div>

            <OrderBillSummaryCard
              compact
              title="Order Bill & Payment"
              items={order.items.map((it) => ({
                id: it.id,
                name: it.product_name,
                quantity: it.quantity,
                unitPrice: it.unit_price,
                lineTotal: it.line_total,
              }))}
              awaitingPriceConfirmation={Boolean(
                order.awaiting_price_confirmation
              )}
              subtotalAmount={order.subtotal_amount ?? order.total_amount}
              discountAmount={order.discount_amount ?? 0}
              additionalCharges={order.additional_charges ?? 0}
              deliveryCharge={order.delivery_charge ?? 0}
              totalAmount={order.total_amount}
              paymentMethod={order.payment_method}
              paymentStatus={order.payment_status}
              transactionRef={order.payment_transaction_ref}
              paymentFailureReason={order.payment_failure_reason}
            />

            {orderNotice && (
              <div
                role="status"
                className={`rounded-sm border p-3 text-xs font-medium ${
                  orderNotice.type === 'success'
                    ? 'border-champagne bg-champagne-soft/50 text-mocha'
                    : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
                }`}
              >
                {orderNotice.text}
              </div>
            )}

            {canCompletePayment && (
              <div className="flex flex-wrap items-center gap-3 rounded-sm border border-gold-hairline bg-ivory p-3.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-mocha">
                  <ShieldCheck className="h-4 w-4 text-champagne" />
                  Complete payment ({formatInrPrice(order.total_amount)}):
                </span>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={payingOrderId === order.id}
                  onClick={() => void handlePayOnlineExisting(order.id)}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {payingOrderId === order.id
                    ? 'Opening Razorpay...'
                    : order.payment_status === 'Failed'
                      ? 'Retry Online Payment'
                      : 'Pay Online via Razorpay'}
                </Button>
                {order.payment_method !== 'COD' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={payingOrderId === order.id}
                    onClick={() => void handleSelectCod(order.id)}
                  >
                    <Banknote className="h-3.5 w-3.5" />
                    Select Cash on Delivery
                  </Button>
                )}
              </div>
            )}

            {/* Delivery Schedule & Courier Tracking Card */}
            {!isCancelled &&
              (order.estimated_dispatch_date ||
                order.expected_delivery_date ||
                order.courier_name ||
                order.tracking_number ||
                order.delivery_notes) && (
                <div className="grid grid-cols-1 gap-3 rounded-sm border border-gold-hairline bg-ivory-warm p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  {order.estimated_dispatch_date && (
                    <div>
                      <p className="font-semibold uppercase tracking-[0.12em] text-champagne">
                        Est. Dispatch Date
                      </p>
                      <p className="mt-0.5 font-semibold text-mocha">
                        {order.estimated_dispatch_date}
                      </p>
                    </div>
                  )}
                  {order.expected_delivery_date && (
                    <div>
                      <p className="font-semibold uppercase tracking-[0.12em] text-champagne">
                        Expected Delivery
                      </p>
                      <p className="mt-0.5 font-semibold text-mocha">
                        {order.expected_delivery_date}
                      </p>
                    </div>
                  )}
                  {order.courier_name && (
                    <div>
                      <p className="font-semibold uppercase tracking-[0.12em] text-champagne">
                        Courier Partner
                      </p>
                      <p className="mt-0.5 font-semibold text-mocha">
                        {order.courier_name}
                      </p>
                    </div>
                  )}
                  {order.tracking_number && (
                    <div>
                      <p className="font-semibold uppercase tracking-[0.12em] text-champagne">
                        Tracking Number
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-mocha break-all">
                        {order.tracking_number}
                      </p>
                    </div>
                  )}
                  {order.delivery_notes && (
                    <div className="sm:col-span-2 lg:col-span-4">
                      <p className="font-semibold uppercase tracking-[0.12em] text-champagne">
                        Delivery Instructions
                      </p>
                      <p className="mt-0.5 text-mocha">{order.delivery_notes}</p>
                    </div>
                  )}
                </div>
              )}

            {/* 7-Stage Visual Order Progress Timeline */}
            {!isCancelled ? (
              <div aria-label="Order tracking progress" className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Order Tracking Timeline
                </p>
                <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
                  {ORDER_TIMELINE_STAGES.map((stage, idx) => {
                    const isCompleted = activeStepIdx > idx || (activeStepIdx === ORDER_TIMELINE_STAGES.length - 1 && idx === activeStepIdx);
                    const isCurrent = activeStepIdx === idx && !isCompleted;
                    return (
                      <li
                        key={stage.status}
                        className={`flex items-center gap-2 rounded-sm border px-3 py-2 text-xs transition-colors lg:flex-col lg:items-center lg:text-center ${
                          isCompleted
                            ? 'border-mocha bg-mocha text-white'
                            : isCurrent
                              ? 'border-champagne bg-champagne-soft/65 font-semibold text-mocha ring-1 ring-champagne'
                              : 'border-brand-hairline bg-ivory/60 text-mocha-light'
                        }`}
                      >
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            isCompleted
                              ? 'bg-champagne text-white'
                              : isCurrent
                                ? 'bg-mocha text-white'
                                : 'bg-white text-mocha-light ring-1 ring-mocha/20'
                          }`}
                        >
                          {isCompleted ? '✓' : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium leading-tight">
                            {stage.label}
                          </p>
                          <p
                            className={`text-[10px] ${
                              isCompleted
                                ? 'text-champagne-soft'
                                : isCurrent
                                  ? 'text-mocha'
                                  : 'text-mocha-light/80'
                            }`}
                          >
                            {isCompleted
                              ? 'Completed'
                              : isCurrent
                                ? 'Current Stage'
                                : 'Pending'}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : (
              <div className="rounded-sm border border-dusty-rose bg-dusty-rose-soft/50 p-3 text-xs text-mocha">
                Status: <strong>Cancelled</strong>
                {order.admin_notes ? ` — ${order.admin_notes}` : ''}
              </div>
            )}

            {/* Order Items */}
            <div className="space-y-3">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-sm border border-brand-hairline bg-ivory/50 p-4 sm:flex-row sm:items-center"
                >
                  <SafeImage
                    src={item.product_image}
                    fallbackCategory={
                      item.product_category === 'Mobile Covers'
                        ? 'cover'
                        : 'nail'
                    }
                    alt={item.product_name}
                    className="h-16 w-16 shrink-0 rounded-sm border border-brand-hairline object-cover"
                  />
                  <div className="flex-1 space-y-1 text-xs">
                    <p className="text-sm font-semibold text-mocha">
                      {item.product_name} &times; {item.quantity}
                    </p>
                    <p className="text-mocha-light">
                      {formatCustomisationSummary(item.customisation).join(' • ')}
                    </p>
                  </div>
                  <div className="text-left text-xs sm:text-right">
                    <p className="text-mocha-light">
                      Unit: {formatInrPrice(item.unit_price, 'Quote')}
                    </p>
                    <p className="font-semibold text-mocha">
                      Total: {formatInrPrice(item.line_total, 'Quote')}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-brand-hairline pt-3 text-xs text-mocha-light">
              Delivery Address:{' '}
              <strong className="text-mocha">
                {order.delivery_address}, {order.city} – {order.pincode}
              </strong>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function CustomerDashboardPage() {
  useDocumentTitle('My Account');

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const accessDeniedNotice = searchParams.get('notice') === 'admin-denied';
  const activeTab: AccountTab = VALID_ACCOUNT_TABS.includes(rawTab as AccountTab)
    ? (rawTab as AccountTab)
    : 'orders';

  const {
    loading,
    isAuthenticated,
    isAdmin,
    user,
    profile,
    addresses,
    customerOrders,
    customerAppointments,
    updateProfile,
    saveAddress,
    deleteAddress,
    updatePassword,
    signOut,
  } = useAuth();
  const { items: cartItems, cartTotal } = useCart();

  function setActiveTab(tab: AccountTab) {
    setSearchParams({ tab }, { replace: true });
  }

  if (loading) {
    return (
      <section className="py-16">
        <Container className="max-w-3xl">
          <LoadingState
            title="Loading Your Account"
            description="Verifying your ABN customer session..."
          />
        </Container>
      </section>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login?redirect=/account" replace />;
  }

  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <section className="py-7 sm:py-12">
      <Container className="space-y-6 sm:space-y-8">
        {accessDeniedNotice && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-4 text-xs font-medium text-mocha"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Access denied: the Admin Dashboard is restricted to authorised ABN
              administrators only.
            </span>
          </div>
        )}

        <div className="flex flex-col justify-between gap-4 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1">
            <Badge tone="gold">Customer Dashboard</Badge>
            <h1 className="font-editorial text-[26px] font-semibold leading-tight text-mocha sm:text-3xl">
              Welcome, {profile?.full_name ?? 'Valued Guest'}
            </h1>
            <p className="break-all text-xs text-mocha-light">{user.email}</p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void signOut()}
            className="w-full sm:w-auto"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Customer dashboard sections"
          className="flex flex-wrap gap-2 border-b border-brand-hairline pb-3"
        >
          {(
            [
              {
                id: 'orders',
                label: `My Orders (${customerOrders.length})`,
                icon: Package,
              },
              {
                id: 'appointments',
                label: `My Appointments (${customerAppointments.length})`,
                icon: Calendar,
              },
              { id: 'profile', label: 'My Profile', icon: User },
              {
                id: 'addresses',
                label: `My Addresses (${addresses.length})`,
                icon: MapPin,
              },
              {
                id: 'cart',
                label: `My Cart (${cartItems.reduce((s, i) => s + i.quantity, 0)})`,
                icon: ShoppingBag,
              },
              { id: 'settings', label: 'Account Settings', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors sm:px-4 sm:text-xs sm:tracking-[0.1em] cursor-pointer ${
                  selected
                    ? 'border-mocha bg-mocha text-white shadow-soft'
                    : 'border-mocha/20 bg-white text-mocha hover:border-mocha'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div key={activeTab} className="abn-fade-in">
          {activeTab === 'orders' && <MyOrdersSection orders={customerOrders} />}

          {activeTab === 'appointments' && (
            <MyAppointmentsSection appointments={customerAppointments} />
          )}

          {activeTab === 'profile' && (
            <MyProfileSection
              email={user.email ?? ''}
              initialName={profile?.full_name ?? ''}
              initialPhone={profile?.phone ?? ''}
              onSave={updateProfile}
            />
          )}

          {activeTab === 'addresses' && (
            <MyAddressesSection
              addresses={addresses}
              onSave={saveAddress}
              onDelete={deleteAddress}
            />
          )}

          {activeTab === 'cart' && (
            <div className="space-y-4">
              {cartItems.length === 0 ? (
                <EmptyState
                  title="Your Cart Is Empty"
                  description="Browse our Press-On Nails and Traditional Mobile Covers to add customised items."
                  action={
                    <>
                      <LinkButton to="/mobile-covers" variant="primary" size="sm">
                        Mobile Covers
                      </LinkButton>
                      <LinkButton to="/press-on-nails" variant="outline" size="sm">
                        Press-On Nails
                      </LinkButton>
                    </>
                  }
                />
              ) : (
                <div className="space-y-4 rounded-sm border border-brand-hairline bg-white p-6 shadow-soft">
                  {cartItems.map((item) => (
                    <div
                      key={item.cartItemId}
                      className="flex flex-col justify-between gap-4 border-b border-brand-hairline pb-4 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-4">
                        <SafeImage
                          src={item.productImage}
                          fallbackCategory={
                            item.productCategory === 'Mobile Covers'
                              ? 'cover'
                              : 'nail'
                          }
                          alt={item.productName}
                          className="h-16 w-16 rounded-sm border border-brand-hairline object-cover"
                        />
                        <div className="space-y-1 text-xs">
                          <p className="text-sm font-semibold text-mocha">
                            {item.productName} &times; {item.quantity}
                          </p>
                          <p className="text-mocha-light">
                            {formatCustomisationSummary(item.customisation).join(' • ')}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-mocha">
                        {formatInrPrice(
                          computeCartItemLineTotal(item),
                          'Price on Enquiry'
                        )}
                      </p>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <p className="text-base font-semibold text-mocha">
                      Cart Total:{' '}
                      {formatInrPrice(cartTotal, 'Calculated on Quote')}
                    </p>
                    <div className="flex gap-3">
                      <LinkButton to="/cart" variant="outline" size="sm">
                        Edit Cart
                      </LinkButton>
                      <LinkButton to="/checkout" variant="primary" size="sm">
                        Proceed to Checkout
                      </LinkButton>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <AccountSettingsSection
              onChangePassword={updatePassword}
              onLogout={signOut}
            />
          )}
        </div>
      </Container>
    </section>
  );
}

/* ============================================================================
 * 2. MY PROFILE SECTION
 * ========================================================================== */
function MyProfileSection({
  email,
  initialName,
  initialPhone,
  onSave,
}: {
  email: string;
  initialName: string;
  initialPhone: string;
  onSave: (input: {
    full_name: string;
    phone: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [status, setStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    setSaving(true);
    const res = await onSave({ full_name: fullName, phone });
    setSaving(false);
    if (!res.ok) {
      setStatus({
        type: 'error',
        text: res.error ?? 'Could not save profile.',
      });
      return;
    }
    setStatus({ type: 'success', text: 'Profile updated successfully.' });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl space-y-4 rounded-sm border border-gold-hairline bg-white p-6 shadow-soft"
    >
      <h2 className="font-editorial text-2xl font-semibold text-mocha">
        Personal Profile
      </h2>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-sm border p-3 text-xs font-medium ${
            status.type === 'success'
              ? 'border-champagne bg-champagne-soft/40 text-mocha'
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
        id="profile-email"
        label="Email Address"
        value={email}
        readOnly
        disabled
        hint="Email address is registered to your ABN customer account."
      />

      <TextInput
        id="profile-name"
        label="Full Name"
        required
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
      />

      <TextInput
        id="profile-phone"
        label="Mobile Number"
        type="tel"
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />

      <Button type="submit" variant="primary" size="md" disabled={saving}>
        {saving ? 'Saving...' : 'Save Profile Changes'}
      </Button>
    </form>
  );
}

/* ============================================================================
 * 3. MY ADDRESSES SECTION
 * ========================================================================== */
function MyAddressesSection({
  addresses,
  onSave,
  onDelete,
}: {
  addresses: ReturnType<typeof useAuth>['addresses'];
  onSave: ReturnType<typeof useAuth>['saveAddress'];
  onDelete: ReturnType<typeof useAuth>['deleteAddress'];
}) {
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    const res = await onSave({
      label,
      recipient_name: recipientName,
      phone,
      address_line: addressLine,
      city,
      pincode,
      is_default: isDefault,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not save address.');
      return;
    }

    setRecipientName('');
    setPhone('');
    setAddressLine('');
    setCity('');
    setPincode('');
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-sm border border-gold-hairline bg-white p-6 shadow-soft lg:col-span-5"
      >
        <h2 className="font-editorial text-2xl font-semibold text-mocha">
          Add Delivery Address
        </h2>

        {error && (
          <p role="alert" className="text-xs font-medium text-dusty-rose">
            {error}
          </p>
        )}

        <TextInput
          id="addr-label"
          label="Address Label"
          placeholder="Home, Studio, Work"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <TextInput
          id="addr-recipient"
          label="Recipient Name"
          required
          value={recipientName}
          onChange={(e) => setRecipientName(e.target.value)}
        />
        <TextInput
          id="addr-phone"
          label="Mobile Number"
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <TextareaField
          id="addr-line"
          label="Street Address"
          required
          value={addressLine}
          onChange={(e) => setAddressLine(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextInput
            id="addr-city"
            label="City"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <TextInput
            id="addr-pin"
            label="Pincode"
            required
            maxLength={6}
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-mocha">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 accent-mocha"
          />
          Set as default delivery address
        </label>
        <Button type="submit" variant="primary" size="md" disabled={saving}>
          <Plus className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Address'}
        </Button>
      </form>

      <div className="space-y-4 lg:col-span-7">
        {addresses.length === 0 ? (
          <EmptyState
            title="No Saved Addresses"
            description="Add a delivery address for faster checkout on future Press-On Nails and Mobile Cover orders."
          />
        ) : (
          addresses.map((addr) => (
            <article
              key={addr.id}
              className="flex flex-col justify-between gap-3 rounded-sm border border-brand-hairline bg-white p-5 shadow-soft sm:flex-row sm:items-center"
            >
              <div className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <Badge tone="gold">{addr.label}</Badge>
                  {addr.is_default && <Badge tone="mocha">Default</Badge>}
                </div>
                <p className="font-semibold text-mocha">
                  {addr.recipient_name} &bull; {addr.phone}
                </p>
                <p className="text-xs text-mocha-light">
                  {addr.address_line}, {addr.city} &ndash; {addr.pincode}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void onDelete(addr.id)}
              >
                <Trash2 className="h-3.5 w-3.5 text-dusty-rose" />
                Delete
              </Button>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. ACCOUNT SETTINGS (CHANGE PASSWORD & LOGOUT)
 * ========================================================================== */
function AccountSettingsSection({
  onChangePassword,
  onLogout,
}: {
  onChangePassword: (input: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => Promise<void>;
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

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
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
      setStatus({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSaving(true);
    const res = await onChangePassword({ currentPassword, newPassword });
    setSaving(false);

    if (!res.ok) {
      setStatus({
        type: 'error',
        text: res.error ?? 'Could not update password.',
      });
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatus({
      type: 'success',
      text: 'Password updated successfully.',
    });
  }

  return (
    <div className="max-w-xl space-y-6">
      <form
        onSubmit={handlePasswordSubmit}
        noValidate
        className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:p-6"
      >
        <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
          Change Password
        </h2>

        {status && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-sm border p-3 text-xs font-medium ${
              status.type === 'success'
                ? 'border-champagne bg-champagne-soft/40 text-mocha'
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
          id="settings-current-pw"
          label="Current Password"
          type={showPw ? 'text' : 'password'}
          required
          autoComplete="current-password"
          placeholder="Enter your current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />

        <div className="relative">
          <TextInput
            id="settings-new-pw"
            label="New Password"
            type={showPw ? 'text' : 'password'}
            required
            autoComplete="new-password"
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
          id="settings-confirm-pw"
          label="Confirm New Password"
          type={showPw ? 'text' : 'password'}
          required
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <Button type="submit" variant="primary" size="md" disabled={saving}>
          <Lock className="h-4 w-4" />
          {saving ? 'Updating...' : 'Update Password'}
        </Button>
      </form>

      <div className="rounded-sm border border-brand-hairline bg-white p-6 shadow-soft">
        <h3 className="font-editorial text-xl font-semibold text-mocha">
          Session Management
        </h3>
        <p className="mt-1 text-xs text-mocha-light">
          Sign out from your current device safely.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => void onLogout()}
        >
          <LogOut className="h-4 w-4" />
          Sign Out of ABN
        </Button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. MY APPOINTMENTS SECTION
 * ========================================================================== */
function MyAppointmentsSection({
  appointments,
}: {
  appointments: ReturnType<typeof useAuth>['customerAppointments'];
}) {
  if (appointments.length === 0) {
    return (
      <EmptyState
        title="No Studio Appointments Yet"
        description="Book Hair Styling, Nail Extensions, or Makeup appointments and track them here."
        action={
          <LinkButton to="/book-appointment" variant="primary" size="sm">
            Book Appointment
          </LinkButton>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {appointments.map((apt) => (
        <article
          key={apt.id}
          className="flex flex-col justify-between gap-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft sm:flex-row sm:items-center"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {apt.location && <Badge tone="gold">{apt.location}</Badge>}
              <Badge tone="ivory">{apt.appointment_category}</Badge>
              <Badge
                tone={
                  apt.status === 'confirmed' || apt.status === 'completed'
                    ? 'mocha'
                    : apt.status === 'rejected' || apt.status === 'cancelled'
                      ? 'neutral'
                      : 'rose'
                }
              >
                {apt.status}
              </Badge>
              <span className="font-mono text-xs text-mocha-light">
                {apt.booking_reference}
              </span>
            </div>
            <h3 className="font-editorial text-xl font-semibold text-mocha">
              {apt.service_title_snapshot}
              {apt.design_title_snapshot ? ` — ${apt.design_title_snapshot}` : ''}
            </h3>
            <p className="text-xs text-mocha-light">
              Date: <strong className="text-mocha">{apt.appointment_date}</strong>{' '}
              &bull; Slot: <strong className="text-mocha">{apt.time_slot}</strong>
              {apt.customer_email ? ` • Email: ${apt.customer_email}` : ''}
              {apt.message ? ` • Notes: ${apt.message}` : ''}
            </p>
            {apt.customer_address && (
              <p className="text-xs text-mocha-light">
                <strong className="text-mocha">Address:</strong>{' '}
                {apt.customer_address}
              </p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
