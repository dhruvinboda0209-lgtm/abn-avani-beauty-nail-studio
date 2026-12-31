# ABN Studio Initial Admin Setup Guide

Follow these steps once your Supabase project credentials are added to `.env.local` and migrations `001` through `004` have been run in **Supabase Dashboard → SQL Editor**.

## Security Rules
- There is **no** public admin registration form.
- Customer self-registration via `/register` always creates `role = 'customer'` via `public.handle_new_user()`.
- Non-admin users are blocked by PostgreSQL RLS and `trg_prevent_profile_role_escalation` from changing their own `role`.
- Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` or any `VITE_*` variable.

## Option 1: Secure Setup Script (`npm run setup:admin`)
Run this locally in PowerShell using temporary session-only environment variables (or interactive prompts):

```powershell
$env:SUPABASE_URL = "https://your-project-id.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "your-supabase-service-role-key"
$env:ADMIN_EMAIL = "owner@example.com"
$env:ADMIN_PASSWORD = "ChooseAStrongPassword1"
npm run setup:admin
```

After running, clear the temporary variable or close the terminal:
```powershell
Remove-Item Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
```

## Option 2: Supabase Dashboard + SQL Editor
1. Open **Supabase Dashboard → Authentication → Users → Add User**.
2. Enter your Admin Email and strong password (or invite via email) and create the user.
3. Copy the newly generated User UUID.
4. Run this query in **Supabase Dashboard → SQL Editor**:

```sql
UPDATE public.profiles
SET role = 'admin',
    full_name = 'ABN Studio Administrator'
WHERE id = 'PASTE-ADMIN-USER-UUID-HERE';
```

## Signing In & Resetting Admin Password
- **Admin Login URL:** `/admin/login`
- **Dashboard URL after Login:** `/admin/dashboard`
- To change or reset the admin password later, use **Forgot Password** on `/admin/login` (`/forgot-password?portal=admin`) or update the password directly in **Supabase Dashboard → Authentication → Users**.
