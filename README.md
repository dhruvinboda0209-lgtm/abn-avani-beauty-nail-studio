# ABN – Avani Beauty and Nail Studio

Modern luxury full-stack MERN web application for **ABN – Avani Beauty and Nail Studio**, combining e-commerce customisation, studio service discovery, appointment booking, customer order tracking, and role-protected store management.

---

## Key Features

- **Press-On Nails Storefront (`/press-on-nails`)**
  - Curated nail sets with colour, design motif, shape selection, custom instructions, live stock enforcement, interactive quantity controls, and instant WhatsApp enquiry fallback.
- **Traditional Mobile Covers (`/mobile-covers`)**
  - Handcrafted traditional mobile covers with free-text customer phone model input, custom design instructions, real-time bill calculation, cart integration, and direct website ordering or WhatsApp enquiry.
- **Studio Services & Appointment Booking (`/beauty-services`, `/book-appointment`)**
  - Selectable cards for **Hair Styling**, **Nail Extensions**, and **Makeup**, date/time slot scheduling, mandatory customer address validation, and database persistence.
- **Unified Role-Based Authentication (`/login`)**
  - Single login portal backed by bcrypt password hashing, JWT authentication, and HTTP-only cookies that automatically routes verified administrators to `/admin/dashboard` and customers to `/account`.
  - Self-service customer registration (`/register`), forgot password (`/forgot-password`), single-use time-limited reset links (`/reset-password`), and change password.
- **Customer Dashboard (`/account`)**
  - Manage profile details, saved delivery addresses, active shopping cart, itemized order bills, payment statuses, and live order delivery timelines.
- **Admin Portal (`/admin/dashboard`)**
  - Protected backend-verified admin console featuring dashboard metrics, product & Cloudinary image management, order acceptance & delivery tracking (courier, dispatch/delivery dates, tracking number), appointment management, customer management, business settings, and analytics.
- **Checkout & Dual Payment Workflow (`/checkout`)**
  - Server-computed bills (subtotal, delivery charges, discounts, additional charges) with support for **Cash on Delivery (COD)**, **Razorpay** online payment (server-side order creation & HMAC signature verification), and **Consultation Quote** billing workflows.

---

## Screenshots

> Screenshots will be added here once approved visuals are supplied.

| Area | Preview |
| --- | --- |
| Home & Brand Showcase | _Placeholder — Desktop & mobile hero storefront screenshot_ |
| Press-On Nails & Customiser | _Placeholder — Interactive colour/design/shape customiser screenshot_ |
| Mobile Covers & Cart Checkout | _Placeholder — Bill summary, COD & Razorpay selection screenshot_ |
| Appointment Booking | _Placeholder — Service cards & booking confirmation screenshot_ |
| Customer & Admin Dashboards | _Placeholder — Order tracking & admin management portal screenshot_ |

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router DOM, Axios, Lucide Icons, Vitest + Testing Library
- **Backend:** Node.js, Express, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `express-validator`, `helmet`, `cors`, `express-rate-limit`
- **Database:** MongoDB Atlas
- **Media, Email & Payments:** Cloudinary + Multer (product images), Nodemailer (SMTP transactional & password reset emails), Razorpay (HMAC-verified online payments)

---

## Project Structure

```text
├── public/                 # Static icons, brand logos, and public studio imagery
├── server/
│   ├── config/             # Env loader, MongoDB Atlas connection, Cloudinary, admin bootstrap
│   ├── controllers/        # Auth, products, orders, appointments, users, admin handlers
│   ├── middleware/         # JWT auth, role guards, input sanitization, upload & error handling
│   ├── models/             # Mongoose schemas (User, Product, Service, Order, Appointment, etc.)
│   ├── routes/             # REST API routes mounted under /api/*
│   ├── scripts/            # CLI utilities (createAdmin.js, seedCatalog.js)
│   ├── tests/              # Backend API & security integration tests
│   └── server.js           # Express application entry point & /api/health endpoint
├── src/
│   ├── assets/             # Bundled brand and catalog images
│   ├── components/         # Reusable layout, catalog, checkout, and UI components
│   ├── context/            # Auth, Cart, and Studio state providers
│   ├── lib/                # Axios client, constants, validation, media, WhatsApp & Razorpay helpers
│   ├── pages/              # Public pages, auth pages, Customer Dashboard & Admin Portal
│   └── services/           # Typed API service layer
├── .env.example            # Frontend public environment variable template
├── server/.env.example     # Backend environment variable template
├── package.json            # Root scripts & frontend dependencies
└── vercel.json             # SPA rewrites & security headers for Vercel deployment
```

---

## Local Setup Instructions

### 1. Prerequisites

- Node.js `v20+` and npm `v10+`
- A **MongoDB Atlas** cluster (M0 free tier or dedicated cluster)
- Optional integrations: **Cloudinary** (image uploads), **Razorpay** (test/live online payments), and **SMTP** (e.g. Gmail App Password for password reset & order notification emails)

### 2. Frontend Setup

1. Install root dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Configure public frontend URLs in `.env.local`:
   ```dotenv
   VITE_API_URL=http://localhost:5000/api
   VITE_SITE_URL=http://localhost:5173
   ```
   Never put database URIs, JWT secrets, or secret API keys into `VITE_*` variables.

### 3. Backend Setup

1. Install backend dependencies:
   ```bash
   cd server
   npm install
   cd ..
   ```
2. Copy `server/.env.example` to `server/.env`:
   ```bash
   cp server/.env.example server/.env
   ```

### 4. MongoDB Atlas Setup

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/) and create a cluster (or select your existing cluster).
2. Under **Database Access**, create a database user with **Read and write to any database** permissions. Use a strong password and URL-encode special characters (such as `@`, `#`, `:`, `/`, `%`) when embedding in the URI.
3. Under **Network Access**, allow your development IP address (or configure restricted cloud deployment IPs for production).
4. Copy the Node.js connection string into `MONGODB_URI` inside `server/.env`:
   ```dotenv
   MONGODB_URI=mongodb+srv://<username>:<url_encoded_password>@<your-cluster>.mongodb.net/abn_studio?retryWrites=true&w=majority
   MONGODB_DB_NAME=abn_studio
   ```

### 5. Environment Variable Configuration (`server/.env`)

Reference `server/.env.example` for all supported backend variables:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `MONGODB_DB_NAME` | MongoDB Atlas connection string & database name |
| `PORT`, `NODE_ENV`, `CLIENT_URL` | Express port (`5000`), runtime mode, allowed CORS origin(s) |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Cryptographically random 32+ char signing secret & token TTL |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | Optional initial admin bootstrap details (backend-only) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image storage credentials for admin product uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Transactional SMTP configuration for reset & order emails |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay gateway credentials (use `rzp_test_*` in development) |

Generate a strong local `JWT_SECRET` using Node.js:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 6. Admin Account Setup (Secure, No Hardcoded Credentials)

- **Option A (Interactive CLI):** Run `npm run setup:admin` from the root folder and enter the administrator email, mobile number, and strong password interactively when prompted.
- **Option B (Startup Env Bootstrap):** Temporarily set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` for initial startup, verify admin sign-in via `/login`, and change the password anytime from the Admin Dashboard (**Change Password**).

There is **no public admin registration** route. Customer sign-ups always receive the `customer` role, and `/api/admin/*` endpoints enforce server-side role verification.

### 7. Running Locally

Seed catalog items and default studio settings (optional initial setup):
```bash
npm run seed
```

Start frontend (`http://localhost:5173`) and backend (`http://localhost:5000`) together:
```bash
npm run dev:full
```

Or run them separately:
```bash
npm run server:dev   # Express API on http://localhost:5000 (health check: /api/health)
npm run dev          # Vite frontend on http://localhost:5173
```

### Verification Commands

```bash
npm run typecheck    # TypeScript strict check
npm run lint         # ESLint check
npm run test:run     # Frontend unit & component tests (Vitest)
npm run server:test  # Backend API & security tests (Node test runner)
npm run build        # Production frontend bundle verification
```

---

## Deployment Instructions (₹0 Free Tier on Render)

Included [`render.yaml`](./render.yaml) configures both services on Render's **₹0/month Free Tier**:

1. **Backend Web Service (`abn-studio-api` — Render Free Node Service):**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start` (binds to `0.0.0.0:$PORT`)
   - Health Check Path: `/api/health`
   - Required Environment Variables: `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL` (your Render static site URL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE`, Cloudinary credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`), Razorpay keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`), and HTTPS Email API (`BREVO_API_KEY` or `RESEND_API_KEY` + `EMAIL_FROM`).
   - **Important for Render Free Tier Email:** Render blocks outbound SMTP ports (`25`, `465`, `587`) on Free Web Services, so password recovery and order notifications automatically use HTTPS Port `443` when `BREVO_API_KEY` or `RESEND_API_KEY` is set.
   - **MongoDB Atlas Network Access:** Because Render free services use dynamic outbound IPs, allow Render's outbound IPs (or `0.0.0.0/0` in MongoDB Atlas Network Access alongside strong database credentials).
2. **Frontend Static Site (`abn-studio-web` — Render Always-Free Static Site):**
   - Root Directory: `.` (repository root)
   - Build Command: `npm install && npm run build`
   - Publish Directory: `dist`
   - Rewrite Rule: `/* -> /index.html` (`Rewrite` for React Router SPA routes)
   - Required Build Environment Variables:
     - `VITE_API_URL=https://<your-backend-service>.onrender.com/api`
     - `VITE_SITE_URL=https://<your-frontend-service>.onrender.com`
3. **Production Payment Switch:**
   - Test checkout thoroughly using `rzp_test_*` keys first before configuring live `rzp_live_*` Razorpay keys on the backend.

---

## Security Notes

- Never commit `.env`, `.env.local`, `server/.env`, database dumps, API keys, or customer records to Git.
- Never place backend secrets (`MONGODB_URI`, `JWT_SECRET`, `RAZORPAY_KEY_SECRET`, `CLOUDINARY_API_SECRET`, `SMTP_PASS`, `ADMIN_PASSWORD`) in frontend `VITE_*` variables.
- Backend API routes enforce Helmet headers, strict CORS allowlists, request rate limiting, input sanitization, bcrypt password hashing, JWT signature verification, and server-side price/order total computation.
- Always switch `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` only after verifying webhook/checkout signature verification end-to-end.
