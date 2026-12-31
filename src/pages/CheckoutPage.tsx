import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Info,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { OrderBillSummaryCard } from '@/components/orders/OrderBillSummaryCard';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { TextInput, TextareaField } from '@/components/ui/FormFields';
import { SafeImage } from '@/components/ui/SafeImage';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState, LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useCart } from '@/context/cartStore';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { openRazorpayCheckoutModal } from '@/lib/razorpay';
import { formatInrPrice, isValidEmail } from '@/lib/validation';
import {
  buildOrderWhatsAppUrl,
  computeCartItemLineTotal,
  computeCheckoutBillSummary,
  formatCustomisationSummary,
  validateCheckoutInput,
  type CheckoutValidationErrors,
} from '@/services/orderService';
import type { OrderPaymentMethod, ProductOrder } from '@/types';

type CheckoutStep = 'form' | 'review' | 'confirmed';

function createAttemptKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `abn-chk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function CheckoutPage() {
  useDocumentTitle('Order Checkout');

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isDirectMode = searchParams.get('mode') === 'direct';

  const {
    loading: authLoading,
    isAuthenticated,
    isAdmin,
    user,
    profile,
    addresses,
  } = useAuth();
  const {
    items: cartItems,
    directOrderItem,
    clearCart,
    clearDirectOrderItem,
  } = useCart();
  const {
    mobileCovers,
    pressOnNails,
    settings,
    isBackendLive,
    submitProductOrder,
    createRazorpayOrder,
    verifyRazorpayPayment,
    reportRazorpayFailure,
  } = useStudioData();

  const checkoutItems = useMemo(
    () => (isDirectMode && directOrderItem ? [directOrderItem] : cartItems),
    [isDirectMode, directOrderItem, cartItems]
  );

  const catalogPriceMap = useMemo(() => {
    const map = new Map<
      string,
      { price: number | null; discountPrice?: number | null }
    >();
    for (const c of mobileCovers) {
      map.set(c.id, { price: c.price, discountPrice: c.discount_price });
    }
    for (const p of pressOnNails) {
      map.set(p.id, { price: p.price, discountPrice: p.discount_price });
    }
    return map;
  }, [mobileCovers, pressOnNails]);

  const billSummary = useMemo(
    () => computeCheckoutBillSummary(checkoutItems, settings, catalogPriceMap),
    [checkoutItems, settings, catalogPriceMap]
  );

  const defaultAddr = useMemo(
    () => addresses.find((a) => a.is_default) ?? addresses[0],
    [addresses]
  );

  const [step, setStep] = useState<CheckoutStep>('form');
  const [customerName, setCustomerName] = useState(
    () => defaultAddr?.recipient_name ?? profile?.full_name ?? ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => defaultAddr?.phone ?? profile?.phone ?? ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    () => user?.email ?? profile?.email ?? ''
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    () => defaultAddr?.address_line ?? ''
  );
  const [city, setCity] = useState(() => defaultAddr?.city ?? '');
  const [pincode, setPincode] = useState(() => defaultAddr?.pincode ?? '');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<Exclude<OrderPaymentMethod, 'Awaiting Quote'>>('COD');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createAttemptKey()
  );
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<CheckoutValidationErrors>({});
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<ProductOrder | null>(
    null
  );

  if (authLoading) {
    return (
      <section className="py-16">
        <Container className="max-w-2xl">
          <LoadingState
            title="Checking Customer Session"
            description="Preparing your checkout details..."
          />
        </Container>
      </section>
    );
  }

  if (!isAuthenticated) {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${returnTo}`} replace />;
  }

  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  function applySavedAddress(addressId: string) {
    const chosen = addresses.find((a) => a.id === addressId);
    if (!chosen) return;
    setCustomerName(chosen.recipient_name);
    setCustomerPhone(chosen.phone);
    setDeliveryAddress(chosen.address_line);
    setCity(chosen.city);
    setPincode(chosen.pincode);
  }

  function finalizeSuccessOrder(savedOrder: ProductOrder) {
    if (isDirectMode) {
      clearDirectOrderItem();
    } else {
      clearCart();
    }
    setConfirmedOrder(savedOrder);
    setStep('confirmed');
  }

  function handleProceedToReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPaymentError(null);

    const validationErrors = validateCheckoutInput(
      {
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_address: deliveryAddress,
        city,
        pincode,
        order_notes: orderNotes,
        honeypot,
      },
      checkoutItems
    );

    if (customerEmail.trim() && !isValidEmail(customerEmail)) {
      validationErrors.general = 'Please enter a valid email address.';
    }

    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setStep('review');
  }

  async function handleConfirmCodOrQuote() {
    setSubmitting(true);
    setErrors({});
    setPaymentError(null);

    const chosenMethod: OrderPaymentMethod =
      billSummary.awaitingPriceConfirmation ? 'Awaiting Quote' : 'COD';

    const res = await submitProductOrder(
      {
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_address: deliveryAddress,
        city,
        pincode,
        order_notes: orderNotes,
        paymentMethod: chosenMethod,
        idempotencyKey,
        honeypot,
      },
      checkoutItems
    );

    setSubmitting(false);

    if (!res.ok || !res.order) {
      setPaymentError(res.error ?? 'Could not submit order.');
      return;
    }

    finalizeSuccessOrder(res.order);
  }

  async function handleOnlineRazorpayPayment() {
    setSubmitting(true);
    setPaymentError(null);
    setErrors({});

    const createRes = await createRazorpayOrder({
      input: {
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_address: deliveryAddress,
        city,
        pincode,
        order_notes: orderNotes,
        paymentMethod: 'ONLINE',
        idempotencyKey,
        honeypot,
      },
      cartItems: checkoutItems,
      idempotencyKey,
    });

    if (!createRes.ok || !createRes.razorpayOrderId || !createRes.keyId) {
      setSubmitting(false);
      setPaymentError(
        createRes.error ?? 'Unable to initialize online payment.'
      );
      return;
    }

    const rzpOrderId = createRes.razorpayOrderId;
    const modalResult = await openRazorpayCheckoutModal({
      options: {
        key: createRes.keyId,
        amount: createRes.amountPaise ?? 0,
        currency: createRes.currency ?? 'INR',
        name: 'ABN – Avani Beauty and Nail Studio',
        description: `Order payment (${checkoutItems.length} item${checkoutItems.length > 1 ? 's' : ''})`,
        order_id: rzpOrderId,
        prefill: {
          name: createRes.prefill?.name ?? customerName,
          email: createRes.prefill?.email ?? customerEmail,
          contact: createRes.prefill?.contact ?? customerPhone,
        },
        handler: async (rzpResponse) => {
          const verifyRes = await verifyRazorpayPayment(rzpResponse);
          setSubmitting(false);
          if (!verifyRes.ok || !verifyRes.order) {
            setPaymentError(
              verifyRes.error ??
                'Payment signature could not be verified. Order was not marked paid.'
            );
            return;
          }
          finalizeSuccessOrder(verifyRes.order);
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setIdempotencyKey(createAttemptKey());
            void reportRazorpayFailure({
              razorpay_order_id: rzpOrderId,
              reason: 'Customer closed the Razorpay checkout modal.',
              cancelled: true,
            });
            setPaymentError(
              'Online payment was cancelled before completion. Your cart items are still saved—you can retry payment or switch to Cash on Delivery.'
            );
          },
        },
      },
      onFailure: (failure) => {
        setSubmitting(false);
        setIdempotencyKey(createAttemptKey());
        const reason =
          failure?.error?.description ||
          failure?.error?.reason ||
          'Online payment failed at the payment gateway.';
        void reportRazorpayFailure({
          razorpay_order_id: rzpOrderId,
          reason,
          cancelled: false,
        });
        setPaymentError(
          `Payment Failed: ${reason}. Your cart items are still saved—you may retry or select Cash on Delivery.`
        );
      },
    });

    if (!modalResult.opened) {
      setSubmitting(false);
      setPaymentError(
        modalResult.error ?? 'Could not open Razorpay Checkout.'
      );
    }
  }

  const sidebarBillItems = checkoutItems.map((it) => ({
    id: it.cartItemId,
    name: it.productName,
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    lineTotal: computeCartItemLineTotal(it),
  }));

  if (step === 'confirmed' && confirmedOrder) {
    const orderWhatsappUrl = buildOrderWhatsAppUrl(confirmedOrder, settings);
    const confirmedItems = confirmedOrder.items.map((item) => ({
      id: item.id,
      name: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      lineTotal: item.line_total,
    }));

    return (
      <section className="py-9 sm:py-16">
        <Container className="max-w-3xl">
          <div className="abn-scale-soft space-y-6 rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="abn-pop-subtle inline-flex h-12 w-12 items-center justify-center rounded-full bg-champagne-soft text-mocha ring-2 ring-champagne/30">
                <CheckCircle2 className="h-6 w-6 text-champagne" />
              </span>
              <div className="flex flex-wrap gap-2">
                <Badge tone="gold">Order Status: {confirmedOrder.status}</Badge>
                <Badge
                  tone={
                    confirmedOrder.payment_status === 'Paid'
                      ? 'mocha'
                      : 'gold'
                  }
                >
                  Payment: {confirmedOrder.payment_status}
                </Badge>
              </div>
            </div>

            <div>
              <h1 className="font-editorial text-[28px] font-semibold leading-[1.18] text-mocha sm:text-4xl">
                {confirmedOrder.awaiting_price_confirmation
                  ? 'Quote Request Submitted'
                  : confirmedOrder.payment_status === 'Paid'
                    ? 'Order Confirmed & Payment Verified'
                    : 'Order Confirmed (Cash on Delivery)'}
              </h1>

              <p className="mt-2 text-sm leading-relaxed text-mocha-light">
                {confirmedOrder.awaiting_price_confirmation
                  ? 'Your order has been saved with Awaiting Price Confirmation status. Once ABN Studio confirms the final payable bill, you will be notified and payment options will unlock inside My Account -> My Orders.'
                  : confirmedOrder.payment_status === 'Paid'
                    ? `Your online payment (${confirmedOrder.payment_transaction_ref ?? ''}) has been verified and saved. Our studio will now review and begin processing your order.`
                    : `Your order has been recorded under Pending studio approval. Cash on Delivery (${formatInrPrice(confirmedOrder.total_amount, 'Pending Quote')}) will be collected when your order arrives.`}
              </p>
            </div>

            <dl className="grid grid-cols-1 gap-4 rounded-sm border border-brand-hairline bg-ivory p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Order Reference
                </dt>
                <dd className="mt-0.5 font-mono text-xs font-semibold text-mocha">
                  {confirmedOrder.order_reference}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Payment Method
                </dt>
                <dd className="mt-0.5 font-semibold text-mocha">
                  {confirmedOrder.payment_method} ({confirmedOrder.payment_status})
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Customer
                </dt>
                <dd className="mt-0.5 font-medium text-mocha">
                  {confirmedOrder.customer_name} &bull;{' '}
                  {confirmedOrder.customer_phone}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Total Amount Payable
                </dt>
                <dd className="mt-0.5 font-semibold text-mocha">
                  {confirmedOrder.awaiting_price_confirmation
                    ? 'Awaiting Price Confirmation'
                    : formatInrPrice(
                        confirmedOrder.total_amount,
                        'Awaiting Price Confirmation'
                      )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  Delivery Address
                </dt>
                <dd className="mt-0.5 text-mocha">
                  {confirmedOrder.delivery_address}, {confirmedOrder.city}{' '}
                  &ndash; {confirmedOrder.pincode}
                </dd>
              </div>
            </dl>

            <OrderBillSummaryCard
              title="Order Bill Summary"
              items={confirmedItems}
              awaitingPriceConfirmation={Boolean(
                confirmedOrder.awaiting_price_confirmation
              )}
              subtotalAmount={
                confirmedOrder.subtotal_amount ?? confirmedOrder.total_amount
              }
              discountAmount={confirmedOrder.discount_amount ?? 0}
              additionalCharges={confirmedOrder.additional_charges ?? 0}
              deliveryCharge={confirmedOrder.delivery_charge ?? 0}
              totalAmount={confirmedOrder.total_amount}
              paymentMethod={confirmedOrder.payment_method}
              paymentStatus={confirmedOrder.payment_status}
              transactionRef={confirmedOrder.payment_transaction_ref}
            />

            <div className="space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-mocha">
                Ordered Items
              </h2>
              {confirmedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 rounded-sm border border-brand-hairline bg-white p-4 text-xs sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-mocha">
                      {item.product_name} &times; {item.quantity}
                    </p>
                    <p className="text-mocha-light">
                      {formatCustomisationSummary(item.customisation).join(' • ')}
                    </p>
                  </div>
                  <p className="font-semibold text-mocha">
                    {formatInrPrice(item.line_total, 'Price on Consultation')}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <LinkButton to="/account" variant="primary" size="lg">
                Track Order in My Account
              </LinkButton>
              <a
                href={orderWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-sm border border-mocha/35 bg-white px-6 py-3 text-xs font-medium uppercase tracking-[0.12em] text-mocha transition-colors hover:border-mocha"
              >
                <MessageCircle className="h-4 w-4 text-dusty-rose" />
                Share Copy on WhatsApp
              </a>
            </div>
          </div>
        </Container>
      </section>
    );
  }

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container>
          <SectionHeader
            as="h1"
            align="left"
            eyebrow={
              isDirectMode ? 'Direct Website Order' : 'Shopping Cart Checkout'
            }
            title="Review & Place Your Order"
            subtitle="Enter your delivery address, review the itemized order bill summary, and choose Cash on Delivery or verified Razorpay online payment."
          />
        </Container>
      </section>

      <section className="py-8 sm:py-14">
        <Container>
          {checkoutItems.length === 0 ? (
            <EmptyState
              title="No Items Ready for Checkout"
              description="Add a customised Traditional Mobile Cover or Press-On Nail set before proceeding to checkout."
              action={
                <>
                  <LinkButton to="/mobile-covers" variant="primary" size="md">
                    Browse Mobile Covers
                  </LinkButton>
                  <LinkButton to="/press-on-nails" variant="outline" size="md">
                    Browse Press-On Nails
                  </LinkButton>
                </>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                {step === 'review' ? (
                  <div className="abn-fade-up space-y-6 rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-8">
                    <div className="flex items-center justify-between border-b border-brand-hairline pb-4">
                      <h2 className="font-editorial text-2xl font-semibold text-mocha">
                        Review Bill &amp; Choose Payment
                      </h2>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={submitting}
                        onClick={() => setStep('form')}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Edit Details
                      </Button>
                    </div>

                    {paymentError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3.5 text-xs font-medium text-mocha"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{paymentError}</span>
                      </div>
                    )}

                    <dl className="grid grid-cols-1 gap-4 rounded-sm bg-ivory p-4 text-sm sm:grid-cols-2 sm:p-5">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Full Name
                        </dt>
                        <dd className="mt-0.5 font-medium text-mocha">
                          {customerName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Mobile Number
                        </dt>
                        <dd className="mt-0.5 font-medium text-mocha">
                          {customerPhone}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                          Delivery Address
                        </dt>
                        <dd className="mt-0.5 text-mocha">
                          {deliveryAddress}, {city} &ndash; {pincode}
                        </dd>
                      </div>
                      {orderNotes && (
                        <div className="sm:col-span-2">
                          <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                            Order Details / Notes
                          </dt>
                          <dd className="mt-0.5 text-mocha-light">
                            {orderNotes}
                          </dd>
                        </div>
                      )}
                    </dl>

                    <OrderBillSummaryCard
                      title="Order Bill Summary"
                      items={sidebarBillItems}
                      awaitingPriceConfirmation={
                        billSummary.awaitingPriceConfirmation
                      }
                      subtotalAmount={billSummary.subtotalAmount}
                      discountAmount={billSummary.discountAmount}
                      additionalCharges={billSummary.additionalCharges}
                      deliveryCharge={billSummary.deliveryCharge}
                      totalAmount={billSummary.totalAmount}
                    />

                    {/* Payment Method Selection */}
                    {billSummary.awaitingPriceConfirmation ? (
                      <div className="space-y-4">
                        <div className="flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-4 text-xs text-mocha">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                          <span>
                            Payment is disabled until ABN Studio enters and
                            confirms prices for consultation-priced items. After
                            confirmation, you can choose Online Payment or Cash on
                            Delivery from <strong>My Account &rarr; My Orders</strong>.
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          disabled={submitting}
                          onClick={() => void handleConfirmCodOrQuote()}
                          className="w-full"
                        >
                          {submitting
                            ? 'Submitting Order Request...'
                            : 'Submit Order for Price Confirmation'}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-champagne">
                            Select Payment Method
                          </p>
                          <p className="text-xs text-mocha-light">
                            Final payable bill: {formatInrPrice(billSummary.totalAmount)}
                          </p>
                        </div>

                        <div
                          role="radiogroup"
                          aria-label="Payment method"
                          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={paymentMethod === 'COD'}
                            onClick={() => {
                              setPaymentMethod('COD');
                              setPaymentError(null);
                            }}
                            className={`flex flex-col items-start gap-2 rounded-sm border p-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-250 ease-out active:scale-[0.99] cursor-pointer ${
                              paymentMethod === 'COD'
                                ? 'border-mocha bg-ivory shadow-soft ring-2 ring-champagne/60'
                                : 'border-brand-hairline bg-white hover:border-mocha/40'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="inline-flex items-center gap-2 text-sm font-semibold text-mocha">
                                <Banknote className="h-4 w-4 text-champagne" />
                                Cash on Delivery (COD)
                              </span>
                              <span
                                className={`h-4 w-4 rounded-full border-2 ${
                                  paymentMethod === 'COD'
                                    ? 'border-mocha bg-mocha'
                                    : 'border-mocha/35'
                                }`}
                              />
                            </div>
                            <p className="text-xs leading-relaxed text-mocha-light">
                              Pay{' '}
                              <strong className="text-mocha">
                                {formatInrPrice(billSummary.totalAmount)}
                              </strong>{' '}
                              in cash upon delivery. Saved with status{' '}
                              <strong>COD Pending</strong>.
                            </p>
                          </button>

                          <button
                            type="button"
                            role="radio"
                            aria-checked={paymentMethod === 'ONLINE'}
                            onClick={() => {
                              setPaymentMethod('ONLINE');
                              setPaymentError(null);
                            }}
                            className={`flex flex-col items-start gap-2 rounded-sm border p-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-250 ease-out active:scale-[0.99] cursor-pointer ${
                              paymentMethod === 'ONLINE'
                                ? 'border-mocha bg-ivory shadow-soft ring-2 ring-champagne/60'
                                : 'border-brand-hairline bg-white hover:border-mocha/40'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="inline-flex items-center gap-2 text-sm font-semibold text-mocha">
                                <CreditCard className="h-4 w-4 text-champagne" />
                                Online Payment
                              </span>
                              <span
                                className={`h-4 w-4 rounded-full border-2 ${
                                  paymentMethod === 'ONLINE'
                                    ? 'border-mocha bg-mocha'
                                    : 'border-mocha/35'
                                }`}
                              />
                            </div>
                            <p className="text-xs leading-relaxed text-mocha-light">
                              Pay{' '}
                              <strong className="text-mocha">
                                {formatInrPrice(billSummary.totalAmount)}
                              </strong>{' '}
                              via Razorpay (UPI, Cards, NetBanking). Verified on
                              our server before order creation.
                            </p>
                          </button>
                        </div>

                        {paymentMethod === 'COD' ? (
                          <Button
                            type="button"
                            variant="primary"
                            size="lg"
                            disabled={submitting}
                            onClick={() => void handleConfirmCodOrQuote()}
                            className="w-full"
                          >
                            <Banknote className="h-4 w-4" />
                            {submitting
                              ? 'Placing COD Order...'
                              : `Place Order (Cash on Delivery – ${formatInrPrice(billSummary.totalAmount)})`}
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="primary"
                            size="lg"
                            disabled={submitting}
                            onClick={() => void handleOnlineRazorpayPayment()}
                            className="w-full"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            {submitting
                              ? 'Opening Razorpay Checkout...'
                              : `Pay ${formatInrPrice(billSummary.totalAmount)} Online via Razorpay`}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleProceedToReview}
                    noValidate
                    className="abn-fade-up space-y-5 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-8"
                  >
                    {!isBackendLive && (
                      <div className="flex items-start gap-2.5 rounded-sm border border-gold-hairline bg-ivory-warm p-3.5 text-xs text-mocha">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
                        <span>
                          <strong>Backend &amp; MongoDB Required:</strong> Start
                          the Express backend with valid <code>MONGODB_URI</code>{' '}
                          in <code>server/.env</code> to save confirmed orders.
                        </span>
                      </div>
                    )}

                    {errors.general && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs font-medium text-mocha"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errors.general}</span>
                      </div>
                    )}

                    <div className="sr-only" aria-hidden="true">
                      <label htmlFor="checkout-website">Leave empty</label>
                      <input
                        id="checkout-website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    {addresses.length > 0 && (
                      <div className="space-y-2 rounded-sm border border-brand-hairline bg-ivory/60 p-4">
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-champagne">
                          <MapPin className="h-3.5 w-3.5" />
                          Use Saved Delivery Address
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {addresses.map((addr) => (
                            <Button
                              key={addr.id}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => applySavedAddress(addr.id)}
                            >
                              {addr.label}: {addr.city} ({addr.pincode})
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    <h2 className="font-editorial text-2xl font-semibold text-mocha">
                      Customer &amp; Delivery Information
                    </h2>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <TextInput
                        id="checkout-name"
                        label="Customer Full Name"
                        required
                        placeholder="e.g. Avani Patel"
                        value={customerName}
                        error={errors.customer_name}
                        onChange={(e) => setCustomerName(e.target.value)}
                      />

                      <TextInput
                        id="checkout-phone"
                        label="Mobile Number"
                        type="tel"
                        required
                        placeholder="e.g. 9974253029"
                        value={customerPhone}
                        error={errors.customer_phone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                      />
                    </div>

                    <TextInput
                      id="checkout-email"
                      label="Email Address"
                      type="email"
                      placeholder="you@example.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                    />

                    <TextareaField
                      id="checkout-address"
                      label="Delivery Address"
                      required
                      placeholder="House / Flat No., Street, Landmark, Area..."
                      value={deliveryAddress}
                      error={errors.delivery_address}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <TextInput
                        id="checkout-city"
                        label="City"
                        required
                        placeholder="e.g. Rajkot, Tankara, Morbi"
                        value={city}
                        error={errors.city}
                        onChange={(e) => setCity(e.target.value)}
                      />

                      <TextInput
                        id="checkout-pincode"
                        label="Pincode"
                        required
                        maxLength={6}
                        placeholder="6-digit PIN code"
                        value={pincode}
                        error={errors.pincode}
                        onChange={(e) => setPincode(e.target.value)}
                      />
                    </div>

                    <TextareaField
                      id="checkout-notes"
                      label="Order Details / Additional Delivery Notes (Optional)"
                      placeholder="Any preferred delivery timing or gift notes..."
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full sm:w-auto"
                    >
                      Review Order &amp; Choose Payment
                    </Button>
                  </form>
                )}
              </div>

              <aside className="lg:col-span-5">
                <div className="sticky top-24 space-y-5 rounded-sm border border-gold-hairline bg-white p-5 shadow-card sm:p-6">
                  <h2 className="font-editorial text-2xl font-semibold text-mocha">
                    Order Items ({checkoutItems.length})
                  </h2>

                  <div className="space-y-4">
                    {checkoutItems.map((item) => {
                      const lineTotal = computeCartItemLineTotal(item);
                      const customLines = formatCustomisationSummary(
                        item.customisation
                      );
                      return (
                        <div
                          key={item.cartItemId}
                          className="flex gap-3 border-b border-brand-hairline pb-4 text-xs"
                        >
                          <SafeImage
                            src={item.productImage}
                            fallbackCategory={
                              item.productCategory === 'Mobile Covers'
                                ? 'cover'
                                : 'nail'
                            }
                            alt={item.productName}
                            className="h-16 w-16 shrink-0 rounded-sm border border-brand-hairline object-cover"
                          />
                          <div className="flex-1 space-y-1">
                            <p className="text-sm font-semibold text-mocha">
                              {item.productName}
                            </p>
                            {customLines.map((line) => (
                              <p key={line} className="text-mocha-light">
                                {line}
                              </p>
                            ))}
                            <p className="pt-1 font-medium text-mocha">
                              Qty: {item.quantity} &bull; Unit:{' '}
                              {formatInrPrice(item.unitPrice, 'Price on Consultation')}{' '}
                              &bull; Total:{' '}
                              {formatInrPrice(lineTotal, 'Price on Consultation')}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <OrderBillSummaryCard
                    title="Order Bill Summary"
                    items={sidebarBillItems}
                    awaitingPriceConfirmation={
                      billSummary.awaitingPriceConfirmation
                    }
                    subtotalAmount={billSummary.subtotalAmount}
                    discountAmount={billSummary.discountAmount}
                    additionalCharges={billSummary.additionalCharges}
                    deliveryCharge={billSummary.deliveryCharge}
                    totalAmount={billSummary.totalAmount}
                    compact
                  />
                </div>
              </aside>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
