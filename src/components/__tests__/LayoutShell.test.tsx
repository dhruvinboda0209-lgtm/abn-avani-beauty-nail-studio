import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { RevealSection } from '@/components/ui/RevealSection';

describe('App Phase 2 Layout & Mobile-First Drawer Navigation', () => {
  it('renders official logo across navbar, hero, and footer plus main heading', () => {
    render(<App />);

    const logos = screen.getAllByRole('img', {
      name: /ABN – Avani Beauty and Nail Studio official logo/i,
    });
    expect(logos.length).toBeGreaterThanOrEqual(3);

    expect(
      screen.getByRole('heading', {
        name: /Beauty, Elegance & Creativity in Every Detail\./i,
      })
    ).toBeInTheDocument();
  });

  it('opens left slide-out drawer with exact options and closes via close button or link click', () => {
    render(<App />);

    const toggle = screen.getByRole('button', { name: /open navigation menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const drawer = document.getElementById('mobile-navigation');
    expect(drawer).toBeInTheDocument();
    expect(drawer).toHaveAttribute('aria-hidden', 'false');

    const drawerQueries = within(drawer!);
    expect(drawerQueries.getByRole('link', { name: 'Home' })).toHaveAttribute(
      'href',
      '/'
    );
    expect(
      drawerQueries.getByRole('link', { name: 'Press-On Nails' })
    ).toHaveAttribute('href', '/press-on-nails');
    expect(
      drawerQueries.getByRole('link', { name: 'Mobile Covers' })
    ).toHaveAttribute('href', '/mobile-covers');
    expect(
      drawerQueries.getByRole('link', { name: 'Studio Services' })
    ).toHaveAttribute('href', '/beauty-services');
    expect(drawerQueries.getByRole('link', { name: 'About' })).toHaveAttribute(
      'href',
      '/about'
    );
    expect(
      drawerQueries.getByRole('link', { name: 'Contact' })
    ).toHaveAttribute('href', '/contact');
    expect(
      drawerQueries.getByRole('link', { name: /Book Appointment/i })
    ).toHaveAttribute('href', '/book-appointment');
    expect(
      drawerQueries.getByRole('link', { name: /^Login$/i })
    ).toHaveAttribute('href', '/login');
    expect(
      screen.queryByRole('link', {
        name: /Customer Login|Admin Portal|Admin Login|^Admin$/i,
      })
    ).toBeNull();

    // Close button dismisses drawer
    fireEvent.click(screen.getByRole('button', { name: /close drawer menu/i }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    // Re-open and click an option -> auto closes on navigation
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(
      within(document.getElementById('mobile-navigation')!).getByRole('link', {
        name: 'Press-On Nails',
      })
    );
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    // Main content wraps routes with subtle page enter animation
    const main = document.getElementById('main-content');
    expect(main).toHaveClass('abn-page-enter');
  });

  it('renders RevealSection and AnimatedNumber safely without blocking content or reduced-motion access', () => {
    render(
      <div>
        <RevealSection delayMs={60}>
          <p>Luxury Reveal Content</p>
        </RevealSection>
        <span data-testid="kpi-count">
          <AnimatedNumber value={42} />
        </span>
      </div>
    );

    expect(screen.getByText('Luxury Reveal Content')).toBeInTheDocument();
    expect(screen.getByTestId('kpi-count')).toHaveTextContent('42');
  });
});
