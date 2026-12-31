import { useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  ChevronDown,
  Home,
  Info,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  Palette,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { AuthContext } from '@/context/authStore';
import { CartContext } from '@/context/cartStore';
import { PRIMARY_NAV_ITEMS } from '@/lib/constants';

const DESKTOP_LINKS = PRIMARY_NAV_ITEMS.filter(
  (item) => item.to !== '/book-appointment'
);

const MOBILE_DRAWER_LINKS = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Press-On Nails', to: '/press-on-nails', icon: Palette },
  { label: 'Mobile Covers', to: '/mobile-covers', icon: Smartphone },
  { label: 'Studio Services', to: '/beauty-services', icon: Sparkles },
  { label: 'About', to: '/about', icon: Info },
  { label: 'Contact', to: '/contact', icon: Phone },
] as const;

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const cart = useContext(CartContext);
  const auth = useContext(AuthContext);

  const cartCount = cart?.cartCount ?? 0;
  const isAuthenticated = auth?.isAuthenticated ?? false;
  const isAdmin = auth?.isAdmin ?? false;
  const signOut = auth?.signOut;

  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [accountMenuForPath, setAccountMenuForPath] = useState<string | null>(
    null
  );
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const mobileOpen = openForPath === location.pathname;
  const accountMenuOpen = accountMenuForPath === location.pathname;

  useEffect(() => {
    if (!mobileOpen && !accountMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenForPath(null);
        setAccountMenuForPath(null);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (
        accountMenuOpen &&
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node)
      ) {
        setAccountMenuForPath(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [mobileOpen, accountMenuOpen]);

  // Prevent background page scroll while left drawer is open on mobile
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  async function handleLogout() {
    setOpenForPath(null);
    setAccountMenuForPath(null);
    if (signOut) {
      await signOut();
    }
    navigate('/', { replace: true });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-brand-hairline bg-ivory/95 backdrop-blur-md">
        <Container className="flex h-16 items-center justify-between gap-2 px-3.5 sm:h-[72px] sm:px-6 lg:h-20 lg:px-4 xl:gap-4 xl:px-8">
          {/* Left: Mobile Hamburger + Brand Logo & Name */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() =>
                setOpenForPath((prev) =>
                  prev === location.pathname ? null : location.pathname
                )
              }
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={
                mobileOpen ? 'Close navigation menu' : 'Open navigation menu'
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-mocha/20 bg-white text-mocha transition-[border-color,transform] duration-200 hover:border-mocha active:scale-95 sm:h-11 sm:w-11 lg:hidden cursor-pointer"
            >
              {mobileOpen ? (
                <X className="h-5 w-5 transition-transform duration-200 rotate-90" />
              ) : (
                <Menu className="h-5 w-5 transition-transform duration-200" />
              )}
            </button>

            <Link
              to="/"
              aria-label="ABN – Avani Beauty and Nail Studio Home"
              className="min-w-0 shrink-0 rounded-sm focus-visible:outline-none"
            >
              <BrandLogo size="sm" showWordmark priority />
            </Link>
          </div>

          {/* Desktop Single-Line Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden min-w-0 items-center gap-2.5 lg:flex xl:gap-5 2xl:gap-6"
          >
            {DESKTOP_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `abn-nav-link shrink-0 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.04em] transition-colors duration-200 xl:text-xs xl:tracking-[0.11em] ${
                    isActive
                      ? 'font-semibold text-mocha'
                      : 'text-mocha-light hover:text-mocha'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2.5">
            <Link
              to="/cart"
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-mocha/25 bg-white px-2 text-[10px] font-medium uppercase tracking-[0.04em] text-mocha transition-colors hover:border-mocha xl:h-10 xl:px-3 xl:text-xs xl:tracking-[0.08em]"
            >
              <ShoppingBag className="h-4 w-4 shrink-0 text-champagne" />
              <span className="hidden xl:inline">Cart</span>
              {cartCount > 0 && (
                <span
                  key={cartCount}
                  className="abn-pop-subtle inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-mocha px-1.5 text-[10px] font-semibold text-white"
                >
                  {cartCount}
                </span>
              )}
            </Link>

            {isAdmin ? (
              <div
                ref={accountMenuRef}
                className="relative flex shrink-0 items-center"
              >
                <div className="inline-flex h-10 items-center overflow-hidden rounded-sm border border-champagne bg-champagne-soft/60 text-mocha">
                  <Link
                    to="/admin/dashboard"
                    className="inline-flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors hover:bg-champagne-soft xl:px-3 xl:text-xs"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-mocha" />
                    <span>Admin Dashboard</span>
                  </Link>
                  <button
                    type="button"
                    aria-label="Open admin menu"
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    onClick={() =>
                      setAccountMenuForPath((prev) =>
                        prev === location.pathname ? null : location.pathname
                      )
                    }
                    className="inline-flex h-full items-center border-l border-champagne/50 px-2 transition-colors hover:bg-champagne-soft cursor-pointer"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        accountMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Administrator Menu"
                    className="abn-dropdown-enter absolute right-0 top-12 z-50 w-52 rounded-sm border border-gold-hairline bg-white p-1.5 shadow-card"
                  >
                    <Link
                      role="menuitem"
                      to="/admin/dashboard"
                      onClick={() => setAccountMenuForPath(null)}
                      className="flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-medium text-mocha hover:bg-ivory"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-champagne" />
                      Admin Dashboard
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-xs font-medium text-mocha hover:bg-dusty-rose-soft/50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5 text-dusty-rose" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : isAuthenticated ? (
              <div
                ref={accountMenuRef}
                className="relative flex shrink-0 items-center"
              >
                <div className="inline-flex h-10 items-center overflow-hidden rounded-sm border border-mocha/25 bg-white text-mocha">
                  <Link
                    to="/account"
                    className="inline-flex h-full items-center gap-1.5 whitespace-nowrap px-2.5 text-[11px] font-medium uppercase tracking-[0.08em] transition-colors hover:bg-ivory xl:px-3 xl:text-xs"
                  >
                    <User className="h-4 w-4 shrink-0 text-champagne" />
                    <span>My Account</span>
                  </Link>
                  <button
                    type="button"
                    aria-label="Open customer account menu"
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    onClick={() =>
                      setAccountMenuForPath((prev) =>
                        prev === location.pathname ? null : location.pathname
                      )
                    }
                    className="inline-flex h-full items-center border-l border-mocha/15 px-2 transition-colors hover:bg-ivory cursor-pointer"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        accountMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Customer Account Menu"
                    className="abn-dropdown-enter absolute right-0 top-12 z-50 w-52 rounded-sm border border-gold-hairline bg-white p-1.5 shadow-card"
                  >
                    <Link
                      role="menuitem"
                      to="/account"
                      onClick={() => setAccountMenuForPath(null)}
                      className="flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-medium text-mocha hover:bg-ivory"
                    >
                      <User className="h-3.5 w-3.5 text-champagne" />
                      My Profile &amp; Account
                    </Link>
                    <Link
                      role="menuitem"
                      to="/account?tab=orders"
                      onClick={() => setAccountMenuForPath(null)}
                      className="flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-medium text-mocha hover:bg-ivory"
                    >
                      <PackageCheck className="h-3.5 w-3.5 text-champagne" />
                      My Orders
                    </Link>
                    <Link
                      role="menuitem"
                      to="/account?tab=appointments"
                      onClick={() => setAccountMenuForPath(null)}
                      className="flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-medium text-mocha hover:bg-ivory"
                    >
                      <Calendar className="h-3.5 w-3.5 text-champagne" />
                      My Appointments
                    </Link>
                    <Link
                      role="menuitem"
                      to="/account?tab=addresses"
                      onClick={() => setAccountMenuForPath(null)}
                      className="flex items-center gap-2 rounded-sm px-3 py-2 text-xs font-medium text-mocha hover:bg-ivory"
                    >
                      <MapPin className="h-3.5 w-3.5 text-champagne" />
                      Saved Addresses
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="mt-1 flex w-full items-center gap-2 rounded-sm border-t border-brand-hairline px-3 py-2 text-left text-xs font-medium text-mocha hover:bg-dusty-rose-soft/50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5 text-dusty-rose" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-mocha/25 bg-white px-2.5 text-[10px] font-medium uppercase tracking-[0.06em] text-mocha transition-colors hover:border-mocha xl:h-10 xl:px-3.5 xl:text-xs xl:tracking-[0.1em]"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-champagne xl:h-4 xl:w-4" />
                <span>Login</span>
              </Link>
            )}

            <LinkButton
              to="/book-appointment"
              variant="primary"
              size="sm"
              className="min-h-9 h-9 shrink-0 whitespace-nowrap px-2.5 py-0 text-[10px] tracking-[0.05em] xl:min-h-10 xl:h-10 xl:px-4 xl:text-xs xl:tracking-[0.12em]"
            >
              Book Appointment
            </LinkButton>
          </div>

          {/* Right: Mobile Compact Cart Action Only */}
          <div className="flex shrink-0 items-center lg:hidden">
            <Link
              to="/cart"
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm border border-mocha/20 bg-white text-mocha transition-colors hover:border-mocha sm:h-11 sm:w-11"
            >
              <ShoppingBag className="h-4 w-4 text-champagne" />
              {cartCount > 0 && (
                <span
                  key={`m-${cartCount}`}
                  className="abn-pop-subtle absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-mocha px-1 text-[10px] font-semibold text-white"
                >
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </Container>
      </header>

      {/* Left Slide-Out Navigation Drawer (Mobile & Tablet) */}
      <div
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation Menu"
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-50 lg:hidden transition-[visibility] duration-300 ${
          mobileOpen
            ? 'visible pointer-events-auto'
            : 'invisible pointer-events-none'
        }`}
      >
        {/* Dimmed Backdrop Overlay */}
        <div
          aria-hidden="true"
          onClick={() => setOpenForPath(null)}
          className={`fixed inset-0 bg-mocha-dark/45 backdrop-blur-[2px] transition-opacity duration-300 ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Slide-Out Drawer Panel from LEFT */}
        <aside
          className={`relative z-10 flex h-full w-[82vw] max-w-[320px] flex-col border-r border-gold-hairline bg-white shadow-card transition-transform duration-300 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex h-16 items-center justify-between border-b border-brand-hairline bg-ivory px-4">
            <Link
              to="/"
              onClick={() => setOpenForPath(null)}
              className="rounded-sm"
            >
              <BrandLogo size="xs" showWordmark />
            </Link>
            <button
              type="button"
              onClick={() => setOpenForPath(null)}
              aria-label="Close drawer menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-mocha/20 bg-white text-mocha transition-colors hover:border-mocha cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Primary Navigation Links */}
          <nav
            aria-label="Mobile Navigation Links"
            className="flex-1 overflow-y-auto px-3 py-4"
          >
            <ul className="space-y-1">
              {MOBILE_DRAWER_LINKS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.to}
                    style={{
                      transitionDelay: mobileOpen ? `${idx * 35}ms` : '0ms',
                    }}
                    className={`transition-[opacity,transform] duration-300 ease-out ${
                      mobileOpen
                        ? 'opacity-100 translate-x-0'
                        : 'opacity-0 -translate-x-2'
                    }`}
                  >
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setOpenForPath(null)}
                      className={({ isActive }) =>
                        `flex min-h-11 items-center gap-3 rounded-sm px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                          isActive
                            ? 'border-l-2 border-champagne bg-ivory font-semibold text-mocha'
                            : 'text-mocha-light hover:bg-ivory/70 hover:text-mocha'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 text-champagne" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>

            <div className="my-4 border-t border-brand-hairline pt-4 space-y-2.5">
              <LinkButton
                to="/book-appointment"
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => setOpenForPath(null)}
              >
                <Calendar className="h-4 w-4" />
                Book Appointment
              </LinkButton>

              {isAdmin ? (
                <>
                  <LinkButton
                    to="/admin/dashboard"
                    variant="outline"
                    size="md"
                    className="w-full"
                    onClick={() => setOpenForPath(null)}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Admin Dashboard
                  </LinkButton>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm border border-dusty-rose/60 bg-white px-4 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:bg-dusty-rose-soft/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 text-dusty-rose" />
                    Logout
                  </button>
                </>
              ) : isAuthenticated ? (
                <>
                  <LinkButton
                    to="/account"
                    variant="outline"
                    size="md"
                    className="w-full"
                    onClick={() => setOpenForPath(null)}
                  >
                    <User className="h-4 w-4" />
                    My Account
                  </LinkButton>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm border border-dusty-rose/60 bg-white px-4 text-[13px] font-medium uppercase tracking-[0.1em] text-mocha transition-colors hover:bg-dusty-rose-soft/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 text-dusty-rose" />
                    Logout
                  </button>
                </>
              ) : (
                <LinkButton
                  to="/login"
                  variant="outline"
                  size="md"
                  className="w-full whitespace-nowrap"
                  onClick={() => setOpenForPath(null)}
                >
                  <User className="h-4 w-4" />
                  Login
                </LinkButton>
              )}
            </div>
          </nav>

          {/* Drawer Footer */}
          <div className="border-t border-brand-hairline bg-ivory/70 px-4 py-3 text-[11px] text-mocha-light">
            Press-On Nails &bull; Mobile Covers &bull; Studio Beauty
          </div>
        </aside>
      </div>
    </>
  );
}
