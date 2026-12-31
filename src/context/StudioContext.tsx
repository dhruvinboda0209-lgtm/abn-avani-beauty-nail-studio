import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/authStore';
import {
  StudioContext,
  type AdminAnalyticsData,
  type AdminConfirmPriceInput,
  type AdminCustomerRecord,
  type AdminDashboardStats,
  type OrderDeliveryUpdateInput,
  type RazorpayCreateResponse,
  type StudioContextValue,
} from '@/context/studioStore';
import {
  MOBILE_COVER_PRODUCTS,
  PRESS_ON_NAIL_PRODUCTS,
  STUDIO_SERVICES,
} from '@/data/catalogData';
import { api, extractApiError } from '@/lib/api';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { validateCheckoutInput } from '@/services/orderService';
import type {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  CartItem,
  CheckoutFormInput,
  MobileCoverProduct,
  OrderPaymentStatus,
  PressOnNailProduct,
  ProductOrder,
  ProductOrderStatus,
  StudioService,
} from '@/types';

type ApiProductRecord = (PressOnNailProduct | MobileCoverProduct) & {
  category_kind?: 'Press-On Nails' | 'Mobile Covers';
};

const OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;

function splitCatalogProducts(products: ApiProductRecord[]) {
  const covers: MobileCoverProduct[] = [];
  const pressOns: PressOnNailProduct[] = [];

  for (const item of products) {
    if (
      item.category_kind === 'Mobile Covers' ||
      'mobile_model' in item ||
      'additional_design' in item
    ) {
      covers.push(item as MobileCoverProduct);
    } else {
      pressOns.push(item as PressOnNailProduct);
    }
  }
  return { covers, pressOns };
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const {
    isAdmin,
    isAuthenticated,
    isBackendLive,
    user,
    refreshCustomerOrders,
    refreshCustomerAppointments,
  } = useAuth();

  const [pressOnNails, setPressOnNails] = useState<PressOnNailProduct[]>(
    PRESS_ON_NAIL_PRODUCTS
  );
  const [mobileCovers, setMobileCovers] = useState<MobileCoverProduct[]>(
    MOBILE_COVER_PRODUCTS
  );
  const [studioServices, setStudioServices] =
    useState<StudioService[]>(STUDIO_SERVICES);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [productOrders, setProductOrders] = useState<ProductOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [adminStats, setAdminStats] = useState<AdminDashboardStats | null>(
    null
  );
  const [adminAnalytics, setAdminAnalytics] =
    useState<AdminAnalyticsData | null>(null);
  const [settings, setSettings] = useState<BusinessSettings>(
    DEFAULT_BUSINESS_SETTINGS
  );
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [backendLive, setBackendLive] = useState<boolean>(isBackendLive);

  // Sync with AuthContext health status cleanly via derived + response signal
  useEffect(() => {
    let active = true;

    async function loadPublicCatalog() {
      try {
        const [prodRes, svcRes, setRes] = await Promise.all([
          api.get<{ ok: boolean; products?: ApiProductRecord[] }>('/products', {
            timeout: 45000,
          }),
          api.get<{ ok: boolean; services?: StudioService[] }>('/services', {
            timeout: 45000,
          }),
          api.get<{ ok: boolean; settings?: BusinessSettings }>('/settings', {
            timeout: 45000,
          }),
        ]);

        if (!active) return;

        if (prodRes.data?.ok && Array.isArray(prodRes.data.products)) {
          const { covers, pressOns } = splitCatalogProducts(
            prodRes.data.products
          );
          setMobileCovers(covers);
          setPressOnNails(pressOns);
          setBackendLive(true);
        }

        if (svcRes.data?.ok && Array.isArray(svcRes.data.services)) {
          setStudioServices(svcRes.data.services);
        }

        if (setRes.data?.ok && setRes.data.settings) {
          setSettings(setRes.data.settings);
        }
      } catch {
        if (active) {
          setBackendLive(false);
        }
      } finally {
        if (active) {
          setCatalogLoading(false);
        }
      }
    }

    void loadPublicCatalog();
    return () => {
      active = false;
    };
  }, [isBackendLive]);

  const refreshAdminAnalytics = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await api.get<{
        ok: boolean;
        analytics?: AdminAnalyticsData;
      }>('/admin/analytics');
      if (data?.ok && data.analytics) {
        setAdminAnalytics(data.analytics);
      }
    } catch {
      // Ignore transient analytics refresh failures
    }
  }, [isAdmin]);

  // Load admin-only records & live database statistics strictly when Admin is authenticated
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;

    async function loadAdminOperations() {
      try {
        const [dashRes, analyticsRes, prodRes, svcRes, ordRes, aptRes, custRes] =
          await Promise.all([
            api.get<{ ok: boolean; stats?: AdminDashboardStats }>(
              '/admin/dashboard'
            ),
            api
              .get<{ ok: boolean; analytics?: AdminAnalyticsData }>(
                '/admin/analytics'
              )
              .catch(() => ({ data: { ok: false, analytics: undefined } })),
            api.get<{ ok: boolean; products?: ApiProductRecord[] }>(
              '/admin/products'
            ),
            api.get<{ ok: boolean; services?: StudioService[] }>(
              '/admin/services'
            ),
            api.get<{ ok: boolean; orders?: ProductOrder[] }>('/admin/orders'),
            api.get<{ ok: boolean; appointments?: Appointment[] }>(
              '/admin/appointments'
            ),
            api.get<{ ok: boolean; customers?: AdminCustomerRecord[] }>(
              '/admin/customers'
            ),
          ]);

        if (!active) return;
        setBackendLive(true);

        if (dashRes.data?.stats) {
          setAdminStats(dashRes.data.stats);
        }
        if (analyticsRes.data?.analytics) {
          setAdminAnalytics(analyticsRes.data.analytics);
        }
        if (prodRes.data?.ok && Array.isArray(prodRes.data.products)) {
          const { covers, pressOns } = splitCatalogProducts(
            prodRes.data.products
          );
          setMobileCovers(covers);
          setPressOnNails(pressOns);
        }
        if (svcRes.data?.ok && Array.isArray(svcRes.data.services)) {
          setStudioServices(svcRes.data.services);
        }
        if (ordRes.data?.ok && Array.isArray(ordRes.data.orders)) {
          setProductOrders(ordRes.data.orders);
        }
        if (aptRes.data?.ok && Array.isArray(aptRes.data.appointments)) {
          setAppointments(aptRes.data.appointments);
        }
        if (custRes.data?.ok && Array.isArray(custRes.data.customers)) {
          setCustomers(custRes.data.customers);
        }
      } catch {
        // Admin endpoints remain protected server-side
      }
    }

    void loadAdminOperations();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const effectiveLive = isBackendLive || backendLive;

  const value = useMemo<StudioContextValue>(
    () => ({
      pressOnNails,
      mobileCovers,
      studioServices,
      appointments: isAdmin ? appointments : [],
      productOrders: isAdmin ? productOrders : [],
      customers: isAdmin ? customers : [],
      adminStats: isAdmin ? adminStats : null,
      adminAnalytics: isAdmin ? adminAnalytics : null,
      settings,
      isBackendLive: effectiveLive,
      catalogLoading,

      savePressOnNail: async (item: PressOnNailProduct) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const payload = {
            ...item,
            category_kind: 'Press-On Nails',
          };
          const isExistingMongo = OBJECT_ID_REGEX.test(item.id);
          const res = isExistingMongo
            ? await api.put<{ ok: boolean; product: PressOnNailProduct }>(
                `/admin/products/${item.id}`,
                payload
              )
            : await api.post<{ ok: boolean; product: PressOnNailProduct }>(
                '/admin/products',
                payload
              );

          const saved = res.data.product;
          setPressOnNails((prev) => {
            const exists = prev.some((p) => p.id === saved.id);
            return exists
              ? prev.map((p) => (p.id === saved.id ? saved : p))
              : [...prev, saved];
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not save Press-On Nail item.'),
          };
        }
      },

      deletePressOnNail: async (id: string) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          if (OBJECT_ID_REGEX.test(id)) {
            await api.delete(`/admin/products/${id}`);
          }
          setPressOnNails((prev) => prev.filter((p) => p.id !== id));
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not delete Press-On Nail item.'),
          };
        }
      },

      saveMobileCover: async (item: MobileCoverProduct) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const payload = {
            ...item,
            category_kind: 'Mobile Covers',
          };
          const isExistingMongo = OBJECT_ID_REGEX.test(item.id);
          const res = isExistingMongo
            ? await api.put<{ ok: boolean; product: MobileCoverProduct }>(
                `/admin/products/${item.id}`,
                payload
              )
            : await api.post<{ ok: boolean; product: MobileCoverProduct }>(
                '/admin/products',
                payload
              );

          const saved = res.data.product;
          setMobileCovers((prev) => {
            const exists = prev.some((c) => c.id === saved.id);
            return exists
              ? prev.map((c) => (c.id === saved.id ? saved : c))
              : [...prev, saved];
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not save Mobile Cover product.'),
          };
        }
      },

      deleteMobileCover: async (id: string) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          if (OBJECT_ID_REGEX.test(id)) {
            await api.delete(`/admin/products/${id}`);
          }
          setMobileCovers((prev) => prev.filter((c) => c.id !== id));
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not delete Mobile Cover product.'),
          };
        }
      },

      saveStudioService: async (item: StudioService) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const isExistingMongo = OBJECT_ID_REGEX.test(item.id);
          const res = isExistingMongo
            ? await api.put<{ ok: boolean; service: StudioService }>(
                `/admin/services/${item.id}`,
                item
              )
            : await api.post<{ ok: boolean; service: StudioService }>(
                '/admin/services',
                item
              );

          const saved = res.data.service;
          setStudioServices((prev) => {
            const exists = prev.some((s) => s.id === saved.id);
            return exists
              ? prev.map((s) => (s.id === saved.id ? saved : s))
              : [...prev, saved];
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not save studio service.'),
          };
        }
      },

      deleteStudioService: async (id: string) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          if (OBJECT_ID_REGEX.test(id)) {
            await api.delete(`/admin/services/${id}`);
          }
          setStudioServices((prev) => prev.filter((s) => s.id !== id));
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not delete studio service.'),
          };
        }
      },

      recordAppointment: (apt: Appointment) => {
        setAppointments((prev) => [apt, ...prev]);
      },

      submitAppointment: async (apt: Appointment) => {
        if (!effectiveLive) {
          setAppointments((prev) => [apt, ...prev]);
          return { ok: true, appointment: apt, persisted: false };
        }

        try {
          const validServiceId =
            apt.service_id && OBJECT_ID_REGEX.test(apt.service_id)
              ? apt.service_id
              : null;

          const { data } = await api.post<{
            ok: boolean;
            appointment?: Appointment;
          }>('/appointments', {
            customerName: apt.customer_name,
            customerPhone: apt.customer_phone,
            customerEmail: apt.customer_email,
            customerAddress: apt.customer_address,
            ...(apt.location ? { location: apt.location } : {}),
            appointmentCategory: apt.appointment_category,
            serviceId: validServiceId,
            serviceTitleSnapshot: apt.service_title_snapshot,
            designTitleSnapshot: apt.design_title_snapshot,
            appointmentDate: apt.appointment_date,
            timeSlot: apt.time_slot,
            message: apt.message,
          });

          const saved = data.appointment ?? apt;
          if (isAdmin) {
            setAppointments((prev) => [saved, ...prev]);
          }
          if (isAuthenticated) {
            await refreshCustomerAppointments();
          }
          return { ok: true, appointment: saved, persisted: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not submit appointment request.'),
          };
        }
      },

      updateAppointmentStatus: async (
        id: string,
        status: AppointmentStatus,
        adminNotes?: string
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            appointment: Appointment;
          }>(`/admin/appointments/${id}/status`, { status, adminNotes });

          setAppointments((prev) =>
            prev.map((apt) => (apt.id === id ? data.appointment : apt))
          );
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not update appointment status.'),
          };
        }
      },

      submitProductOrder: async (
        input: CheckoutFormInput,
        cartItems: CartItem[]
      ) => {
        if (!isAuthenticated || !user) {
          return {
            ok: false,
            error:
              'Please sign in to your customer account before placing an order.',
          };
        }

        const validationErrors = validateCheckoutInput(input, cartItems);
        if (Object.keys(validationErrors).length > 0) {
          const firstError =
            validationErrors.general ??
            validationErrors.customer_name ??
            validationErrors.customer_phone ??
            validationErrors.delivery_address ??
            validationErrors.city ??
            validationErrors.pincode ??
            'Please fix the highlighted checkout errors.';
          return { ok: false, error: firstError };
        }

        if (!effectiveLive) {
          return {
            ok: false,
            error:
              'Backend API is not connected yet. Configure MongoDB Atlas in server/.env and start the backend server to save orders.',
          };
        }

        try {
          const { data } = await api.post<{
            ok: boolean;
            order?: ProductOrder;
          }>('/orders', {
            customerName: input.customer_name,
            customerPhone: input.customer_phone,
            customerEmail: input.customer_email || user.email,
            deliveryAddress: input.delivery_address,
            city: input.city,
            pincode: input.pincode,
            orderNotes: input.order_notes,
            paymentMethod: input.paymentMethod ?? 'COD',
            idempotencyKey: input.idempotencyKey,
            items: cartItems.map((it) => ({
              productId: it.productId,
              quantity: it.quantity,
              customisation: it.customisation,
            })),
          });

          if (!data?.ok || !data.order) {
            return { ok: false, error: 'Could not place website order.' };
          }

          const savedOrder = data.order;

          setMobileCovers((prev) =>
            prev.map((cover) => {
              const qty = savedOrder.items
                .filter((it) => it.product_id === cover.id)
                .reduce((s, it) => s + it.quantity, 0);
              return qty > 0
                ? { ...cover, quantity: Math.max(0, cover.quantity - qty) }
                : cover;
            })
          );

          setPressOnNails((prev) =>
            prev.map((nail) => {
              const qty = savedOrder.items
                .filter((it) => it.product_id === nail.id)
                .reduce((s, it) => s + it.quantity, 0);
              if (qty <= 0) return nail;
              const nextQty = Math.max(0, nail.quantity - qty);
              return {
                ...nail,
                quantity: nextQty,
                availability:
                  nextQty === 0 ? 'out_of_stock' : nail.availability,
              };
            })
          );

          await refreshCustomerOrders();
          if (isAdmin) {
            setProductOrders((prev) => [savedOrder, ...prev]);
          }

          return { ok: true, order: savedOrder };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not submit website order.'),
          };
        }
      },

      createRazorpayOrder: async ({
        input,
        cartItems,
        existingOrderId,
        idempotencyKey,
      }): Promise<RazorpayCreateResponse> => {
        if (!isAuthenticated || !user) {
          return { ok: false, error: 'Please sign in before paying online.' };
        }
        if (!effectiveLive) {
          return {
            ok: false,
            error:
              'Backend API is not connected. Start the backend server to initialize online payment.',
          };
        }

        if (!existingOrderId) {
          if (!input || !cartItems || cartItems.length === 0) {
            return { ok: false, error: 'Checkout items and delivery address are required.' };
          }
          const validationErrors = validateCheckoutInput(input, cartItems);
          if (Object.keys(validationErrors).length > 0) {
            return {
              ok: false,
              error:
                validationErrors.general ??
                validationErrors.customer_name ??
                validationErrors.customer_phone ??
                validationErrors.delivery_address ??
                validationErrors.city ??
                validationErrors.pincode ??
                'Please fix the highlighted checkout fields.',
            };
          }
        }

        try {
          const payload = existingOrderId
            ? { existingOrderId, idempotencyKey }
            : {
                customerName: input?.customer_name,
                customerPhone: input?.customer_phone,
                customerEmail: input?.customer_email || user.email,
                deliveryAddress: input?.delivery_address,
                city: input?.city,
                pincode: input?.pincode,
                orderNotes: input?.order_notes,
                idempotencyKey,
                items: (cartItems || []).map((it) => ({
                  productId: it.productId,
                  quantity: it.quantity,
                  customisation: it.customisation,
                })),
              };

          const { data } = await api.post<RazorpayCreateResponse>(
            '/orders/razorpay/create',
            payload
          );
          if (!data?.ok || !data.razorpayOrderId) {
            return {
              ok: false,
              error: data?.error ?? 'Could not initialize online payment.',
            };
          }
          return data;
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(
              err,
              'Unable to start Razorpay online payment right now.'
            ),
          };
        }
      },

      verifyRazorpayPayment: async (payload) => {
        try {
          const { data } = await api.post<{
            ok: boolean;
            order?: ProductOrder;
            duplicate?: boolean;
          }>('/orders/razorpay/verify', payload);

          if (!data?.ok || !data.order) {
            return {
              ok: false,
              error: 'Payment verification did not return a confirmed order.',
            };
          }

          const savedOrder = data.order;
          if (!data.duplicate) {
            setMobileCovers((prev) =>
              prev.map((cover) => {
                const qty = savedOrder.items
                  .filter((it) => it.product_id === cover.id)
                  .reduce((s, it) => s + it.quantity, 0);
                return qty > 0
                  ? { ...cover, quantity: Math.max(0, cover.quantity - qty) }
                  : cover;
              })
            );
            setPressOnNails((prev) =>
              prev.map((nail) => {
                const qty = savedOrder.items
                  .filter((it) => it.product_id === nail.id)
                  .reduce((s, it) => s + it.quantity, 0);
                if (qty <= 0) return nail;
                const nextQty = Math.max(0, nail.quantity - qty);
                return {
                  ...nail,
                  quantity: nextQty,
                  availability:
                    nextQty === 0 ? 'out_of_stock' : nail.availability,
                };
              })
            );
          }

          await refreshCustomerOrders();
          return { ok: true, order: savedOrder, duplicate: data.duplicate };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(
              err,
              'Payment verification failed. Contact ABN Studio if money was deducted.'
            ),
          };
        }
      },

      reportRazorpayFailure: async (payload) => {
        try {
          await api.post('/orders/razorpay/failure', payload);
          await refreshCustomerOrders();
        } catch {
          // Best-effort status sync cleanly ignored if offline
        }
      },

      selectOrderCodPayment: async (orderId: string) => {
        try {
          const { data } = await api.post<{ ok: boolean; order?: ProductOrder }>(
            `/orders/${orderId}/select-cod`
          );
          if (!data?.ok || !data.order) {
            return { ok: false, error: 'Could not select Cash on Delivery.' };
          }
          await refreshCustomerOrders();
          return { ok: true, order: data.order };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not update payment method to COD.'),
          };
        }
      },

      updateProductOrderStatus: async (
        orderId: string,
        status: ProductOrderStatus,
        adminNotes?: string,
        delivery?: OrderDeliveryUpdateInput
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            order: ProductOrder;
            notification?: {
              attempted?: boolean;
              sent?: boolean;
              reason?: string;
            };
          }>(`/admin/orders/${orderId}/status`, {
            status,
            adminNotes,
            ...(delivery || {}),
          });

          setProductOrders((prev) =>
            prev.map((ord) => (ord.id === orderId ? data.order : ord))
          );
          return { ok: true, notification: data.notification };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not update order status.'),
          };
        }
      },

      updateProductOrderDelivery: async (
        orderId: string,
        delivery: OrderDeliveryUpdateInput
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            order: ProductOrder;
            notification?: {
              attempted?: boolean;
              sent?: boolean;
              reason?: string;
            };
          }>(`/admin/orders/${orderId}/delivery`, delivery);

          setProductOrders((prev) =>
            prev.map((ord) => (ord.id === orderId ? data.order : ord))
          );
          return { ok: true, notification: data.notification };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not update delivery details.'),
          };
        }
      },

      confirmAdminOrderPrice: async (
        orderId: string,
        payload: AdminConfirmPriceInput
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            order: ProductOrder;
            notification?: {
              attempted?: boolean;
              sent?: boolean;
              reason?: string;
            };
          }>(`/admin/orders/${orderId}/confirm-price`, payload);

          setProductOrders((prev) =>
            prev.map((ord) => (ord.id === orderId ? data.order : ord))
          );
          return { ok: true, notification: data.notification };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not confirm order prices.'),
          };
        }
      },

      updateAdminOrderPayment: async (
        orderId: string,
        paymentStatus: OrderPaymentStatus
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            order: ProductOrder;
          }>(`/admin/orders/${orderId}/payment`, { paymentStatus });

          setProductOrders((prev) =>
            prev.map((ord) => (ord.id === orderId ? data.order : ord))
          );
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not update payment status.'),
          };
        }
      },

      updateCustomerAccountStatus: async (
        customerId: string,
        isActive: boolean
      ) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.patch<{
            ok: boolean;
            customer: AdminCustomerRecord;
          }>(`/admin/customers/${customerId}/status`, { isActive });

          if (data?.customer) {
            setCustomers((prev) =>
              prev.map((c) =>
                c.id === customerId
                  ? { ...c, is_active: data.customer.is_active }
                  : c
              )
            );
          }
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(
              err,
              'Could not update customer account status.'
            ),
          };
        }
      },

      refreshAdminAnalytics,

      updateSettings: async (nextSettings: Partial<BusinessSettings>) => {
        if (!isAdmin) {
          return { ok: false, error: 'Admin privileges required.' };
        }
        try {
          const { data } = await api.put<{
            ok: boolean;
            settings: BusinessSettings;
          }>('/admin/settings', nextSettings);
          if (data?.settings) {
            setSettings(data.settings);
          }
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: extractApiError(err, 'Could not save studio settings.'),
          };
        }
      },
    }),
    [
      pressOnNails,
      mobileCovers,
      studioServices,
      appointments,
      productOrders,
      customers,
      adminStats,
      adminAnalytics,
      refreshAdminAnalytics,
      settings,
      effectiveLive,
      catalogLoading,
      isAdmin,
      isAuthenticated,
      user,
      refreshCustomerOrders,
      refreshCustomerAppointments,
    ]
  );

  return (
    <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
  );
}
