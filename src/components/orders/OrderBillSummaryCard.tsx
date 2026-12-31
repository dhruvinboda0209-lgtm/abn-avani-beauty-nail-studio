import { CreditCard, Info, ShieldCheck, Truck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatInrPrice } from '@/lib/validation';
import { getPaymentBadgeTone } from '@/services/orderService';
import type { OrderPaymentMethod, OrderPaymentStatus } from '@/types';

interface BillLineItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

interface OrderBillSummaryCardProps {
  title?: string;
  items: BillLineItem[];
  awaitingPriceConfirmation: boolean;
  subtotalAmount: number | null;
  discountAmount?: number;
  additionalCharges?: number;
  deliveryCharge: number;
  totalAmount: number | null;
  paymentMethod?: OrderPaymentMethod;
  paymentStatus?: OrderPaymentStatus;
  transactionRef?: string | null;
  paymentFailureReason?: string | null;
  compact?: boolean;
}

export function OrderBillSummaryCard({
  title = 'Order Bill Summary',
  items,
  awaitingPriceConfirmation,
  subtotalAmount,
  discountAmount = 0,
  additionalCharges = 0,
  deliveryCharge,
  totalAmount,
  paymentMethod,
  paymentStatus,
  transactionRef,
  paymentFailureReason,
  compact = false,
}: OrderBillSummaryCardProps) {
  return (
    <div
      aria-label={title}
      className={`rounded-sm border border-gold-hairline bg-ivory/75 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-hairline pb-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-champagne">
          {title}
        </p>
        {awaitingPriceConfirmation ? (
          <Badge tone="rose">Awaiting Price Confirmation</Badge>
        ) : paymentStatus ? (
          <Badge tone={getPaymentBadgeTone(paymentStatus)}>
            Payment: {paymentStatus}
          </Badge>
        ) : null}
      </div>

      {/* Itemized Price Breakdown */}
      <div className="space-y-2 border-b border-brand-hairline pb-3 text-xs">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-start justify-between gap-3 text-mocha"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium text-mocha">{item.name}</p>
              <p className="text-[11px] text-mocha-light">
                {formatInrPrice(item.unitPrice, 'Price on Consultation')} &times;{' '}
                {item.quantity}
              </p>
            </div>
            <span className="shrink-0 font-semibold text-mocha">
              {formatInrPrice(item.lineTotal, 'Quote Needed')}
            </span>
          </div>
        ))}
      </div>

      {awaitingPriceConfirmation ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-sm border border-dusty-rose/50 bg-white p-3.5 text-xs text-mocha">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-dusty-rose" />
            <div className="space-y-1">
              <p className="font-semibold text-mocha">
                Awaiting Price Confirmation
              </p>
              <p className="leading-relaxed text-mocha-light">
                One or more custom items are priced upon consultation and are
                never billed as ₹0. ABN Studio will review your design, confirm
                the final bill, and notify you before any payment is collected.
              </p>
            </div>
          </div>
          <div className="flex items-baseline justify-between border-t border-gold-hairline pt-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-mocha">
              Total Amount Payable
            </span>
            <span className="font-editorial text-lg font-semibold text-dusty-rose">
              Awaiting Studio Confirmation
            </span>
          </div>
        </div>
      ) : (
        <dl className="space-y-2 text-xs sm:text-sm">
          <div className="flex items-center justify-between text-mocha-light">
            <dt>Product Subtotal</dt>
            <dd className="font-medium text-mocha">
              {formatInrPrice(subtotalAmount, '₹0')}
            </dd>
          </div>

          <div className="flex items-center justify-between text-mocha-light">
            <dt>Discount</dt>
            <dd className="font-medium text-mocha">
              {discountAmount > 0 ? `-₹${discountAmount.toLocaleString('en-IN')}` : '₹0'}
            </dd>
          </div>

          {additionalCharges > 0 && (
            <div className="flex items-center justify-between text-mocha-light">
              <dt>Additional Customisation Charges</dt>
              <dd className="font-medium text-mocha">
                ₹{additionalCharges.toLocaleString('en-IN')}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between text-mocha-light">
            <dt>Delivery Charges</dt>
            <dd className="font-medium text-mocha">
              {deliveryCharge > 0
                ? `₹${deliveryCharge.toLocaleString('en-IN')}`
                : 'Free'}
            </dd>
          </div>

          <div className="mt-2 flex items-baseline justify-between border-t border-gold-hairline pt-3">
            <dt className="text-xs font-bold uppercase tracking-[0.14em] text-mocha">
              Total Amount Payable
            </dt>
            <dd className="font-editorial text-2xl font-bold text-mocha">
              {formatInrPrice(totalAmount, 'Pending Quote')}
            </dd>
          </div>
        </dl>
      )}

      {/* Payment Method / Transaction Reference Summary */}
      {paymentMethod && (
        <div className="rounded-sm border border-brand-hairline bg-white p-3 text-xs text-mocha space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-mocha">
              {paymentMethod === 'COD' ? (
                <Truck className="h-3.5 w-3.5 text-champagne" />
              ) : (
                <CreditCard className="h-3.5 w-3.5 text-champagne" />
              )}
              {paymentMethod === 'COD'
                ? 'Cash on Delivery (COD)'
                : paymentMethod === 'ONLINE'
                  ? 'Online Payment (Razorpay)'
                  : 'Quote Request'}
            </span>
            {paymentStatus && (
              <span className="font-semibold text-mocha">{paymentStatus}</span>
            )}
          </div>

          {paymentMethod === 'COD' && totalAmount !== null && (
            <p className="text-mocha-light">
              {paymentStatus === 'COD Collected'
                ? `Cash on Delivery collected: ₹${totalAmount.toLocaleString('en-IN')}.`
                : `Cash on Delivery – Pay ₹${totalAmount.toLocaleString('en-IN')} when your order arrives.`}
            </p>
          )}

          {paymentMethod === 'ONLINE' && transactionRef && (
            <p className="inline-flex items-center gap-1.5 text-mocha">
              <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
              <span>
                Transaction ID:{' '}
                <strong className="font-mono break-all">{transactionRef}</strong>
              </span>
            </p>
          )}

          {paymentStatus === 'Failed' && paymentFailureReason && (
            <p className="font-medium text-dusty-rose">
              {paymentFailureReason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
