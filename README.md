# ABN – Avani Beauty and Nail Studio

Production web application for **ABN – Avani Beauty and Nail Studio**, uniting three studio verticals in one luxury, secure, mobile-first platform:

1. **Professional Nail Extensions & Nail Art**
2. **Traditional Designer Mobile Covers & Custom Orders**
3. **Beauty Parlour & Makeup Services with Appointment Booking**

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router
- **Backend & Storage (Phase 5+):** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Hosting (Phase 9–10):** GitHub & Vercel

## Project Architecture

```text
src/
├── assets/         # Official brand logo & verified reference studio photography
├── components/     # BrandLogo, layout (Navbar, Footer), and accessible UI primitives
├── hooks/          # Custom React hooks
├── layouts/        # Shared page shells (MainLayout)
├── lib/            # Constants, validation, WhatsApp integration, Supabase client
├── pages/          # Public studio routes & protected Admin Dashboard
├── services/       # Data access & RPC service wrappers
└── types/          # Strict TypeScript definitions for database & UI models
```

## Local Development

1. Copy `.env.example` to `.env.local` and configure public-safe environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
   Never place `SUPABASE_SERVICE_ROLE_KEY` or secret keys in frontend variables.
2. Install dependencies and start the development server:

```bash
npm install
npm run dev
```

## Verification Scripts

```bash
npm run typecheck   # Strict TypeScript compilation check
npm run lint        # ESLint code quality checks
npm run test:run    # Automated unit & component tests (Vitest)
npm run build       # Production Vite bundle
```
