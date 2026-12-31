import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  MOBILE_COVER_PRODUCTS,
  PRESS_ON_NAIL_PRODUCTS,
  STUDIO_SERVICES,
} from '@/data/catalogData';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';

// Test-only in-memory MERN REST API simulator verifying Axios calls, RBAC, MongoDB pricing & uploads
const mockApiState = vi.hoisted(() => ({
  currentUser: null as {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    role: 'customer' | 'admin';
    is_active?: boolean;
    created_at: string;
    updated_at: string;
  } | null,
  profiles: new Map<
    string,
    {
      id: string;
      full_name: string;
      email: string;
      phone: string;
      role: 'customer' | 'admin';
      is_active?: boolean;
      created_at: string;
      updated_at: string;
    }
  >(),
  addresses: [] as Array<Record<string, unknown>>,
  orders: [] as Array<{
    id: string;
    user_id: string;
    order_reference: string;
    customer_name: string;
    customer_phone: string;
    customer_email?: string | null;
    delivery_address: string;
    city: string;
    pincode: string;
    order_notes: string | null;
    payment_method: string;
    payment_status: string;
    payment_transaction_ref?: string | null;
    razorpay_order_id?: string | null;
    razorpay_payment_id?: string | null;
    razorpay_signature_verified?: boolean;
    payment_failure_reason?: string | null;
    subtotal_amount: number | null;
    discount_amount: number;
    additional_charges: number;
    delivery_charge: number;
    total_amount: number | null;
    awaiting_price_confirmation?: boolean;
    status: string;
    accepted_at?: string | null;
    estimated_dispatch_date?: string | null;
    expected_delivery_date?: string | null;
    courier_name?: string | null;
    tracking_number?: string | null;
    delivery_notes?: string | null;
    status_history?: Array<{
      status: string;
      updated_at: string;
      note: string | null;
    }>;
    created_at: string;
    updated_at: string;
    items: Array<Record<string, unknown>>;
  }>,
  appointments: [] as Array<Record<string, unknown>>,
  covers: [] as Array<Record<string, unknown>>,
  pressOns: [] as Array<Record<string, unknown>>,
  uploadedFiles: [] as string[],
}));

vi.mock('@/lib/api', () => {
  function apiError(status: number, message: string) {
    const err = new Error(message) as Error & {
      isAxiosError: boolean;
      response: { status: number; data: { ok: boolean; message: string } };
    };
    err.isAxiosError = true;
    err.response = { status, data: { ok: false, message } };
    return err;
  }

  return {
    getApiBaseUrl: () => 'http://localhost:5000/api',
    isConnectivityOrServerOutage: () => false,
    extractApiError: (err: unknown, fallback = 'Request failed') => {
      if (err instanceof Error && err.message) return err.message;
      return fallback;
    },
    api: {
      get: async (url: string, config?: { params?: Record<string, string> }) => {
        if (url === '/health') {
          return { status: 200, data: { ok: true, database: 'connected' } };
        }
        if (url === '/auth/reset-password/validate') {
          const token = String(config?.params?.token || '');
          if (token === 'valid-reset-token-123456') {
            return { status: 200, data: { ok: true } };
          }
          throw apiError(
            400,
            'This password recovery link is invalid or has expired.'
          );
        }
        if (url === '/auth/me') {
          if (!mockApiState.currentUser) {
            throw apiError(401, 'Not authenticated');
          }
          return {
            status: 200,
            data: {
              ok: true,
              user: mockApiState.currentUser,
              addresses: mockApiState.addresses.filter(
                (a) => a.user_id === mockApiState.currentUser?.id
              ),
            },
          };
        }
        if (url === '/products') {
          return {
            status: 200,
            data: {
              ok: true,
              products: [...mockApiState.covers, ...mockApiState.pressOns],
            },
          };
        }
        if (url === '/services') {
          return {
            status: 200,
            data: { ok: true, services: STUDIO_SERVICES },
          };
        }
        if (url === '/settings') {
          return {
            status: 200,
            data: { ok: true, settings: DEFAULT_BUSINESS_SETTINGS },
          };
        }
        if (url === '/orders/my') {
          const uid = mockApiState.currentUser?.id;
          return {
            status: 200,
            data: {
              ok: true,
              orders: mockApiState.orders.filter((o) => o.user_id === uid),
            },
          };
        }
        if (url === '/appointments/my') {
          const uid = mockApiState.currentUser?.id;
          return {
            status: 200,
            data: {
              ok: true,
              appointments: mockApiState.appointments.filter(
                (a) => a.user_id === uid
              ),
            },
          };
        }
        if (url === '/appointments/availability') {
          return {
            status: 200,
            data: { ok: true, isDateOpen: true, unavailableSlots: [] },
          };
        }
        if (url === '/admin/dashboard') {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          return {
            status: 200,
            data: {
              ok: true,
              stats: {
                totalProducts:
                  mockApiState.covers.length + mockApiState.pressOns.length,
                totalPressOnNails: mockApiState.pressOns.length,
                totalMobileCovers: mockApiState.covers.length,
                totalStock: 21,
                totalCustomers: Array.from(
                  mockApiState.profiles.values()
                ).filter((p) => p.role === 'customer').length,
                totalOrders: mockApiState.orders.length,
                pendingOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Pending'
                ).length,
                acceptedOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Accepted'
                ).length,
                inProductionOrders: mockApiState.orders.filter(
                  (o) => o.status === 'In Production'
                ).length,
                readyForDeliveryOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Ready for Delivery'
                ).length,
                completedOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Delivered'
                ).length,
                totalAppointments: mockApiState.appointments.length,
                pendingAppointments: 0,
              },
            },
          };
        }
        if (url === '/admin/analytics') {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const validOrders = mockApiState.orders.filter(
            (o) => o.status !== 'Cancelled'
          );
          const totalRevenue = validOrders.reduce(
            (sum, o) => sum + (o.total_amount ?? 0),
            0
          );
          return {
            status: 200,
            data: {
              ok: true,
              analytics: {
                totalOrders: mockApiState.orders.length,
                pendingOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Pending'
                ).length,
                completedOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Delivered'
                ).length,
                cancelledOrders: mockApiState.orders.filter(
                  (o) => o.status === 'Cancelled'
                ).length,
                totalProducts:
                  mockApiState.covers.length + mockApiState.pressOns.length,
                pressOnCount: mockApiState.pressOns.length,
                mobileCoverCount: mockApiState.covers.length,
                totalRevenue,
                monthlyOrders: [
                  {
                    month: '2026-12',
                    orders: validOrders.length,
                    revenue: totalRevenue,
                  },
                ],
                bestSellingProducts: [
                  {
                    productId: 'prod-1',
                    productName: 'Silver Radha Krishna Cover',
                    productCategory: 'Mobile Covers',
                    unitsSold: 1,
                    revenue: 800,
                  },
                ],
              },
            },
          };
        }
        if (url === '/admin/products') {
          return {
            status: 200,
            data: {
              ok: true,
              products: [...mockApiState.covers, ...mockApiState.pressOns],
            },
          };
        }
        if (url === '/admin/services') {
          return {
            status: 200,
            data: { ok: true, services: STUDIO_SERVICES },
          };
        }
        if (url === '/admin/orders') {
          return {
            status: 200,
            data: { ok: true, orders: mockApiState.orders },
          };
        }
        if (url === '/admin/appointments') {
          return {
            status: 200,
            data: { ok: true, appointments: mockApiState.appointments },
          };
        }
        if (url === '/admin/customers') {
          return {
            status: 200,
            data: {
              ok: true,
              customers: Array.from(mockApiState.profiles.values()),
            },
          };
        }
        throw apiError(404, `Mock GET not handled: ${url}`);
      },

      post: async (url: string, body?: Record<string, unknown>) => {
        if (url === '/auth/register') {
          const email = String(body?.email || '').toLowerCase();
          if (
            Array.from(mockApiState.profiles.values()).some(
              (p) => p.email === email
            )
          ) {
            throw apiError(
              409,
              'An account with this email is already registered.'
            );
          }
          const uid = '65f999999999999999999999';
          const user = {
            id: uid,
            full_name: String(body?.fullName || 'Customer'),
            email,
            phone: String(body?.phone || ''),
            role: 'customer' as const,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          mockApiState.profiles.set(uid, user);
          mockApiState.currentUser = user;
          return { status: 201, data: { ok: true, user, addresses: [] } };
        }

        if (url === '/auth/login') {
          const email = String(body?.email || '').toLowerCase();
          const password = String(body?.password || '');
          const found = Array.from(mockApiState.profiles.values()).find(
            (p) => p.email === email
          );
          if (!found || password === 'WrongPass1!') {
            throw apiError(
              401,
              'Incorrect email address or password. Please check and try again.'
            );
          }
          if (found.is_active === false) {
            throw apiError(
              403,
              'Your account has been deactivated. Please contact Avani Beauty Studio.'
            );
          }
          mockApiState.currentUser = found;
          return { status: 200, data: { ok: true, user: found, addresses: [] } };
        }

        if (url === '/auth/admin/login') {
          const email = String(body?.email || '').toLowerCase();
          const found = Array.from(mockApiState.profiles.values()).find(
            (p) => p.email === email
          );
          if (!found) {
            throw apiError(401, 'Invalid administrator credentials.');
          }
          if (found.role !== 'admin') {
            throw apiError(
              403,
              'Access denied. Only authorised ABN administrators can sign in to the Admin Portal.'
            );
          }
          mockApiState.currentUser = found;
          return { status: 200, data: { ok: true, user: found } };
        }

        if (url === '/auth/logout') {
          mockApiState.currentUser = null;
          return { status: 200, data: { ok: true } };
        }

        if (url === '/auth/forgot-password') {
          return { status: 200, data: { ok: true } };
        }

        if (url === '/auth/reset-password') {
          const token = String(body?.token || '');
          if (token !== 'valid-reset-token-123456') {
            throw apiError(
              400,
              'This password reset link is invalid or has expired.'
            );
          }
          return { status: 200, data: { ok: true } };
        }

        if (url === '/orders') {
          if (!mockApiState.currentUser) {
            throw apiError(401, 'Please sign in before placing an order.');
          }
          const rawItems = (body?.items as Array<Record<string, unknown>>) || [];
          const items = rawItems.map((it, idx) => {
            const cover = mockApiState.covers.find(
              (c) => c.id === it.productId
            );
            const unitPrice = (cover?.price as number | null) ?? 800;
            const qty = Number(it.quantity || 1);
            return {
              id: `oi-${idx}`,
              order_id: 'ord-new',
              product_id: String(it.productId),
              product_category: 'Mobile Covers',
              product_name: (cover?.name as string) ?? 'Cover',
              product_image: '/images/covers/silver-radha-krishna-traditional-cover.webp',
              quantity: qty,
              unit_price: unitPrice,
              line_total: unitPrice * qty,
              customisation: it.customisation,
            };
          });
          const subtotal = items.reduce((s, i) => s + (i.line_total ?? 0), 0);
          const deliveryCharge = 50;
          const total = subtotal + deliveryCharge;
          const createdOrder = {
            id: 'ord-new',
            user_id: mockApiState.currentUser.id,
            order_reference: 'ABN-ORD-261230-TEST1',
            customer_name: String(body?.customerName || ''),
            customer_phone: String(body?.customerPhone || ''),
            customer_email: String(body?.customerEmail || ''),
            delivery_address: String(body?.deliveryAddress || ''),
            city: String(body?.city || ''),
            pincode: String(body?.pincode || ''),
            order_notes: (body?.orderNotes as string) || null,
            payment_method: 'COD',
            payment_status: 'COD Pending',
            subtotal_amount: subtotal,
            discount_amount: 0,
            additional_charges: 0,
            delivery_charge: deliveryCharge,
            total_amount: total,
            awaiting_price_confirmation: false,
            status: 'Pending',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items,
          };
          mockApiState.orders.unshift(createdOrder);
          return { status: 201, data: { ok: true, order: createdOrder } };
        }

        if (url === '/orders/razorpay/create') {
          if (!mockApiState.currentUser) {
            throw apiError(401, 'Please sign in first.');
          }
          return {
            status: 200,
            data: {
              ok: true,
              keyId: 'rzp_test_mock123456',
              mode: 'test',
              razorpayOrderId: 'order_rzp_ui_1',
              amountPaise: 85000,
              currency: 'INR',
              bill: {
                subtotalAmount: 800,
                discountAmount: 0,
                additionalCharges: 0,
                deliveryCharge: 50,
                totalAmount: 850,
              },
            },
          };
        }

        if (url === '/orders/razorpay/verify') {
          const verifiedOrder = {
            id: 'ord-rzp-1',
            user_id: mockApiState.currentUser?.id ?? 'cust',
            order_reference: 'ABN-ORD-RZP-100',
            customer_name: 'Kavya Patel',
            customer_phone: '9876543210',
            delivery_address: '12 Heritage Residency, Tankara Road',
            city: 'Tankara',
            pincode: '363650',
            order_notes: null,
            payment_method: 'ONLINE',
            payment_status: 'Paid',
            payment_transaction_ref: String(body?.razorpay_payment_id || 'pay_ui_1'),
            razorpay_signature_verified: true,
            subtotal_amount: 800,
            discount_amount: 0,
            additional_charges: 0,
            delivery_charge: 50,
            total_amount: 850,
            awaiting_price_confirmation: false,
            status: 'Pending',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            items: [],
          };
          mockApiState.orders.unshift(verifiedOrder);
          return { status: 201, data: { ok: true, order: verifiedOrder } };
        }

        if (url === '/orders/razorpay/failure') {
          return { status: 200, data: { ok: true } };
        }

        if (url === '/admin/upload') {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const path = `covers/${Date.now()}.webp`;
          mockApiState.uploadedFiles.push(path);
          return {
            status: 201,
            data: {
              ok: true,
              url: `https://res.cloudinary.com/abn-studio/image/upload/v1/${path}`,
              publicId: `abn-studio/${path}`,
            },
          };
        }

        if (url === '/admin/products') {
          return {
            status: 201,
            data: { ok: true, product: { ...body, id: `65fa${Date.now()}` } },
          };
        }

        throw apiError(404, `Mock POST not handled: ${url}`);
      },

      put: async (url: string, body?: Record<string, unknown>) => {
        if (url === '/users/password') {
          if (body?.currentPassword !== 'KavyaPass1') {
            throw apiError(400, 'Your current password is incorrect.');
          }
          return { status: 200, data: { ok: true } };
        }
        return {
          status: 200,
          data: { ok: true, product: body, service: body, user: body },
        };
      },

      patch: async (url: string, body?: Record<string, unknown>) => {
        const orderStatusMatch = url.match(/^\/admin\/orders\/(.+)\/status$/);
        if (orderStatusMatch) {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const oid = orderStatusMatch[1];
          let updatedOrder = null;
          const nextStatus = String(body?.status || '');
          mockApiState.orders = mockApiState.orders.map((o) => {
            if (o.id === oid) {
              const nowIso = new Date().toISOString();
              updatedOrder = {
                ...o,
                status: nextStatus || o.status,
                accepted_at:
                  nextStatus === 'Accepted' && !o.accepted_at
                    ? nowIso
                    : o.accepted_at,
                estimated_dispatch_date:
                  (body?.estimatedDispatchDate as string | null) ??
                  o.estimated_dispatch_date ??
                  null,
                expected_delivery_date:
                  (body?.expectedDeliveryDate as string | null) ??
                  o.expected_delivery_date ??
                  null,
                courier_name:
                  (body?.courierName as string | null) ?? o.courier_name ?? null,
                tracking_number:
                  (body?.trackingNumber as string | null) ??
                  o.tracking_number ??
                  null,
                delivery_notes:
                  (body?.deliveryNotes as string | null) ??
                  o.delivery_notes ??
                  null,
                status_history: [
                  ...(o.status_history ?? []),
                  {
                    status: nextStatus || o.status,
                    updated_at: nowIso,
                    note: (body?.adminNotes as string) || null,
                  },
                ],
                updated_at: nowIso,
              };
              return updatedOrder;
            }
            return o;
          });
          return {
            status: 200,
            data: {
              ok: true,
              order: updatedOrder,
              notification: {
                attempted: true,
                sent: false,
                reason: 'SMTP email service not configured yet.',
              },
            },
          };
        }

        const orderDeliveryMatch = url.match(/^\/admin\/orders\/(.+)\/delivery$/);
        if (orderDeliveryMatch) {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const oid = orderDeliveryMatch[1];
          let updatedOrder = null;
          mockApiState.orders = mockApiState.orders.map((o) => {
            if (o.id === oid) {
              updatedOrder = {
                ...o,
                estimated_dispatch_date:
                  (body?.estimatedDispatchDate as string | null) ?? null,
                expected_delivery_date:
                  (body?.expectedDeliveryDate as string | null) ?? null,
                courier_name: (body?.courierName as string | null) ?? null,
                tracking_number: (body?.trackingNumber as string | null) ?? null,
                delivery_notes: (body?.deliveryNotes as string | null) ?? null,
                updated_at: new Date().toISOString(),
              };
              return updatedOrder;
            }
            return o;
          });
          return {
            status: 200,
            data: {
              ok: true,
              order: updatedOrder,
              notification: {
                attempted: Boolean(body?.notifyCustomer),
                sent: false,
                reason: 'SMTP email service not configured yet.',
              },
            },
          };
        }

        const orderPaymentMatch = url.match(/^\/admin\/orders\/(.+)\/payment$/);
        if (orderPaymentMatch) {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const oid = orderPaymentMatch[1];
          let updatedOrder = null;
          mockApiState.orders = mockApiState.orders.map((o) => {
            if (o.id === oid) {
              updatedOrder = {
                ...o,
                payment_status: String(body?.paymentStatus || o.payment_status),
              };
              return updatedOrder;
            }
            return o;
          });
          return { status: 200, data: { ok: true, order: updatedOrder } };
        }

        const customerStatusMatch = url.match(
          /^\/admin\/customers\/(.+)\/status$/
        );
        if (customerStatusMatch) {
          if (mockApiState.currentUser?.role !== 'admin') {
            throw apiError(403, 'Admin required');
          }
          const cid = customerStatusMatch[1];
          const existing = mockApiState.profiles.get(cid);
          if (!existing) {
            throw apiError(404, 'Customer not found.');
          }
          const updated = {
            ...existing,
            is_active: Boolean(body?.isActive),
            updated_at: new Date().toISOString(),
          };
          mockApiState.profiles.set(cid, updated);
          return { status: 200, data: { ok: true, customer: updated } };
        }

        return { status: 200, data: { ok: true } };
      },

      delete: async () => ({ status: 200, data: { ok: true } }),
    },
  };
});

import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { StudioProvider } from '@/context/StudioContext';
import { MainLayout } from '@/layouts/MainLayout';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { CustomerDashboardPage } from '@/pages/account/CustomerDashboardPage';
import { CustomerLoginPage } from '@/pages/auth/CustomerLoginPage';
import { CustomerRegisterPage } from '@/pages/auth/CustomerRegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { MobileCoversPage } from '@/pages/MobileCoversPage';
import { ProductDetailsPage } from '@/pages/ProductDetailsPage';

function renderFlow(initialEntry: string) {
  return render(
    <AuthProvider>
      <StudioProvider>
        <CartProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <MainLayout>
              <Routes>
                <Route path="/mobile-covers" element={<MobileCoversPage />} />
                <Route
                  path="/mobile-covers/:slug"
                  element={<ProductDetailsPage kind="cover" />}
                />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/login" element={<CustomerLoginPage />} />
                <Route path="/register" element={<CustomerRegisterPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/account" element={<CustomerDashboardPage />} />
                <Route
                  path="/admin/login"
                  element={<Navigate to="/login" replace />}
                />
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route
                  path="/admin"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
              </Routes>
            </MainLayout>
          </MemoryRouter>
        </CartProvider>
      </StudioProvider>
    </AuthProvider>
  );
}

describe('Dual Customer & Admin MERN Authentication, RBAC & Order Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockApiState.currentUser = null;
    mockApiState.profiles.clear();
    mockApiState.addresses = [];
    mockApiState.orders = [];
    mockApiState.appointments = [];
    mockApiState.uploadedFiles = [];
    mockApiState.covers = MOBILE_COVER_PRODUCTS.map((c) => ({
      ...c,
      category_kind: 'Mobile Covers',
      price: 800,
      quantity: 3,
    }));
    mockApiState.pressOns = PRESS_ON_NAIL_PRODUCTS.map((p) => ({
      ...p,
      category_kind: 'Press-On Nails',
      price: 950,
      quantity: 4,
    }));

    mockApiState.profiles.set('admin-1', {
      id: 'admin-1',
      full_name: 'Avani Studio Admin',
      email: 'admin@avanibeauty.com',
      phone: '9974253029',
      role: 'admin',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    mockApiState.profiles.set('other-cust', {
      id: 'other-cust',
      full_name: 'Other Customer',
      email: 'other@example.com',
      phone: '9876500000',
      role: 'customer',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    mockApiState.orders.push({
      id: 'ord-other',
      user_id: 'other-cust',
      order_reference: 'ABN-ORD-OTHER-999',
      customer_name: 'Other Customer',
      customer_phone: '9876500000',
      delivery_address: '99 Private Street',
      city: 'Morbi',
      pincode: '363641',
      order_notes: null,
      payment_method: 'COD',
      payment_status: 'COD Pending',
      subtotal_amount: 800,
      discount_amount: 0,
      additional_charges: 0,
      delivery_charge: 50,
      total_amount: 850,
      awaiting_price_confirmation: false,
      status: 'Pending',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: [],
    });
  });

  it('registers customer from checkout redirect, preserves customisation, places order, tracks order & appointments, and blocks admin access', async () => {
    renderFlow('/mobile-covers/oxidised-silver-radha-krishna-traditional-cover');

    // Wait for catalog prices loaded via mocked Axios /api/products
    await screen.findAllByText('₹800');

    // Guest customises cover and clicks Order Directly from Website
    fireEvent.change(screen.getByLabelText(/Mobile Model/i), {
      target: { value: 'Samsung S24 Ultra' },
    });
    fireEvent.change(screen.getByLabelText(/Customisation Requirements/i), {
      target: { value: 'Golden lotus charm' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Order Directly from Website/i })
    );

    // Redirected to single Login page with checkout preservation notice
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Create New Account/i }));

    // Register new customer
    expect(
      await screen.findByRole('heading', { name: /Create Your ABN Account/i })
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Kavya Patel' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'kavya@example.com' },
    });
    fireEvent.change(
      screen.getByLabelText(/^Password/i, { selector: 'input' }),
      {
        target: { value: 'KavyaPass1' },
      }
    );
    fireEvent.change(
      screen.getByLabelText(/Confirm Password/i, { selector: 'input' }),
      {
        target: { value: 'KavyaPass1' },
      }
    );
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    // Returned automatically to Checkout with Samsung S24 Ultra intact!
    expect(
      await screen.findByRole('heading', {
        name: /Review & Place Your Order/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/Samsung S24 Ultra/i)).toBeInTheDocument();

    // Fill address & place order
    fireEvent.change(screen.getByLabelText(/Delivery Address/i), {
      target: { value: '12 Heritage Residency, Tankara Road' },
    });
    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: 'Tankara' },
    });
    fireEvent.change(screen.getByLabelText(/Pincode/i), {
      target: { value: '363650' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Review Order & Choose Payment/i })
    );
    expect(
      screen.getAllByText(/₹850/i).length
    ).toBeGreaterThanOrEqual(1);
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Place Order \(Cash on Delivery/i,
      })
    );

    expect(await screen.findByText(/ABN-ORD-261230-TEST1/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Cash on Delivery – Pay ₹850 when your order arrives/i)
    ).toBeInTheDocument();

    // Navigate to Customer Dashboard -> My Orders (sees own order & COD bill summary, NEVER other customer's order!)
    fireEvent.click(
      screen.getByRole('link', { name: /Track Order in My Account/i })
    );
    expect(
      await screen.findByText(/ABN-ORD-261230-TEST1/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Cash on Delivery – Pay ₹850 when your order arrives/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/ABN-ORD-OTHER-999/i)).toBeNull();
    expect(screen.getByText(/In Production/i)).toBeInTheDocument();

    // Appointment history tab works cleanly
    fireEvent.click(screen.getByRole('tab', { name: /My Appointments/i }));
    expect(
      screen.getByText(/No Studio Appointments Yet/i)
    ).toBeInTheDocument();

    // Customer CANNOT access Admin Dashboard -> denied and redirected cleanly
    const adminAttempt = renderFlow('/admin/dashboard');
    expect(
      await screen.findByText(
        /Admin Dashboard is restricted to authorised ABN administrators/i,
        {},
        { timeout: 3500 }
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Studio Operations, Catalog & Orders/i })
    ).toBeNull();
    adminAttempt.unmount();

    // Logged-in customer visiting /login redirects automatically to Customer Dashboard
    const reloginRedirect = renderFlow('/login');
    expect(
      await screen.findByText(/ABN-ORD-261230-TEST1/i)
    ).toBeInTheDocument();
    reloginRedirect.unmount();
  }, 15000);

  it('allows Admin login via single /login page with automatic role redirect, manages catalog/delivery/customers, rejects bad credentials, and syncs live to Customer tracking', async () => {
    const adminView = renderFlow('/login');

    // Invalid credentials show error message cleanly without logging in
    fireEvent.change(await screen.findByLabelText(/Email Address/i), {
      target: { value: 'admin@avanibeauty.com' },
    });
    fireEvent.change(
      screen.getByLabelText(/Password/i, { selector: 'input' }),
      {
        target: { value: 'WrongPass1!' },
      }
    );
    fireEvent.click(screen.getByRole('button', { name: /^Login$/i }));
    expect(
      await screen.findByText(/Incorrect email address or password/i)
    ).toBeInTheDocument();

    // Valid Admin credentials on /login automatically identify admin role & redirect to /admin/dashboard
    fireEvent.change(
      screen.getByLabelText(/Password/i, { selector: 'input' }),
      {
        target: { value: 'AdminSecret1' },
      }
    );
    fireEvent.click(screen.getByRole('button', { name: /^Login$/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Studio Operations, Catalog & Orders/i,
      })
    ).toBeInTheDocument();

    // Overview metrics loaded from /api/admin/dashboard
    expect(screen.getByText('Total Products')).toBeInTheDocument();
    expect(
      await screen.findByText('ABN-ORD-OTHER-999')
    ).toBeInTheDocument();

    // Manage Orders: Accept order, mark COD Collected, & inspect SMTP notice
    fireEvent.click(
      await screen.findByRole('tab', { name: /Manage Orders \(1\)/i })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Accepted' }));
    expect(
      await screen.findByRole('button', { name: 'Accepted' })
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: /Mark COD Collected/i })
    );
    expect(
      await screen.findByRole('button', { name: /Mark COD Collected/i })
    ).toBeDisabled();

    // Delivery Management: Save Expected Delivery Date & Tracking Number
    fireEvent.click(
      screen.getByRole('tab', { name: /Delivery Management/i })
    );
    const trackingInput = await screen.findByLabelText(/Tracking Number/i);
    fireEvent.change(trackingInput, { target: { value: 'AWB-TEST-77' } });
    const deliveryDateInput = screen.getByLabelText(/Expected Delivery Date/i);
    fireEvent.change(deliveryDateInput, { target: { value: '2027-01-05' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Save Delivery Details/i })
    );
    expect(
      await screen.findByText(/SMTP email service not configured/i)
    ).toBeInTheDocument();

    // Manage Products -> Mobile Covers image upload via /api/admin/upload
    fireEvent.click(
      screen.getByRole('tab', { name: /Manage Products \(/i })
    );
    const fileInput = document.getElementById(
      'admin-cover-photo'
    ) as HTMLInputElement;
    const sampleFile = new File(['abc'], 'new-cover.webp', {
      type: 'image/webp',
    });
    fireEvent.change(fileInput, { target: { files: [sampleFile] } });

    await screen.findByRole('button', { name: /Delete Photo/i });
    expect(mockApiState.uploadedFiles.length).toBe(1);

    // Reports and Analytics panel loads real analytics
    fireEvent.click(
      screen.getByRole('tab', { name: /Reports and Analytics/i })
    );
    expect(
      await screen.findByRole('heading', {
        name: /Monthly Order & Revenue Breakdown/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Best-Selling Products/i })
    ).toBeInTheDocument();

    // Customer Management panel lists customers and toggles Deactivate/Activate
    fireEvent.click(
      screen.getByRole('tab', { name: /Customer Management \(1\)/i })
    );
    expect(screen.getByText('Other Customer')).toBeInTheDocument();
    expect(screen.getByText(/other@example\.com/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Deactivate/i }));
    expect(
      await screen.findByRole('button', { name: /Activate/i })
    ).toBeInTheDocument();
    // Re-activate so Other Customer can verify tracking below
    fireEvent.click(screen.getByRole('button', { name: /Activate/i }));
    expect(
      await screen.findByRole('button', { name: /Deactivate/i })
    ).toBeInTheDocument();

    // Logged-in Admin opening /login redirects automatically to /admin/dashboard
    const adminReloginCheck = renderFlow('/login');
    expect(
      await screen.findByRole('heading', {
        name: /Studio Operations, Catalog & Orders/i,
      })
    ).toBeInTheDocument();
    adminReloginCheck.unmount();

    // Logout works cleanly from sidebar -> redirects unauthenticated user to /login if returning to /admin/dashboard
    fireEvent.click(screen.getByRole('button', { name: /Logout/i }));
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    adminView.unmount();

    // Customer logs in and sees the admin-updated Accepted status + Tracking Number
    renderFlow('/login');
    fireEvent.change(await screen.findByLabelText(/Email Address/i), {
      target: { value: 'other@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i, { selector: 'input' }), {
      target: { value: 'OtherPass1' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /^Login$/i })
    );
    expect(
      await screen.findByText(/ABN-ORD-OTHER-999/i)
    ).toBeInTheDocument();
    expect(screen.getByText('AWB-TEST-77')).toBeInTheDocument();
    expect(screen.getByText(/Order Accepted/i)).toBeInTheDocument();
  });

  it('renders clean ABN logo-only auth pages and supports Forgot Password, Reset Password & Change Password flows', async () => {
    // 1. Clean Auth Page Design (No Press-On Nails, Nail Extensions, or Mobile Covers promo inside card)
    const loginView = renderFlow('/login');
    expect(
      await screen.findByText(/ABN – AVANI BEAUTY AND NAIL STUDIO/i)
    ).toBeInTheDocument();
    const mainEl = loginView.container.querySelector('main')!;
    expect(mainEl.textContent).not.toMatch(/Press-On Nails|Mobile Covers|Nail Extensions/i);
    loginView.unmount();

    // 2. Forgot Password Page clean layout & Send Reset Link button
    const forgotView = renderFlow('/forgot-password');
    expect(
      await screen.findByRole('heading', { name: /Reset Your Password/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/SMTP_\* missing/i)).toBeNull();
    expect(
      screen.getByRole('link', { name: /Back to Login/i })
    ).toHaveAttribute('href', '/login');

    fireEvent.change(
      await screen.findByLabelText(/Registered Email Address/i),
      {
        target: { value: 'kavya@example.com' },
      }
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Send Reset Link/i })
    );

    expect(
      await screen.findByText(/password recovery link has been dispatched/i)
    ).toBeInTheDocument();
    forgotView.unmount();

    // 3. Reset Password Page: rejects invalid/expired token and redirects after valid reset
    const invalidReset = renderFlow('/reset-password?token=expired-bad-token-123');
    expect(
      await screen.findByText(/Recovery Link Invalid or Expired/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Request New Reset Link/i })
    ).toHaveAttribute('href', '/forgot-password');
    invalidReset.unmount();

    const validReset = renderFlow('/reset-password?token=valid-reset-token-123456');
    fireEvent.change(
      await screen.findByLabelText(/^New Password/i, { selector: 'input' }),
      { target: { value: 'UpdatedPass1' } }
    );
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'UpdatedPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));
    expect(
      await screen.findByText(/Redirecting to login/i)
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i }, { timeout: 3000 })
    ).toBeInTheDocument();
    validReset.unmount();
  });

  it('requires current password and updates password in Customer Dashboard Account Settings', async () => {
    mockApiState.profiles.set('cust-change', {
      id: 'cust-change',
      full_name: 'Kavya Patel',
      email: 'kavya@example.com',
      phone: '9876543210',
      role: 'customer',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    mockApiState.currentUser = mockApiState.profiles.get('cust-change')!;

    renderFlow('/account?tab=settings');

    fireEvent.change(await screen.findByLabelText(/Current Password/i), {
      target: { value: 'WrongCurrent1' },
    });
    fireEvent.change(
      screen.getByLabelText(/^New Password/i, { selector: 'input' }),
      { target: { value: 'NewStrongPass9' } }
    );
    fireEvent.change(screen.getByLabelText(/Confirm New Password/i), {
      target: { value: 'NewStrongPass9' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(
      await screen.findByText(/Your current password is incorrect/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Current Password/i), {
      target: { value: 'KavyaPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(
      await screen.findByText(/Password updated successfully/i)
    ).toBeInTheDocument();
  });

  it('handles Razorpay cancelled, failed, and verified online payment UI cleanly while keeping cart until verified', async () => {
    mockApiState.profiles.set('cust-pay', {
      id: 'cust-pay',
      full_name: 'Rhea Shah',
      email: 'rhea@example.com',
      phone: '9876501122',
      role: 'customer',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    mockApiState.currentUser = mockApiState.profiles.get('cust-pay')!;

    let nextRzpOutcome: 'cancel' | 'fail' | 'success' = 'cancel';

    window.Razorpay = class MockRazorpay {
      private opts: {
        handler: (r: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => void;
        modal?: { ondismiss?: () => void };
      };
      private failCb?: (f: { error?: { description?: string } }) => void;

      constructor(opts: typeof this.opts) {
        this.opts = opts;
      }
      on(_evt: string, cb: typeof this.failCb) {
        this.failCb = cb;
      }
      open() {
        if (nextRzpOutcome === 'cancel') {
          this.opts.modal?.ondismiss?.();
        } else if (nextRzpOutcome === 'fail') {
          this.failCb?.({ error: { description: 'Insufficient bank balance' } });
        } else {
          this.opts.handler({
            razorpay_order_id: 'order_rzp_ui_1',
            razorpay_payment_id: 'pay_ui_verified_777',
            razorpay_signature: 'sig_verified_777',
          });
        }
      }
    };

    try {
      const view = renderFlow(
        '/mobile-covers/oxidised-silver-radha-krishna-traditional-cover'
      );
      await screen.findAllByText('₹800');
      fireEvent.change(screen.getByLabelText(/Mobile Model/i), {
        target: { value: 'iPhone 15 Pro' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Order Directly from Website/i })
      );

      fireEvent.change(await screen.findByLabelText(/Delivery Address/i), {
        target: { value: '101 Luxury Lane, Kalawad Road' },
      });
      fireEvent.change(screen.getByLabelText(/City/i), {
        target: { value: 'Rajkot' },
      });
      fireEvent.change(screen.getByLabelText(/Pincode/i), {
        target: { value: '360005' },
      });
      fireEvent.click(
        screen.getByRole('button', { name: /Review Order & Choose Payment/i })
      );

      fireEvent.click(
        await screen.findByRole('radio', { name: /Online Payment/i })
      );

      // 1. Cancel payment -> keeps checkout open with message
      nextRzpOutcome = 'cancel';
      fireEvent.click(
        screen.getByRole('button', { name: /Pay ₹850 Online via Razorpay/i })
      );
      expect(
        await screen.findByText(/Online payment was cancelled before completion/i)
      ).toBeInTheDocument();

      // 2. Payment failure -> shows failure alert & allows retry
      nextRzpOutcome = 'fail';
      fireEvent.click(
        screen.getByRole('button', { name: /Pay ₹850 Online via Razorpay/i })
      );
      expect(
        await screen.findByText(/Payment Failed: Insufficient bank balance/i)
      ).toBeInTheDocument();

      // 3. Payment verified -> creates Paid order & displays transaction ID
      nextRzpOutcome = 'success';
      fireEvent.click(
        screen.getByRole('button', { name: /Pay ₹850 Online via Razorpay/i })
      );
      expect(
        await screen.findByRole('heading', {
          name: /Order Confirmed & Payment Verified/i,
        })
      ).toBeInTheDocument();
      expect(screen.getByText('pay_ui_verified_777')).toBeInTheDocument();
      view.unmount();
    } finally {
      delete window.Razorpay;
    }
  });
});
