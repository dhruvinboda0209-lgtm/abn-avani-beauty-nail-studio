import { createContext, useContext } from 'react';
import type {
  Appointment,
  CustomerAddress,
  ProductOrder,
  Profile,
  UserRole,
} from '@/types';

export interface AuthUser {
  id: string;
  email: string | null;
}

export interface RegisterCustomerInput {
  fullName: string;
  phone: string;
  email: string;
  password: string;
}

export interface SaveAddressInput {
  id?: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  pincode: string;
  is_default: boolean;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  role?: UserRole;
  requiresEmailVerification?: boolean;
}

export interface AuthContextValue {
  isBackendLive: boolean;
  backendStatusMessage: string | null;
  loading: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isCustomer: boolean;
  isAdmin: boolean;
  addresses: CustomerAddress[];
  customerOrders: ProductOrder[];
  customerAppointments: Appointment[];
  registerCustomer: (input: RegisterCustomerInput) => Promise<AuthResult>;
  signInCustomer: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<AuthResult>;
  signInAdmin: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  sendPasswordReset: (
    email: string,
    redirectPath?: string
  ) => Promise<AuthResult>;
  validateResetToken: (token: string) => Promise<AuthResult>;
  resetPasswordWithToken: (
    token: string,
    newPassword: string
  ) => Promise<AuthResult>;
  updatePassword: (input: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<AuthResult>;
  updateProfile: (input: {
    full_name: string;
    phone: string;
  }) => Promise<AuthResult>;
  saveAddress: (input: SaveAddressInput) => Promise<AuthResult>;
  deleteAddress: (addressId: string) => Promise<AuthResult>;
  refreshCustomerOrders: () => Promise<void>;
  refreshCustomerAppointments: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
