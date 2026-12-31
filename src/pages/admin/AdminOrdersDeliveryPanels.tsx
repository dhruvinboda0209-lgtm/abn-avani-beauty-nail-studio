import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  IndianRupee,
  Mail,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { OrderBillSummaryCard } from '@/components/orders/OrderBillSummaryCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SafeImage } from '@/components/ui/SafeImage';
import { SelectField, TextInput, TextareaField } from '@/components/ui/FormFields';
import { EmptyState } from '@/components/ui/StateViews';
import type {
  AdminConfirmPriceInput,
  OrderDeliveryUpdateInput,
  OrderMutationResult,
} from '@/context/studioStore';
import { PRODUCT_ORDER_STATUSES } from '@/lib/constants';
import { formatInrPrice } from '@/lib/validation';
import {
  formatCustomisationSummary,
  getPaymentBadgeTone,
} from '@/services/orderService';
import type {
  OrderPaymentStatus,
  ProductOrder,
  ProductOrderCategory,
  ProductOrderStatus,
} from '@/types';

function getOrderBadgeTone(status: ProductOrderStatus): 'gold' | 'mocha' | 'rose' | 'neutral' {
  if (status === 'Cancelled') return 'neutral';
  if (status === 'Pending') return 'rose';
  if (status === 'Delivered') return 'mocha';
  return 'gold';
}

function DeliveryScheduleEditor({
  order,
  onSaveDelivery,
  onStatusAndDelivery,
}: {
  order: ProductOrder;
  onSaveDelivery: (
    orderId: string,
    delivery: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  onStatusAndDelivery?: (
    orderId: string,
    status: ProductOrderStatus,
    adminNotes?: string,
    delivery?: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
}) {
  const [dispatchDate, setDispatchDate] = useState(
    order.estimated_dispatch_date ?? ''
  );
  const [deliveryDate, setDeliveryDate] = useState(
    order.expected_delivery_date ?? ''
  );
  const [courierName, setCourierName] = useState(order.courier_name ?? '');
  const [trackingNumber, setTrackingNumber] = useState(
    order.tracking_number ?? ''
  );
  const [deliveryNotes, setDeliveryNotes] = useState(
    order.delivery_notes ?? ''
  );
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  async function handleSave() {
    setFeedback(null);
    setSaving(true);
    const res = await onSaveDelivery(order.id, {
      estimatedDispatchDate: dispatchDate || null,
      expectedDeliveryDate: deliveryDate || null,
      courierName: courierName.trim() || null,
      trackingNumber: trackingNumber.trim() || null,
      deliveryNotes: deliveryNotes.trim() || null,
      notifyCustomer,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({
        type: 'error',
        text: res.error ?? 'Could not save delivery schedule.',
      });
      return;
    }

    if (notifyCustomer && res.notification && !res.notification.sent) {
      setFeedback({
        type: 'warning',
        text:
          res.notification.reason ||
          'Delivery details saved in MongoDB. Email notification was not sent (SMTP not configured).',
      });
      return;
    }

    setFeedback({
      type: 'success',
      text:
        notifyCustomer && res.notification?.sent
          ? 'Delivery schedule saved and customer notified via email.'
          : 'Delivery schedule saved in MongoDB.',
    });
  }

  async function handleAdvance(nextStatus: ProductOrderStatus) {
    if (!onStatusAndDelivery) return;
    setFeedback(null);
    setSaving(true);
    const res = await onStatusAndDelivery(order.id, nextStatus, undefined, {
      estimatedDispatchDate: dispatchDate || null,
      expectedDeliveryDate: deliveryDate || null,
      courierName: courierName.trim() || null,
      trackingNumber: trackingNumber.trim() || null,
      deliveryNotes: deliveryNotes.trim() || null,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error ?? 'Update failed.' });
      return;
    }
    if (res.notification && !res.notification.sent) {
      setFeedback({
        type: 'warning',
        text: `Status set to ${nextStatus}. ${res.notification.reason ?? ''}`,
      });
      return;
    }
    setFeedback({
      type: 'success',
      text: `Status updated to ${nextStatus}${res.notification?.sent ? ' and email dispatched.' : '.'}`,
    });
  }

  return (
    <div className="abn-fade-up space-y-4 rounded-sm border border-gold-hairline bg-ivory/70 p-4">
      <div className="flex items-center gap-2">
        <Truck className="h-4 w-4 text-champagne" />
        <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
          Dispatch, Delivery Date &amp; Courier Tracking
        </h4>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-sm border p-3 text-xs ${
            feedback.type === 'success'
              ? 'border-champagne bg-champagne-soft/55 text-mocha'
              : feedback.type === 'warning'
                ? 'border-gold-hairline bg-ivory-warm text-mocha'
                : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-champagne" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-mocha" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TextInput
          id={`dispatch-${order.id}`}
          label="Estimated Dispatch Date"
          type="date"
          value={dispatchDate}
          onChange={(e) => setDispatchDate(e.target.value)}
        />
        <TextInput
          id={`delivery-${order.id}`}
          label="Expected Delivery Date"
          type="date"
          value={deliveryDate}
          onChange={(e) => setDeliveryDate(e.target.value)}
        />
        <TextInput
          id={`courier-${order.id}`}
          label="Courier Name (Optional)"
          placeholder="e.g. Delhivery, BlueDart, Studio Pickup"
          value={courierName}
          onChange={(e) => setCourierName(e.target.value)}
        />
        <TextInput
          id={`tracking-${order.id}`}
          label="Tracking Number (Optional)"
          placeholder="e.g. AWB123456789"
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
        />
      </div>

      <TextareaField
        id={`del-notes-${order.id}`}
        label="Delivery Instructions (Optional)"
        rows={2}
        placeholder="Package instructions, dispatch note, or customer handover timing..."
        value={deliveryNotes}
        onChange={(e) => setDeliveryNotes(e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-xs text-mocha cursor-pointer">
          <input
            type="checkbox"
            checked={notifyCustomer}
            onChange={(e) => setNotifyCustomer(e.target.checked)}
            className="h-4 w-4 accent-mocha"
          />
          <Mail className="h-3.5 w-3.5 text-champagne" />
          Notify customer by email (if SMTP configured)
        </label>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving...' : 'Save Delivery Details'}
          </Button>
          {onStatusAndDelivery && order.status !== 'Delivered' && order.status !== 'Cancelled' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() =>
                void handleAdvance(
                  order.status === 'Pending'
                    ? 'Accepted'
                    : order.status === 'Accepted'
                      ? 'In Production'
                      : order.status === 'In Production'
                        ? 'Ready for Delivery'
                        : order.status === 'Ready for Delivery'
                          ? 'Shipped'
                          : order.status === 'Shipped'
                            ? 'Out for Delivery'
                            : 'Delivered'
                )
              }
            >
              Advance to Next Stage
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * ADMIN CONSULTATION QUOTE PRICE CONFIRMATION EDITOR
 * ========================================================================== */
function PriceQuoteConfirmEditor({
  order,
  onConfirmPrice,
}: {
  order: ProductOrder;
  onConfirmPrice: (
    orderId: string,
    payload: AdminConfirmPriceInput
  ) => Promise<OrderMutationResult>;
}) {
  const [unitPrices, setUnitPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      order.items.map((item) => [
        item.id,
        item.unit_price !== null ? String(item.unit_price) : '',
      ])
    )
  );
  const [discountText, setDiscountText] = useState(
    String(order.discount_amount ?? 0)
  );
  const [additionalText, setAdditionalText] = useState(
    String(order.additional_charges ?? 0)
  );
  const [deliveryText, setDeliveryText] = useState(
    String(order.delivery_charge ?? 50)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  async function handleConfirmSubmit() {
    setFeedback(null);
    const itemsPayload: Array<{ itemId: string; unitPrice: number }> = [];
    for (const item of order.items) {
      const parsed = Number(unitPrices[item.id]);
      if (!Number.isFinite(parsed) || parsed < 0 || unitPrices[item.id]?.trim() === '') {
        setFeedback({
          type: 'error',
          text: `Please enter a valid unit price (₹0 or above) for "${item.product_name}".`,
        });
        return;
      }
      itemsPayload.push({ itemId: item.id, unitPrice: parsed });
    }

    const discountAmount = Math.max(0, Number(discountText) || 0);
    const additionalCharges = Math.max(0, Number(additionalText) || 0);
    const deliveryCharge = Math.max(0, Number(deliveryText) || 0);

    setSaving(true);
    const res = await onConfirmPrice(order.id, {
      items: itemsPayload,
      discountAmount,
      additionalCharges,
      deliveryCharge,
    });
    setSaving(false);

    if (!res.ok) {
      setFeedback({
        type: 'error',
        text: res.error ?? 'Could not confirm order bill.',
      });
      return;
    }

    if (res.notification && res.notification.attempted && !res.notification.sent) {
      setFeedback({
        type: 'warning',
        text:
          res.notification.reason ||
          'Final bill confirmed in MongoDB. Email notification skipped (SMTP not configured).',
      });
      return;
    }

    setFeedback({
      type: 'success',
      text: 'Final bill confirmed in MongoDB and customer notified.',
    });
  }

  return (
    <div className="space-y-3 rounded-sm border border-dusty-rose/60 bg-dusty-rose-soft/30 p-4">
      <div className="flex items-center gap-2">
        <IndianRupee className="h-4 w-4 text-mocha" />
        <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
          Confirm Consultation Pricing &amp; Final Bill
        </h4>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-sm border p-2.5 text-xs ${
            feedback.type === 'success'
              ? 'border-champagne bg-champagne-soft/50 text-mocha'
              : feedback.type === 'warning'
                ? 'border-gold-hairline bg-ivory-warm text-mocha'
                : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-2.5">
        {order.items.map((item) => (
          <div
            key={item.id}
            className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:items-end"
          >
            <div className="text-xs sm:col-span-2">
              <strong className="text-mocha">{item.product_name}</strong>
              <span className="ml-2 text-mocha-light">
                (Qty: {item.quantity})
              </span>
            </div>
            <TextInput
              id={`quote-price-${item.id}`}
              label="Confirmed Unit Price (₹)"
              type="number"
              min={0}
              value={unitPrices[item.id] ?? ''}
              onChange={(e) =>
                setUnitPrices((prev) => ({
                  ...prev,
                  [item.id]: e.target.value,
                }))
              }
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextInput
          id={`quote-discount-${order.id}`}
          label="Discount (₹)"
          type="number"
          min={0}
          value={discountText}
          onChange={(e) => setDiscountText(e.target.value)}
        />
        <TextInput
          id={`quote-additional-${order.id}`}
          label="Additional Charges (₹)"
          type="number"
          min={0}
          value={additionalText}
          onChange={(e) => setAdditionalText(e.target.value)}
        />
        <TextInput
          id={`quote-delivery-${order.id}`}
          label="Delivery Charges (₹)"
          type="number"
          min={0}
          value={deliveryText}
          onChange={(e) => setDeliveryText(e.target.value)}
        />
      </div>

      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={saving}
        onClick={() => void handleConfirmSubmit()}
      >
        {saving
          ? 'Confirming Final Bill...'
          : 'Confirm Final Bill & Unlock Customer Payment'}
      </Button>
    </div>
  );
}

/* ============================================================================
 * MANAGE ORDERS PANEL
 * ========================================================================== */
export function AdminOrdersSection({
  orders,
  onUpdateStatus,
  onUpdateDelivery,
  onConfirmPrice,
  onUpdatePayment,
}: {
  orders: ProductOrder[];
  onUpdateStatus: (
    orderId: string,
    status: ProductOrderStatus,
    adminNotes?: string,
    delivery?: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  onUpdateDelivery: (
    orderId: string,
    delivery: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  onConfirmPrice: (
    orderId: string,
    payload: AdminConfirmPriceInput
  ) => Promise<OrderMutationResult>;
  onUpdatePayment: (
    orderId: string,
    paymentStatus: OrderPaymentStatus
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [categoryFilter, setCategoryFilter] = useState<
    'All' | ProductOrderCategory
  >('All');
  const [statusFilter, setStatusFilter] = useState<
    'All' | ProductOrderStatus
  >('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openDeliveryOrderId, setOpenDeliveryOrderId] = useState<string | null>(
    null
  );
  const [statusNoticeByOrder, setStatusNoticeByOrder] = useState<
    Record<string, { type: 'success' | 'warning' | 'error'; text: string }>
  >({});

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((ord) => {
      if (
        categoryFilter !== 'All' &&
        !ord.items.some((item) => item.product_category === categoryFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'All' && ord.status !== statusFilter) {
        return false;
      }
      if (!q) return true;

      const matchesCustomer =
        ord.order_reference.toLowerCase().includes(q) ||
        ord.customer_name.toLowerCase().includes(q) ||
        (ord.customer_email ?? '').toLowerCase().includes(q) ||
        ord.customer_phone.toLowerCase().includes(q) ||
        ord.city.toLowerCase().includes(q) ||
        ord.pincode.toLowerCase().includes(q) ||
        (ord.tracking_number ?? '').toLowerCase().includes(q);

      const matchesItems = ord.items.some((it) => {
        const customText = formatCustomisationSummary(it.customisation)
          .join(' ')
          .toLowerCase();
        return (
          it.product_name.toLowerCase().includes(q) || customText.includes(q)
        );
      });

      return matchesCustomer || matchesItems;
    });
  }, [orders, categoryFilter, statusFilter, searchQuery]);

  async function handleStatusChange(
    orderId: string,
    nextStatus: ProductOrderStatus
  ) {
    const res = await onUpdateStatus(orderId, nextStatus);
    if (!res.ok) {
      setStatusNoticeByOrder((prev) => ({
        ...prev,
        [orderId]: {
          type: 'error',
          text: res.error ?? 'Could not update order status.',
        },
      }));
      return;
    }

    if (res.notification && res.notification.attempted && !res.notification.sent) {
      setStatusNoticeByOrder((prev) => ({
        ...prev,
        [orderId]: {
          type: 'warning',
          text: `Order updated to ${nextStatus}. ${res.notification?.reason ?? ''}`,
        },
      }));
      return;
    }

    if (res.notification && !res.notification.attempted && nextStatus !== 'Pending') {
      setStatusNoticeByOrder((prev) => ({
        ...prev,
        [orderId]: {
          type: 'warning',
          text: `Order updated to ${nextStatus}. ${res.notification?.reason ?? ''}`,
        },
      }));
      return;
    }

    setStatusNoticeByOrder((prev) => ({
      ...prev,
      [orderId]: {
        type: 'success',
        text: `Order status updated to ${nextStatus}${res.notification?.sent ? ' and customer email sent.' : '.'}`,
      },
    }));
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter orders by product category"
            className="flex flex-wrap gap-2"
          >
            {(['All', 'Mobile Covers', 'Press-On Nails'] as const).map(
              (cat) => {
                const selected = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-9 rounded-sm border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      selected
                        ? 'border-mocha bg-mocha text-white'
                        : 'border-mocha/20 bg-ivory text-mocha hover:border-mocha'
                    }`}
                  >
                    {cat === 'All' ? 'All Website Orders' : cat}
                  </button>
                );
              }
            )}
          </div>

          <div className="w-full sm:w-60">
            <SelectField
              id="admin-order-status-filter"
              label="Filter by Status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'All' | ProductOrderStatus)
              }
            >
              <option value="All">All Statuses</option>
              {PRODUCT_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </SelectField>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mocha-light" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order ID, customer name, email, phone, tracking #, city, or model..."
            aria-label="Search website orders"
            className="min-h-11 w-full rounded-sm border border-mocha/20 bg-white pl-10 pr-4 text-sm text-mocha placeholder:text-mocha-light/60 focus:border-champagne focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Matching Website Orders"
          description="Website checkout orders placed by customers for Mobile Covers and Press-On Nails appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const isDeliveryOpen = openDeliveryOrderId === order.id;
            const notice = statusNoticeByOrder[order.id];

            return (
              <article
                key={order.id}
                className="space-y-4 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-brand-hairline pb-4 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={getOrderBadgeTone(order.status)}>
                        {order.status}
                      </Badge>
                      <Badge tone={getPaymentBadgeTone(order.payment_status)}>
                        {order.payment_method} &bull; {order.payment_status}
                      </Badge>
                      {order.awaiting_price_confirmation && (
                        <Badge tone="rose">Awaiting Price Confirmation</Badge>
                      )}
                      <span className="font-mono text-xs font-semibold text-mocha">
                        {order.order_reference}
                      </span>
                      <span className="text-xs text-mocha-light">
                        {new Date(order.created_at).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <h3 className="font-editorial text-2xl font-semibold text-mocha">
                      {order.customer_name} &bull; {order.customer_phone}
                    </h3>
                    {order.customer_email && (
                      <p className="text-xs text-mocha-light">
                        Email: <strong className="text-mocha">{order.customer_email}</strong>
                      </p>
                    )}
                    <p className="text-xs text-mocha-light">
                      Delivery: {order.delivery_address}, {order.city} &ndash;{' '}
                      {order.pincode}
                      {order.order_notes ? ` • Notes: ${order.order_notes}` : ''}
                    </p>
                  </div>

                  <div className="text-left lg:text-right">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
                      Total Payable
                    </p>
                    <p className="text-xl font-semibold text-mocha">
                      {order.awaiting_price_confirmation
                        ? 'Awaiting Price Confirmation'
                        : formatInrPrice(order.total_amount, 'Awaiting Quote')}
                    </p>
                    {order.expected_delivery_date && (
                      <p className="mt-0.5 text-xs text-mocha-light">
                        Expected: <strong>{order.expected_delivery_date}</strong>
                      </p>
                    )}
                  </div>
                </div>

                {/* Bill & Payment Inspection Panel */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <OrderBillSummaryCard
                    compact
                    title="Order Bill Summary"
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
                    subtotalAmount={
                      order.subtotal_amount ?? order.total_amount
                    }
                    discountAmount={order.discount_amount ?? 0}
                    additionalCharges={order.additional_charges ?? 0}
                    deliveryCharge={order.delivery_charge ?? 0}
                    totalAmount={order.total_amount}
                    paymentMethod={order.payment_method}
                    paymentStatus={order.payment_status}
                    transactionRef={order.payment_transaction_ref}
                    paymentFailureReason={order.payment_failure_reason}
                  />

                  <div className="flex flex-col justify-between space-y-3 rounded-sm border border-brand-hairline bg-ivory/50 p-4 text-xs">
                    <div className="space-y-2">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                        <CreditCard className="h-3.5 w-3.5" />
                        Payment &amp; Collection Management
                      </p>
                      <div className="space-y-1 text-mocha">
                        <p>
                          <strong>Method:</strong> {order.payment_method}
                        </p>
                        <p>
                          <strong>Status:</strong> {order.payment_status}
                        </p>
                        {order.payment_method === 'COD' &&
                          !order.awaiting_price_confirmation && (
                            <p>
                              <strong>COD Amount to Collect:</strong>{' '}
                              {formatInrPrice(order.total_amount)}
                            </p>
                          )}
                        {order.payment_transaction_ref && (
                          <p className="break-all">
                            <strong>Transaction Reference:</strong>{' '}
                            <span className="font-mono">
                              {order.payment_transaction_ref}
                            </span>
                          </p>
                        )}
                        {order.payment_method === 'ONLINE' &&
                          order.razorpay_signature_verified && (
                            <p className="inline-flex items-center gap-1 font-medium text-mocha">
                              <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
                              Cryptographically verified via Razorpay signature
                            </p>
                          )}
                      </div>
                    </div>

                    {order.payment_method === 'ONLINE' && (
                      <div className="space-y-2 border-t border-brand-hairline pt-2.5">
                        <p className="text-[11px] text-mocha-light">
                          Online payments can only become <strong>Paid</strong>{' '}
                          via verified Razorpay webhook/signature. Manual override
                          to Paid is blocked.
                        </p>
                        {order.payment_status === 'Paid' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void onUpdatePayment(order.id, 'Refunded')
                            }
                          >
                            Mark Refunded
                          </Button>
                        )}
                      </div>
                    )}

                    {order.payment_method === 'COD' &&
                      !order.awaiting_price_confirmation && (
                        <div className="flex flex-wrap gap-2 border-t border-brand-hairline pt-2.5">
                          <Button
                            type="button"
                            variant={
                              order.payment_status === 'COD Collected'
                                ? 'primary'
                                : 'outline'
                            }
                            size="sm"
                            disabled={order.payment_status === 'COD Collected'}
                            onClick={() =>
                              void onUpdatePayment(order.id, 'COD Collected')
                            }
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            Mark COD Collected
                          </Button>
                          {order.payment_status === 'COD Collected' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void onUpdatePayment(order.id, 'COD Pending')
                              }
                            >
                              Revert to COD Pending
                            </Button>
                          )}
                        </div>
                      )}
                  </div>
                </div>

                {order.awaiting_price_confirmation &&
                  order.status !== 'Cancelled' && (
                    <PriceQuoteConfirmEditor
                      order={order}
                      onConfirmPrice={onConfirmPrice}
                    />
                  )}

                {/* Ordered Items */}
                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-4 rounded-sm border border-brand-hairline bg-ivory/60 p-4 sm:flex-row sm:items-center"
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
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="ivory">{item.product_category}</Badge>
                          <strong className="text-sm text-mocha">
                            {item.product_name}
                          </strong>
                        </div>
                        {item.customisation.kind === 'cover' ? (
                          <div className="space-y-0.5 text-mocha">
                            <p>
                              <strong>Mobile Model:</strong>{' '}
                              {item.customisation.mobileModel}
                            </p>
                            <p>
                              <strong>Customisation Requirements:</strong>{' '}
                              {item.customisation.customisationRequirements ||
                                'Standard design'}
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-0.5 text-mocha">
                            <p>
                              <strong>Nail Colour:</strong>{' '}
                              {item.customisation.colour === 'Custom Colour' &&
                              item.customisation.customColour
                                ? `Custom (${item.customisation.customColour})`
                                : item.customisation.colour}{' '}
                              &bull; <strong>Shape:</strong>{' '}
                              {item.customisation.shape} &bull;{' '}
                              <strong>Design:</strong>{' '}
                              {item.customisation.designStyle}
                              {item.customisation.customDesignNote
                                ? ` (${item.customisation.customDesignNote})`
                                : ''}
                            </p>
                            {item.customisation.additionalRequirements && (
                              <p>
                                <strong>Customisation Requirements:</strong>{' '}
                                {item.customisation.additionalRequirements}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="text-left text-xs sm:text-right">
                        <p className="text-mocha-light">
                          Qty:{' '}
                          <strong className="text-mocha">{item.quantity}</strong>{' '}
                          &bull; Unit:{' '}
                          <strong className="text-mocha">
                            {formatInrPrice(item.unit_price, 'Quote')}
                          </strong>
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-mocha">
                          Total: {formatInrPrice(item.line_total, 'Quote')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {notice && (
                  <div
                    role="status"
                    className={`abn-alert-enter rounded-sm border px-3 py-2 text-xs ${
                      notice.type === 'success'
                        ? 'border-champagne bg-champagne-soft/45 text-mocha'
                        : notice.type === 'warning'
                          ? 'border-gold-hairline bg-ivory-warm text-mocha'
                          : 'border-dusty-rose bg-dusty-rose-soft/60 text-mocha'
                    }`}
                  >
                    {notice.text}
                  </div>
                )}

                {/* Status Actions & Delivery Drawer Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-champagne">
                      Status:
                    </span>
                    {PRODUCT_ORDER_STATUSES.map((st) => (
                      <Button
                        key={st}
                        variant={order.status === st ? 'primary' : 'outline'}
                        size="sm"
                        disabled={order.status === st}
                        onClick={() => void handleStatusChange(order.id, st)}
                      >
                        {st}
                      </Button>
                    ))}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setOpenDeliveryOrderId(isDeliveryOpen ? null : order.id)
                    }
                  >
                    <Truck className="h-3.5 w-3.5 text-champagne" />
                    Delivery &amp; Tracking
                    {isDeliveryOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>

                {isDeliveryOpen && (
                  <DeliveryScheduleEditor
                    order={order}
                    onSaveDelivery={onUpdateDelivery}
                    onStatusAndDelivery={onUpdateStatus}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * DEDICATED DELIVERY MANAGEMENT PANEL
 * ========================================================================== */
export function AdminDeliverySection({
  orders,
  onUpdateStatus,
  onUpdateDelivery,
}: {
  orders: ProductOrder[];
  onUpdateStatus: (
    orderId: string,
    status: ProductOrderStatus,
    adminNotes?: string,
    delivery?: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
  onUpdateDelivery: (
    orderId: string,
    delivery: OrderDeliveryUpdateInput
  ) => Promise<OrderMutationResult>;
}) {
  const deliveryQueue = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled'),
    [orders]
  );

  if (deliveryQueue.length === 0) {
    return (
      <EmptyState
        title="No Active Orders for Delivery"
        description="Accepted orders ready for dispatch scheduling and courier tracking appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-5">
        <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
          Delivery Schedule &amp; Shipment Tracking
        </h2>
        <p className="mt-1 text-xs text-mocha-light">
          Set estimated dispatch dates, expected customer delivery dates, courier
          partners, tracking numbers, and delivery instructions. Customers see
          updates immediately inside My Account &rarr; My Orders.
        </p>
      </div>

      {deliveryQueue.map((order) => (
        <article
          key={order.id}
          className="space-y-4 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-mocha">
                  {order.order_reference}
                </span>
                <Badge tone={getOrderBadgeTone(order.status)}>
                  {order.status}
                </Badge>
              </div>
              <h3 className="mt-1 font-editorial text-xl font-semibold text-mocha">
                {order.customer_name} &bull; {order.customer_phone}
              </h3>
              <p className="text-xs text-mocha-light">
                {order.delivery_address}, {order.city} &ndash; {order.pincode}
              </p>
            </div>
            <p className="text-sm font-semibold text-mocha">
              {formatInrPrice(order.total_amount, 'Admin Quote')}
            </p>
          </div>

          <DeliveryScheduleEditor
            order={order}
            onSaveDelivery={onUpdateDelivery}
            onStatusAndDelivery={onUpdateStatus}
          />
        </article>
      ))}
    </div>
  );
}
