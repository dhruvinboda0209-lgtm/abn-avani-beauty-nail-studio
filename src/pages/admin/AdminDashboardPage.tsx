import { useState } from 'react';
import {
  BarChart3,
  Calendar,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Palette,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Container } from '@/components/ui/Container';
import { LoadingState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useStudioData } from '@/context/studioStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  AdminChangePasswordSection,
  AdminCustomersPanel,
  AdminProfileSection,
} from '@/pages/admin/AdminAccountPanels';
import {
  AdminAnalyticsSection,
  AdminOverviewSection,
} from '@/pages/admin/AdminAnalyticsPanel';
import {
  AdminAppointmentsSection,
  AdminCategoriesSection,
  AdminProductsSection,
  AdminServicesSection,
} from '@/pages/admin/AdminCatalogPanels';
import {
  AdminDeliverySection,
  AdminOrdersSection,
} from '@/pages/admin/AdminOrdersDeliveryPanels';

type AdminSidebarTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'delivery'
  | 'analytics'
  | 'services'
  | 'appointments'
  | 'profile'
  | 'password';

export function AdminDashboardPage() {
  useDocumentTitle('Admin Portal Dashboard');

  const {
    loading,
    isAuthenticated,
    isAdmin,
    user,
    profile,
    signOut,
    updateProfile,
    updatePassword,
  } = useAuth();
  const {
    productOrders,
    updateProductOrderStatus,
    updateProductOrderDelivery,
    confirmAdminOrderPrice,
    updateAdminOrderPayment,
    appointments,
    updateAppointmentStatus,
    mobileCovers,
    saveMobileCover,
    deleteMobileCover,
    pressOnNails,
    savePressOnNail,
    deletePressOnNail,
    studioServices,
    saveStudioService,
    deleteStudioService,
    customers,
    updateCustomerAccountStatus,
    adminStats,
    adminAnalytics,
    refreshAdminAnalytics,
    settings,
    updateSettings,
  } = useStudioData();

  const [activeTab, setActiveTab] = useState<AdminSidebarTab>('dashboard');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  const customerCount = customers.filter((c) => c.role === 'customer').length;
  const totalProductsCount = mobileCovers.length + pressOnNails.length;

  if (loading) {
    return (
      <section className="py-16">
        <Container className="max-w-3xl">
          <LoadingState
            title="Verifying Admin Permissions"
            description="Checking administrator permissions..."
          />
        </Container>
      </section>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/account?notice=admin-denied" replace />;
  }

  const sidebarItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'products' as const,
      label: `Manage Products (${totalProductsCount})`,
      icon: Palette,
    },
    { id: 'categories' as const, label: 'Manage Categories', icon: FolderTree },
    {
      id: 'orders' as const,
      label: `Manage Orders (${productOrders.length})`,
      icon: Package,
    },
    {
      id: 'customers' as const,
      label: `Customer Management (${customerCount})`,
      icon: Users,
    },
    { id: 'delivery' as const, label: 'Delivery Management', icon: Truck },
    { id: 'analytics' as const, label: 'Reports and Analytics', icon: BarChart3 },
    {
      id: 'services' as const,
      label: `Studio Services (${studioServices.length})`,
      icon: Sparkles,
    },
    {
      id: 'appointments' as const,
      label: `Appointments (${appointments.length})`,
      icon: Calendar,
    },
    { id: 'profile' as const, label: 'Admin Profile', icon: UserCheck },
    { id: 'password' as const, label: 'Change Password', icon: Lock },
  ];

  const activeItemLabel =
    sidebarItems.find((i) => i.id === activeTab)?.label ?? 'Dashboard';

  function selectTab(nextTab: AdminSidebarTab) {
    setActiveTab(nextTab);
    setSidebarOpenMobile(false);
  }

  return (
    <section className="py-6 sm:py-10">
      <Container className="space-y-6">
        {/* Top Portal Header */}
        <div className="flex flex-col justify-between gap-4 rounded-sm border border-gold-hairline bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:p-6">
          <div className="space-y-1">
            <Badge tone="gold">
              <ShieldCheck className="h-3 w-3 text-champagne" />
              ABN Admin Portal
            </Badge>
            <h1 className="font-editorial text-[26px] font-semibold leading-tight text-mocha sm:text-3xl">
              Studio Operations, Catalog &amp; Orders
            </h1>
            <p className="break-all text-xs text-mocha-light">
              Signed in as:{' '}
              <strong className="text-mocha">{user?.email}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile((o) => !o)}
              aria-expanded={sidebarOpenMobile}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-sm border border-mocha/25 bg-ivory px-4 text-xs font-semibold uppercase tracking-[0.1em] text-mocha cursor-pointer"
            >
              {sidebarOpenMobile ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
              {activeItemLabel}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Responsive Sidebar Navigation */}
          <aside
            aria-label="Admin portal sidebar"
            className={`lg:col-span-3 ${
              sidebarOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="sticky top-24 rounded-sm border border-gold-hairline bg-white p-3 shadow-soft">
              <nav role="tablist" aria-label="Admin sections" className="space-y-1">
                {sidebarItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectTab(item.id)}
                      className={`flex min-h-10 w-full items-center gap-2.5 rounded-sm px-3 py-2 text-left text-xs font-semibold tracking-[0.04em] transition-colors cursor-pointer ${
                        active
                          ? 'bg-mocha text-white shadow-soft'
                          : 'text-mocha-light hover:bg-ivory hover:text-mocha'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-champagne' : 'text-champagne'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}

                <div className="my-2 border-t border-brand-hairline pt-2">
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-sm px-3 py-2 text-left text-xs font-semibold text-mocha hover:bg-dusty-rose-soft/50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 shrink-0 text-dusty-rose" />
                    <span>Logout</span>
                  </button>
                </div>
              </nav>
            </div>
          </aside>

          {/* Main Admin Workspace */}
          <div key={activeTab} className="abn-fade-in min-w-0 lg:col-span-9">
            {activeTab === 'dashboard' && (
              <AdminOverviewSection
                mobileCovers={mobileCovers}
                pressOnNails={pressOnNails}
                productOrders={productOrders}
                appointments={appointments}
                customerCount={customerCount}
                adminStats={adminStats}
                onNavigate={(next) => selectTab(next)}
              />
            )}

            {activeTab === 'products' && (
              <AdminProductsSection
                covers={mobileCovers}
                pressOns={pressOnNails}
                settings={settings}
                onSaveCover={saveMobileCover}
                onDeleteCover={deleteMobileCover}
                onSavePressOn={savePressOnNail}
                onDeletePressOn={deletePressOnNail}
              />
            )}

            {activeTab === 'categories' && (
              <AdminCategoriesSection
                settings={settings}
                onSaveSettings={updateSettings}
              />
            )}

            {activeTab === 'orders' && (
              <AdminOrdersSection
                orders={productOrders}
                onUpdateStatus={updateProductOrderStatus}
                onUpdateDelivery={updateProductOrderDelivery}
                onConfirmPrice={confirmAdminOrderPrice}
                onUpdatePayment={updateAdminOrderPayment}
              />
            )}

            {activeTab === 'delivery' && (
              <AdminDeliverySection
                orders={productOrders}
                onUpdateStatus={updateProductOrderStatus}
                onUpdateDelivery={updateProductOrderDelivery}
              />
            )}

            {activeTab === 'customers' && (
              <AdminCustomersPanel
                customers={customers}
                orders={productOrders}
                onToggleStatus={updateCustomerAccountStatus}
              />
            )}

            {activeTab === 'analytics' && (
              <AdminAnalyticsSection
                analytics={adminAnalytics}
                orders={productOrders}
                productCount={totalProductsCount}
                onRefresh={refreshAdminAnalytics}
              />
            )}

            {activeTab === 'services' && (
              <AdminServicesSection
                services={studioServices}
                onSave={saveStudioService}
                onDelete={deleteStudioService}
              />
            )}

            {activeTab === 'appointments' && (
              <AdminAppointmentsSection
                appointments={appointments}
                onUpdateStatus={updateAppointmentStatus}
              />
            )}

            {activeTab === 'profile' && (
              <AdminProfileSection
                profile={profile}
                email={user?.email ?? ''}
                onSaveProfile={updateProfile}
              />
            )}

            {activeTab === 'password' && (
              <AdminChangePasswordSection onChangePassword={updatePassword} />
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
