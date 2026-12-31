import { TrendingUp } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type {
  AdminAnalyticsData,
  AdminDashboardStats,
} from '@/context/studioStore';
import { formatInrPrice } from '@/lib/validation';
import type {
  Appointment,
  MobileCoverProduct,
  PressOnNailProduct,
  ProductOrder,
} from '@/types';

export function AdminOverviewSection({
  mobileCovers,
  pressOnNails,
  productOrders,
  appointments,
  customerCount,
  adminStats,
  onNavigate,
}: {
  mobileCovers: MobileCoverProduct[];
  pressOnNails: PressOnNailProduct[];
  productOrders: ProductOrder[];
  appointments: Appointment[];
  customerCount: number;
  adminStats: AdminDashboardStats | null;
  onNavigate: (tab: 'orders' | 'products' | 'delivery' | 'analytics') => void;
}) {
  const totalProducts =
    adminStats?.totalProducts ?? mobileCovers.length + pressOnNails.length;
  const totalOrders = adminStats?.totalOrders ?? productOrders.length;
  const pendingOrders =
    adminStats?.pendingOrders ??
    productOrders.filter((o) => o.status === 'Pending').length;
  const acceptedOrders =
    adminStats?.acceptedOrders ??
    productOrders.filter((o) => o.status === 'Accepted').length;
  const inProductionOrders =
    adminStats?.inProductionOrders ??
    productOrders.filter((o) => o.status === 'In Production').length;
  const readyForDeliveryOrders =
    adminStats?.readyForDeliveryOrders ??
    productOrders.filter((o) => o.status === 'Ready for Delivery').length;
  const completedOrders =
    adminStats?.completedOrders ??
    productOrders.filter((o) => o.status === 'Delivered').length;
  const totalCustomers = adminStats?.totalCustomers ?? customerCount;

  const metrics = [
    { label: 'Total Products', value: totalProducts },
    { label: 'Total Orders', value: totalOrders },
    { label: 'Pending Orders', value: pendingOrders },
    { label: 'Accepted Orders', value: acceptedOrders },
    { label: 'Orders In Production', value: inProductionOrders },
    { label: 'Ready for Delivery', value: readyForDeliveryOrders },
    { label: 'Completed Orders', value: completedOrders },
    { label: 'Total Customers', value: totalCustomers },
  ] as const;

  const recentOrders = productOrders.slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:p-5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
              {metric.label}
            </p>
            <p className="mt-1.5 font-editorial text-3xl font-semibold text-mocha sm:text-4xl">
              <AnimatedNumber value={metric.value} />
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-hairline pb-3">
          <div>
            <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
              Recent Customer Orders
            </h2>
            <p className="text-xs text-mocha-light">
              Studio Appointments logged: {adminStats?.totalAppointments ?? appointments.length}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('orders')}
            >
              Manage Orders
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('analytics')}
            >
              View Analytics
            </Button>
          </div>
        </div>

        {recentOrders.length === 0 ? (
          <p className="pt-4 text-sm text-mocha-light">
            No customer orders have been placed yet.
          </p>
        ) : (
          <div className="divide-y divide-brand-hairline pt-2">
            {recentOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-col justify-between gap-2 py-3 text-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <div>
                    <span className="font-mono text-xs font-semibold text-mocha">
                      {ord.order_reference}
                    </span>{' '}
                    &bull; <strong>{ord.customer_name}</strong> ({ord.city})
                  </div>
                  <p className="text-xs text-mocha-light">
                    {ord.items.map((i) => `${i.product_name} × ${i.quantity}`).join(', ')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {ord.expected_delivery_date && (
                    <span className="text-xs text-mocha-light">
                      Est. Delivery: <strong>{ord.expected_delivery_date}</strong>
                    </span>
                  )}
                  <Badge tone={ord.status === 'Cancelled' ? 'neutral' : 'gold'}>
                    {ord.status}
                  </Badge>
                  <span className="font-semibold text-mocha">
                    {formatInrPrice(ord.total_amount, 'Quote')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminAnalyticsSection({
  analytics,
  orders,
  productCount,
  onRefresh,
}: {
  analytics: AdminAnalyticsData | null;
  orders: ProductOrder[];
  productCount: number;
  onRefresh: () => Promise<void>;
}) {
  const totalOrders = analytics?.totalOrders ?? orders.length;
  const pendingOrders =
    analytics?.pendingOrders ??
    orders.filter((o) => o.status === 'Pending').length;
  const completedOrders =
    analytics?.completedOrders ??
    orders.filter((o) => o.status === 'Delivered').length;
  const totalProducts = analytics?.totalProducts ?? productCount;
  const totalRevenue =
    analytics?.totalRevenue ??
    orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((s, o) => s + (o.total_amount ?? 0), 0);

  const monthlyRows = analytics?.monthlyOrders ?? [];
  const bestSellers = analytics?.bestSellingProducts ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:p-5">
        <div>
          <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
            Reports &amp; Store Analytics
          </h2>
          <p className="text-xs text-mocha-light">
            Calculated live from recorded MongoDB orders and catalog inventory.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void onRefresh()}>
          <TrendingUp className="h-3.5 w-3.5" />
          Refresh Metrics
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <div className="rounded-sm border border-gold-hairline bg-white p-4 shadow-soft">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
            Recorded Revenue
          </p>
          <p className="mt-1.5 font-editorial text-2xl font-semibold text-mocha sm:text-3xl">
            {formatInrPrice(totalRevenue, '₹0')}
          </p>
        </div>
        <div className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-4 shadow-soft">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
            Total Orders
          </p>
          <p className="mt-1.5 font-editorial text-2xl font-semibold text-mocha sm:text-3xl">
            <AnimatedNumber value={totalOrders} />
          </p>
        </div>
        <div className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-4 shadow-soft">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
            Pending Orders
          </p>
          <p className="mt-1.5 font-editorial text-2xl font-semibold text-mocha sm:text-3xl">
            <AnimatedNumber value={pendingOrders} />
          </p>
        </div>
        <div className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-4 shadow-soft">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
            Delivered Orders
          </p>
          <p className="mt-1.5 font-editorial text-2xl font-semibold text-mocha sm:text-3xl">
            <AnimatedNumber value={completedOrders} />
          </p>
        </div>
        <div className="abn-card-lift rounded-sm border border-gold-hairline bg-white p-4 shadow-soft">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
            Total Products
          </p>
          <p className="mt-1.5 font-editorial text-2xl font-semibold text-mocha sm:text-3xl">
            <AnimatedNumber value={totalProducts} />
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-sm border border-brand-hairline bg-white p-5 shadow-soft">
          <h3 className="font-editorial text-xl font-semibold text-mocha">
            Monthly Order &amp; Revenue Breakdown
          </h3>
          {monthlyRows.length === 0 ? (
            <p className="mt-4 text-sm text-mocha-light">
              No monthly order history recorded yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-brand-hairline text-[11px] uppercase tracking-[0.12em] text-champagne">
                  <tr>
                    <th className="py-2 pr-4">Month</th>
                    <th className="py-2 pr-4">Orders</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-hairline">
                  {monthlyRows.map((row) => (
                    <tr key={row.month}>
                      <td className="py-2.5 pr-4 font-semibold text-mocha">
                        {row.month}
                      </td>
                      <td className="py-2.5 pr-4 text-mocha-light">
                        {row.orders}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-mocha">
                        {formatInrPrice(row.revenue, '₹0')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-sm border border-brand-hairline bg-white p-5 shadow-soft">
          <h3 className="font-editorial text-xl font-semibold text-mocha">
            Best-Selling Products
          </h3>
          {bestSellers.length === 0 ? (
            <p className="mt-4 text-sm text-mocha-light">
              Best-selling products will appear once customer orders are placed.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-brand-hairline text-[11px] uppercase tracking-[0.12em] text-champagne">
                  <tr>
                    <th className="py-2 pr-4">Product</th>
                    <th className="py-2 pr-3">Units</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-hairline">
                  {bestSellers.map((prod) => (
                    <tr key={`${prod.productId}-${prod.productName}`}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-mocha">
                          {prod.productName}
                        </p>
                        <p className="text-[11px] text-mocha-light">
                          {prod.productCategory}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-mocha">
                        {prod.unitsSold}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-mocha">
                        {formatInrPrice(prod.revenue, 'Quote')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
