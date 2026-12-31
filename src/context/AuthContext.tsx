import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import axios from 'axios';
import {
  AuthContext,
  type AuthContextValue,
  type AuthResult,
  type AuthUser,
  type RegisterCustomerInput,
  type SaveAddressInput,
} from '@/context/authStore';
import { api, extractApiError, isConnectivityOrServerOutage } from '@/lib/api';
import {
  isValidEmail,
  isValidPersonName,
  isValidPhoneNumber,
  isValidPincode,
  normalizePhoneDigits,
  sanitizePlainText,
  validatePasswordStrength,
} from '@/lib/validation';
import type {
  Appointment,
  CustomerAddress,
  ProductOrder,
  Profile,
} from '@/types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isBackendLive, setIsBackendLive] = useState<boolean>(false);
  const [backendStatusMessage, setBackendStatusMessage] = useState<
    string | null
  >(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [customerOrders, setCustomerOrders] = useState<ProductOrder[]>([]);
  const [customerAppointments, setCustomerAppointments] = useState<
    Appointment[]
  >([]);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setProfile(null);
    setAddresses([]);
    setCustomerOrders([]);
    setCustomerAppointments([]);
  }, []);

  const refreshCustomerOrders = useCallback(async () => {
    try {
      const { data } = await api.get<{ ok: boolean; orders?: ProductOrder[] }>(
        '/orders/my'
      );
      if (data?.ok && Array.isArray(data.orders)) {
        setCustomerOrders(data.orders);
      }
    } catch {
      // Ignore if unauthenticated or offline
    }
  }, []);

  const refreshCustomerAppointments = useCallback(async () => {
    try {
      const { data } = await api.get<{
        ok: boolean;
        appointments?: Appointment[];
      }>('/appointments/my');
      if (data?.ok && Array.isArray(data.appointments)) {
        setCustomerAppointments(data.appointments);
      }
    } catch {
      // Ignore if unauthenticated or offline
    }
  }, []);

  const hydrateSessionData = useCallback(
    async (nextProfile: Profile, nextAddresses?: CustomerAddress[]) => {
      setUser({ id: nextProfile.id, email: nextProfile.email });
      setProfile(nextProfile);
      setAddresses(nextAddresses ?? []);

      if (nextProfile.role === 'customer') {
        await Promise.all([
          refreshCustomerOrders(),
          refreshCustomerAppointments(),
        ]);
      } else {
        setCustomerOrders([]);
        setCustomerAppointments([]);
      }
    },
    [refreshCustomerAppointments, refreshCustomerOrders]
  );

  useEffect(() => {
    let active = true;

    async function initAuthSession() {
      const isJsdom =
        typeof navigator !== 'undefined' &&
        navigator.userAgent.includes('jsdom');
      const healthTimeoutMs = isJsdom ? 4000 : 25000;
      const maxWakeAttempts = isJsdom ? 2 : 3;

      try {
        let healthRes = await api.get<{
          ok: boolean;
          database?: string;
          message?: string;
        }>('/health', { timeout: healthTimeoutMs });

        // Retry cleanly while Render free-tier wakes from sleep or MongoDB TLS handshake completes
        let wakeAttempt = 1;
        while (
          active &&
          wakeAttempt < maxWakeAttempts &&
          healthRes.data?.database === 'connecting'
        ) {
          wakeAttempt += 1;
          await new Promise((r) => window.setTimeout(r, isJsdom ? 900 : 2000));
          healthRes = await api.get<{
            ok: boolean;
            database?: string;
            message?: string;
          }>('/health', { timeout: healthTimeoutMs });
        }

        if (!active) return;
        const dbConnected =
          healthRes.status === 200 &&
          healthRes.data?.ok === true &&
          healthRes.data?.database === 'connected';
        setIsBackendLive(dbConnected);
        setBackendStatusMessage(
          dbConnected ? null : healthRes.data?.message ?? null
        );

        if (!dbConnected) {
          clearAuthState();
          return;
        }

        try {
          const meRes = await api.get<{
            ok: boolean;
            user?: Profile;
            addresses?: CustomerAddress[];
          }>('/auth/me');

          if (active && meRes.data?.ok && meRes.data.user) {
            await hydrateSessionData(meRes.data.user, meRes.data.addresses);
          } else if (active) {
            clearAuthState();
          }
        } catch {
          if (active) clearAuthState();
        }
      } catch (err) {
        if (active) {
          let activeErr: unknown = err;
          const errDbState =
            axios.isAxiosError(activeErr)
              ? (activeErr.response?.data as { database?: string } | undefined)
                  ?.database
              : undefined;
          const shouldWakeRetry = isJsdom
            ? errDbState === 'connecting'
            : errDbState === 'connecting' ||
              !axios.isAxiosError(activeErr) ||
              !activeErr.response ||
              activeErr.response.status === 502 ||
              activeErr.response.status === 503 ||
              activeErr.response.status === 504;

          if (shouldWakeRetry) {
            await new Promise((r) => window.setTimeout(r, isJsdom ? 900 : 2500));
            if (active) {
              try {
                const retryRes = await api.get<{
                  ok: boolean;
                  database?: string;
                  message?: string;
                }>('/health', { timeout: healthTimeoutMs });
                if (
                  active &&
                  retryRes.status === 200 &&
                  retryRes.data?.ok &&
                  retryRes.data?.database === 'connected'
                ) {
                  setIsBackendLive(true);
                  setBackendStatusMessage(null);
                  try {
                    const meRes = await api.get<{
                      ok: boolean;
                      user?: Profile;
                      addresses?: CustomerAddress[];
                    }>('/auth/me');
                    if (active && meRes.data?.ok && meRes.data.user) {
                      await hydrateSessionData(
                        meRes.data.user,
                        meRes.data.addresses
                      );
                    }
                  } catch {
                    if (active) clearAuthState();
                  }
                  return;
                }
              } catch (retryErr) {
                activeErr = retryErr;
              }
            }
          }

          if (axios.isAxiosError(activeErr) && activeErr.response) {
            const payload = activeErr.response.data as
              | { database?: string; message?: string }
              | undefined;
            setIsBackendLive(false);
            setBackendStatusMessage(
              payload?.message ||
                'ABN backend server is online, but MongoDB Atlas is not connected yet.'
            );
          } else {
            setIsBackendLive(false);
            setBackendStatusMessage(
              'Unable to connect to the ABN backend server. If hosted on Render Free tier, please wait a few seconds for cold start and refresh.'
            );
          }
          clearAuthState();
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void initAuthSession();
    return () => {
      active = false;
    };
  }, [clearAuthState, hydrateSessionData]);

  const registerCustomer = useCallback(
    async (input: RegisterCustomerInput): Promise<AuthResult> => {
      if (!isValidPersonName(input.fullName)) {
        return { ok: false, error: 'Please enter a valid full name.' };
      }
      if (!isValidPhoneNumber(input.phone)) {
        return {
          ok: false,
          error: 'Please enter a valid 10–15 digit mobile number.',
        };
      }
      if (!isValidEmail(input.email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      const pwCheck = validatePasswordStrength(input.password);
      if (!pwCheck.valid) {
        return { ok: false, error: pwCheck.reason };
      }

      try {
        const { data } = await api.post<{
          ok: boolean;
          user?: Profile;
          addresses?: CustomerAddress[];
        }>('/auth/register', {
          fullName: sanitizePlainText(input.fullName, 80),
          phone: normalizePhoneDigits(input.phone),
          email: input.email.trim().toLowerCase(),
          password: input.password,
          confirmPassword: input.password,
          acceptedTerms: true,
        });

        if (data?.ok && data.user) {
          setIsBackendLive(true);
          await hydrateSessionData(data.user, data.addresses);
          return { ok: true, role: data.user.role };
        }
        return { ok: false, error: 'Could not complete registration.' };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not create customer account.'),
        };
      }
    },
    [hydrateSessionData]
  );

  const signInCustomer = useCallback(
    async (
      email: string,
      password: string,
      rememberMe = true
    ): Promise<AuthResult> => {
      if (!isValidEmail(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (!password) {
        return { ok: false, error: 'Please enter your password.' };
      }

      try {
        const { data } = await api.post<{
          ok: boolean;
          user?: Profile;
          addresses?: CustomerAddress[];
        }>('/auth/login', {
          email: email.trim().toLowerCase(),
          password,
          rememberMe,
        });

        if (data?.ok && data.user) {
          setIsBackendLive(true);
          setBackendStatusMessage(null);
          await hydrateSessionData(data.user, data.addresses);
          return { ok: true, role: data.user.role };
        }
        return {
          ok: false,
          error: 'Unexpected response received from authentication server.',
        };
      } catch (err) {
        if (isConnectivityOrServerOutage(err)) {
          const outageMsg = extractApiError(
            err,
            'ABN backend server or database is currently unavailable.'
          );
          setIsBackendLive(false);
          setBackendStatusMessage(outageMsg);
          return { ok: false, error: outageMsg };
        }
        return {
          ok: false,
          error: extractApiError(
            err,
            'Unable to sign in right now. Please try again.'
          ),
        };
      }
    },
    [hydrateSessionData]
  );

  const signInAdmin = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!isValidEmail(email)) {
        return { ok: false, error: 'Please enter a valid administrator email.' };
      }
      if (!password) {
        return { ok: false, error: 'Please enter your administrator password.' };
      }

      try {
        const { data } = await api.post<{ ok: boolean; user?: Profile }>(
          '/auth/admin/login',
          {
            email: email.trim().toLowerCase(),
            password,
          }
        );

        if (
          data?.ok &&
          data.user &&
          (data.user.role === 'admin' || data.user.role === 'staff')
        ) {
          setIsBackendLive(true);
          await hydrateSessionData(data.user, []);
          return { ok: true };
        }

        clearAuthState();
        return {
          ok: false,
          error:
            'Access denied. Only authorised ABN administrators can sign in to the Admin Portal.',
        };
      } catch (err) {
        clearAuthState();
        return {
          ok: false,
          error: extractApiError(err, 'Invalid administrator credentials.'),
        };
      }
    },
    [clearAuthState, hydrateSessionData]
  );

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Proceed cleanly even if server session already expired
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const sendPasswordReset = useCallback(
    async (email: string): Promise<AuthResult> => {
      if (!isValidEmail(email)) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      try {
        await api.post('/auth/forgot-password', {
          email: email.trim().toLowerCase(),
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not send reset email.'),
        };
      }
    },
    []
  );

  const validateResetToken = useCallback(
    async (token: string): Promise<AuthResult> => {
      const clean = token.trim();
      if (clean.length < 16) {
        return {
          ok: false,
          error:
            'This password recovery link is invalid or incomplete. Please request a new reset link.',
        };
      }
      try {
        await api.get<{ ok: boolean }>('/auth/reset-password/validate', {
          params: { token: clean },
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(
            err,
            'This password reset link is invalid or has expired.'
          ),
        };
      }
    },
    []
  );

  const resetPasswordWithToken = useCallback(
    async (token: string, newPassword: string): Promise<AuthResult> => {
      const pwCheck = validatePasswordStrength(newPassword);
      if (!pwCheck.valid) {
        return { ok: false, error: pwCheck.reason };
      }
      try {
        await api.post('/auth/reset-password', {
          token,
          password: newPassword,
          confirmPassword: newPassword,
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not reset password.'),
        };
      }
    },
    []
  );

  const updatePassword = useCallback(
    async (input: {
      currentPassword: string;
      newPassword: string;
    }): Promise<AuthResult> => {
      if (!input.currentPassword) {
        return { ok: false, error: 'Please enter your current password.' };
      }
      const pwCheck = validatePasswordStrength(input.newPassword);
      if (!pwCheck.valid) {
        return { ok: false, error: pwCheck.reason };
      }
      try {
        await api.put('/users/password', {
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not update password.'),
        };
      }
    },
    []
  );

  const updateProfile = useCallback(
    async (input: { full_name: string; phone: string }): Promise<AuthResult> => {
      if (!user) {
        return { ok: false, error: 'Please sign in to update your profile.' };
      }
      if (!isValidPersonName(input.full_name)) {
        return { ok: false, error: 'Please enter a valid full name.' };
      }
      if (!isValidPhoneNumber(input.phone)) {
        return {
          ok: false,
          error: 'Please enter a valid 10–15 digit mobile number.',
        };
      }

      try {
        const { data } = await api.put<{ ok: boolean; user?: Profile }>(
          '/users/profile',
          {
            fullName: sanitizePlainText(input.full_name, 80),
            phone: normalizePhoneDigits(input.phone),
          }
        );
        if (data?.user) {
          setProfile(data.user);
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not update profile.'),
        };
      }
    },
    [user]
  );

  const saveAddress = useCallback(
    async (input: SaveAddressInput): Promise<AuthResult> => {
      if (!user) {
        return { ok: false, error: 'Please sign in to save delivery addresses.' };
      }
      if (!isValidPersonName(input.recipient_name)) {
        return { ok: false, error: 'Please enter a valid recipient name.' };
      }
      if (!isValidPhoneNumber(input.phone)) {
        return { ok: false, error: 'Please enter a valid mobile number.' };
      }
      if (sanitizePlainText(input.address_line, 300).length < 8) {
        return { ok: false, error: 'Please enter a complete delivery address.' };
      }
      if (sanitizePlainText(input.city, 80).length < 2) {
        return { ok: false, error: 'Please enter your city.' };
      }
      if (!isValidPincode(input.pincode)) {
        return { ok: false, error: 'Please enter a valid 6-digit pincode.' };
      }

      try {
        const payload = {
          label: sanitizePlainText(input.label, 30) || 'Home',
          recipientName: sanitizePlainText(input.recipient_name, 80),
          phone: normalizePhoneDigits(input.phone),
          addressLine: sanitizePlainText(input.address_line, 300),
          city: sanitizePlainText(input.city, 80),
          pincode: input.pincode.trim(),
          isDefault: input.is_default,
        };

        const res = input.id
          ? await api.put<{ ok: boolean; addresses?: CustomerAddress[] }>(
              `/users/addresses/${input.id}`,
              payload
            )
          : await api.post<{ ok: boolean; addresses?: CustomerAddress[] }>(
              '/users/addresses',
              payload
            );

        if (Array.isArray(res.data?.addresses)) {
          setAddresses(res.data.addresses);
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not save address.'),
        };
      }
    },
    [user]
  );

  const deleteAddress = useCallback(
    async (addressId: string): Promise<AuthResult> => {
      if (!user) {
        return { ok: false, error: 'Please sign in first.' };
      }
      try {
        const { data } = await api.delete<{
          ok: boolean;
          addresses?: CustomerAddress[];
        }>(`/users/addresses/${addressId}`);
        if (Array.isArray(data?.addresses)) {
          setAddresses(data.addresses);
        } else {
          setAddresses((prev) => prev.filter((a) => a.id !== addressId));
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: extractApiError(err, 'Could not delete address.'),
        };
      }
    },
    [user]
  );

  const role = profile?.role ?? (user ? 'customer' : null);
  const isAdmin = Boolean(
    user && (profile?.role === 'admin' || profile?.role === 'staff')
  );
  const isCustomer = Boolean(user && !isAdmin);

  const value = useMemo<AuthContextValue>(
    () => ({
      isBackendLive,
      backendStatusMessage,
      loading,
      user,
      profile,
      role,
      isAuthenticated: Boolean(user),
      isCustomer,
      isAdmin,
      addresses,
      customerOrders,
      customerAppointments,
      registerCustomer,
      signInCustomer,
      signInAdmin,
      signOut,
      sendPasswordReset,
      validateResetToken,
      resetPasswordWithToken,
      updatePassword,
      updateProfile,
      saveAddress,
      deleteAddress,
      refreshCustomerOrders,
      refreshCustomerAppointments,
    }),
    [
      isBackendLive,
      backendStatusMessage,
      loading,
      user,
      profile,
      role,
      isCustomer,
      isAdmin,
      addresses,
      customerOrders,
      customerAppointments,
      registerCustomer,
      signInCustomer,
      signInAdmin,
      signOut,
      sendPasswordReset,
      validateResetToken,
      resetPasswordWithToken,
      updatePassword,
      updateProfile,
      saveAddress,
      deleteAddress,
      refreshCustomerOrders,
      refreshCustomerAppointments,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
