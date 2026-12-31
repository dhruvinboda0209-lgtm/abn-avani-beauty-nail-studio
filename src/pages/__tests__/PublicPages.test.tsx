import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';

// Isolate unit tests cleanly from external backend HTTP calls on localhost:5000
vi.mock('@/lib/api', () => ({
  getApiBaseUrl: () => 'http://localhost:5000/api',
  isConnectivityOrServerOutage: () => false,
  extractApiError: (_err: unknown, fallback = 'Network offline') => fallback,
  api: {
    get: async () => {
      throw new Error('Offline test mode');
    },
    post: async () => {
      throw new Error('Offline test mode');
    },
    put: async () => {
      throw new Error('Offline test mode');
    },
    patch: async () => {
      throw new Error('Offline test mode');
    },
    delete: async () => {
      throw new Error('Offline test mode');
    },
  },
}));

import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { StudioProvider } from '@/context/StudioContext';
import { MainLayout } from '@/layouts/MainLayout';
import { AboutPage } from '@/pages/AboutPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { CustomerDashboardPage } from '@/pages/account/CustomerDashboardPage';
import { CustomerLoginPage } from '@/pages/auth/CustomerLoginPage';
import { CustomerRegisterPage } from '@/pages/auth/CustomerRegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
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

function renderPublicApp(initialEntry: string) {
  return render(
    <AuthProvider>
      <StudioProvider>
        <CartProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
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
                <Route path="/mobile-covers" element={<MobileCoversPage />} />
                <Route
                  path="/mobile-covers/:slug"
                  element={<ProductDetailsPage kind="cover" />}
                />
                <Route
                  path="/beauty-services"
                  element={<BeautyServicesPage />}
                />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route
                  path="/book-appointment"
                  element={<BookAppointmentPage />}
                />
                <Route path="/login" element={<CustomerLoginPage />} />
                <Route path="/register" element={<CustomerRegisterPage />} />
                <Route
                  path="/forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="/account" element={<CustomerDashboardPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route
                  path="/terms-and-conditions"
                  element={<TermsConditionsPage />}
                />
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
          </MemoryRouter>
        </CartProvider>
      </StudioProvider>
    </AuthProvider>
  );
}

describe('Guest Browsing, Auth Redirect Guards & Public Studio Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('1. Allows guests to browse Homepage, Press-On Nails, Mobile Covers, and Beauty Services without login', async () => {
    renderPublicApp('/');

    const nav = await screen.findByRole('navigation', {
      name: /Primary Navigation/i,
    });
    expect(
      within(nav).getByRole('link', { name: /Press-On Nails/i })
    ).toHaveAttribute('href', '/press-on-nails');
    expect(
      screen.getAllByRole('link', { name: /Shopping Cart/i })[0]
    ).toHaveAttribute('href', '/cart');

    const loginLinks = await screen.findAllByRole('link', {
      name: /^Login$/i,
    });
    expect(loginLinks[0]).toHaveAttribute('href', '/login');
    expect(loginLinks[0]).toHaveClass('whitespace-nowrap');
    expect(
      screen.queryByRole('link', {
        name: /Customer Login|Admin Portal|Admin Login|^Admin$/i,
      })
    ).toBeNull();

    // Toggle mobile/tablet drawer button cleanly
    const menuBtn = screen.getByRole('button', {
      name: /Open navigation menu/i,
    });
    fireEvent.click(menuBtn);
    expect(
      screen.getByRole('button', { name: /Close navigation menu/i })
    ).toBeInTheDocument();
  });

  it('2. Allows guest WhatsApp enquiry & Cart customisation, but redirects guest to /login on Order Directly / Checkout', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    renderPublicApp(
      '/mobile-covers/oxidised-silver-radha-krishna-traditional-cover'
    );

    // Manual Mobile Model mandatory validation
    fireEvent.click(await screen.findByRole('button', { name: /WhatsApp Enquiry/i }));
    expect(
      screen.getByText(/Please enter your required mobile model/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Mobile Model/i), {
      target: { value: 'iPhone 15 Pro' },
    });
    fireEvent.change(screen.getByLabelText(/Customisation Requirements/i), {
      target: { value: 'Pearl border with initials' },
    });

    // Guest CAN perform WhatsApp enquiry without logging in
    fireEvent.click(screen.getByRole('button', { name: /WhatsApp Enquiry/i }));
    expect(openSpy).toHaveBeenCalled();
    const waHref = decodeURIComponent(String(openSpy.mock.calls[0]?.[0] ?? ''));
    expect(waHref).toContain('Mobile Model: iPhone 15 Pro');
    openSpy.mockRestore();

    // Guest CAN add to Shopping Cart without logging in
    fireEvent.click(
      screen.getByRole('button', { name: /Add to Shopping Cart/i })
    );
    expect(
      screen.getByText(/Added 1 × Oxidised Silver Radha-Krishna/i)
    ).toBeInTheDocument();

    // Clicking Order Directly from Website as guest MUST redirect to /login?redirect=/checkout?mode=direct
    fireEvent.click(
      screen.getByRole('button', { name: /Order Directly from Website/i })
    );
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Please sign in or create an account to proceed with your website order/i
      )
    ).toBeInTheDocument();
  });

  it('3. Blocks unauthenticated guest access to /checkout, /account, and /admin/dashboard by redirecting to /login', async () => {
    const checkoutView = renderPublicApp('/checkout');
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    checkoutView.unmount();

    const accountView = renderPublicApp('/account');
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    accountView.unmount();

    const adminDashView = renderPublicApp('/admin/dashboard');
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Open Admin Preview/i })
    ).toBeNull();
    adminDashView.unmount();

    renderPublicApp('/admin/login');
    expect(
      await screen.findByRole('heading', { name: /^Sign In$/i })
    ).toBeInTheDocument();
  });

  it('3b. Validates empty Customer Login submission with inline field errors', async () => {
    renderPublicApp('/login');

    fireEvent.click(await screen.findByRole('button', { name: /Login/i }));
    expect(
      screen.getByText(/Please enter a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please enter your password/i)
    ).toBeInTheDocument();
  });

  it('4. Validates Customer Registration form fields and Terms checkbox', async () => {
    renderPublicApp('/register');

    fireEvent.click(
      await screen.findByRole('button', { name: /Create Account/i })
    );
    expect(
      screen.getByText(/Please enter your full name/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please enter a valid 10–15 digit mobile number/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please enter a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please accept the Terms & Conditions/i)
    ).toBeInTheDocument();
  });

  it('5. Renders redesigned Appointment Booking with Hair Styling, Nail Extensions & Makeup cards + mandatory address', async () => {
    renderPublicApp('/book-appointment');

    // Old location & dropdown controls must not exist
    expect(
      screen.queryByRole('radiogroup', { name: /Service location/i })
    ).toBeNull();
    expect(screen.queryByLabelText(/Appointment Category/i)).toBeNull();
    expect(screen.queryByText(/No services enabled/i)).toBeNull();

    const serviceGroup = await screen.findByRole('radiogroup', {
      name: /Appointment service selection/i,
    });
    const serviceRadios = within(serviceGroup).getAllByRole('radio');
    expect(serviceRadios).toHaveLength(3);

    fireEvent.click(
      within(serviceGroup).getByRole('radio', { name: /Makeup/i })
    );

    const specificOptionGroup = await screen.findByRole('radiogroup', {
      name: /Specific Makeup option/i,
    });
    expect(
      within(specificOptionGroup).getByRole('radio', { name: /HD Makeup/i })
    ).toBeInTheDocument();
    fireEvent.click(
      within(specificOptionGroup).getByRole('radio', { name: /HD Makeup/i })
    );

    // Check required address validation
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Nidhi Patel' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9876543210' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Submit Appointment Request/i })
    );
    expect(
      await screen.findByText(/Please enter your valid email address|Please enter a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Please enter your complete address/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Email Address/i), {
      target: { value: 'nidhi@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Complete Address/i), {
      target: { value: '24 Shanti Niketan, Kalawad Road, Rajkot 360005' },
    });
    fireEvent.click(screen.getByRole('radio', { name: '11:00 AM' }));
    fireEvent.click(
      screen.getByRole('button', { name: /Submit Appointment Request/i })
    );

    expect(
      await screen.findByText(/Appointment Request Received/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/^HD Makeup$/i)).toBeInTheDocument();
    expect(
      screen.getByText(/24 Shanti Niketan, Kalawad Road, Rajkot 360005/i)
    ).toBeInTheDocument();
  });

  it('6. Shows updated Press-On Nails categories and updated Hair Styling, Nail Extensions & Makeup services cleanly without legacy banners', async () => {
    const pressView = renderPublicApp('/press-on-nails');
    expect(
      await screen.findByRole('tab', { name: 'Simple Press-On Nails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: 'Custom Press-On Designs' })
    ).toBeNull();
    pressView.unmount();

    renderPublicApp('/beauty-services');
    expect(
      await screen.findByRole('heading', { name: 'Curls' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Hair Straightening' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Bun & Braid' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Bridal Nail Extensions' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cat-Eye Nail Extensions' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Simple Nail Extensions' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Customised Nail Extensions' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Simple Makeup' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'HD Makeup' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Concealer Makeup' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Party Makeup' })
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/Bridal Hair Styling & Floral Setting/i)
    ).toBeNull();
    expect(screen.queryByText(/Gel Nail Extensions/i)).toBeNull();
    expect(screen.queryByText(/Engagement Makeup/i)).toBeNull();
    expect(screen.queryByText(/Basic Makeup/i)).toBeNull();
    expect(screen.queryByText(/Sanitized Tools & Studio Hygiene/i)).toBeNull();
    expect(
      screen.queryByText(/Complete Wedding & Occasion Care/i)
    ).toBeNull();
    expect(screen.queryByText(/^Showing \d+ services/i)).toBeNull();
  });
});
