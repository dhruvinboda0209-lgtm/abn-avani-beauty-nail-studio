import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { StudioProvider } from '@/context/StudioContext';
import { MainLayout } from '@/layouts/MainLayout';
import { AboutPage } from '@/pages/AboutPage';
import { CustomerDashboardPage } from '@/pages/account/CustomerDashboardPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { CustomerLoginPage } from '@/pages/auth/CustomerLoginPage';
import { CustomerRegisterPage } from '@/pages/auth/CustomerRegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { BeautyServicesPage } from '@/pages/BeautyServicesPage';
import { BookAppointmentPage } from '@/pages/BookAppointmentPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { ContactPage } from '@/pages/ContactPage';
import { HomePage } from '@/pages/HomePage';
import { MobileCoversPage } from '@/pages/MobileCoversPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PressOnNailsPage } from '@/pages/PressOnNailsPage';
import { PrivacyPolicyPage } from '@/pages/PrivacyPolicyPage';
import { ProductDetailsPage } from '@/pages/ProductDetailsPage';
import { TermsConditionsPage } from '@/pages/TermsConditionsPage';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.scrollTo === 'function' &&
      !navigator.userAgent.includes('jsdom')
    ) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <AuthProvider>
      <StudioProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <MainLayout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/press-on-nails" element={<PressOnNailsPage />} />
                <Route
                  path="/press-on-nails/:slug"
                  element={<ProductDetailsPage kind="press_on" />}
                />
                <Route
                  path="/nail-extensions"
                  element={<Navigate to="/press-on-nails" replace />}
                />
                <Route
                  path="/nail-extensions/:slug"
                  element={<Navigate to="/press-on-nails" replace />}
                />
                <Route path="/mobile-covers" element={<MobileCoversPage />} />
                <Route
                  path="/mobile-covers/:slug"
                  element={<ProductDetailsPage kind="cover" />}
                />
                <Route
                  path="/beauty-services"
                  element={<BeautyServicesPage />}
                />
                <Route
                  path="/beauty-services/:slug"
                  element={<ProductDetailsPage kind="service" />}
                />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route
                  path="/book-appointment"
                  element={<BookAppointmentPage />}
                />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route
                  path="/terms-and-conditions"
                  element={<TermsConditionsPage />}
                />

                {/* Single Unified Login & Account Routes */}
                <Route path="/login" element={<CustomerLoginPage />} />
                <Route path="/register" element={<CustomerRegisterPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/account" element={<CustomerDashboardPage />} />

                {/* Admin Portal Routes (Single login redirects /admin/login to /login) */}
                <Route
                  path="/admin/login"
                  element={<Navigate to="/login" replace />}
                />
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route
                  path="/admin"
                  element={<Navigate to="/admin/dashboard" replace />}
                />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </MainLayout>
          </BrowserRouter>
        </CartProvider>
      </StudioProvider>
    </AuthProvider>
  );
}

export default App;
