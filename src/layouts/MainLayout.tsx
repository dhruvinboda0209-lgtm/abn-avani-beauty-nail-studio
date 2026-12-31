import type { ReactNode } from 'react';
import { MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import type { BusinessSettings } from '@/types';

interface MainLayoutProps {
  children: ReactNode;
  settings?: BusinessSettings;
}

export function MainLayout({
  children,
  settings = DEFAULT_BUSINESS_SETTINGS,
}: MainLayoutProps) {
  const { pathname } = useLocation();
  const whatsappUrl = buildWhatsAppUrl({ kind: 'general' }, settings);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-ivory text-mocha">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-mocha focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" key={pathname} className="abn-page-enter flex-1">
        {children}
      </main>

      <Footer settings={settings} />

      {/* Floating WhatsApp Quick Enquiry Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Enquire on WhatsApp"
        title="Chat on WhatsApp"
        className="fixed bottom-4 right-4 z-30 inline-flex h-11 w-11 items-center justify-center gap-2 rounded-full border border-champagne/40 bg-mocha text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-card transition-[background-color,box-shadow,transform] duration-250 ease-out hover:-translate-y-0.5 hover:bg-mocha-dark hover:shadow-soft active:scale-95 sm:bottom-5 sm:right-5 sm:h-12 sm:w-auto sm:px-4"
      >
        <MessageCircle className="h-4 w-4 text-champagne" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>
    </div>
  );
}
