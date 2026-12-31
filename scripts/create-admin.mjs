/**
 * Secure Server-Side Initial Administrator Setup Script for ABN Studio.
 *
 * IMPORTANT SECURITY RULES:
 * - Never commit or hardcode real credentials in this file.
 * - Never expose SUPABASE_SERVICE_ROLE_KEY in VITE_* frontend env variables.
 * - Run locally with temporary environment variables or interactive prompts.
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
 *   $env:ADMIN_EMAIL="owner@example.com"
 *   $env:ADMIN_PASSWORD="YourStrongPassword1"
 *   npm run setup:admin
 */

import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function validatePassword(pw) {
  if (!pw || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/\d/.test(pw)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const supabaseUrl =
      process.env.SUPABASE_URL?.trim() ||
      (await rl.question('Supabase Project URL (https://...supabase.co): ')).trim();
    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
      (await rl.question('Supabase Service Role Key (never put in .env.local): ')).trim();
    const adminEmail = (
      process.env.ADMIN_EMAIL?.trim() ||
      (await rl.question('Initial Admin Email: ')).trim()
    ).toLowerCase();
    const adminPassword =
      process.env.ADMIN_PASSWORD ||
      (await rl.question('Initial Admin Password (min 8 chars, upper, lower, digit): '));
    const adminName =
      process.env.ADMIN_NAME?.trim() || 'ABN Studio Administrator';

    if (!supabaseUrl.startsWith('https://') || supabaseUrl.includes('your-project-id')) {
      console.error('Error: Valid SUPABASE_URL is required.');
      process.exitCode = 1;
      return;
    }
    if (!serviceRoleKey || serviceRoleKey.length < 20) {
      console.error('Error: Valid SUPABASE_SERVICE_ROLE_KEY is required.');
      process.exitCode = 1;
      return;
    }
    if (!isValidEmail(adminEmail)) {
      console.error('Error: Valid ADMIN_EMAIL is required.');
      process.exitCode = 1;
      return;
    }
    const pwErr = validatePassword(adminPassword);
    if (pwErr) {
      console.error(`Error: ${pwErr}`);
      process.exitCode = 1;
      return;
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Check if user already exists
    const { data: listData, error: listErr } = await adminClient.auth.admin.listUsers();
    if (listErr) {
      console.error('Failed to query Supabase Auth users:', listErr.message);
      process.exitCode = 1;
      return;
    }

    let targetUser = listData.users.find(
      (u) => u.email?.toLowerCase() === adminEmail
    );

    if (!targetUser) {
      const { data: created, error: createErr } =
        await adminClient.auth.admin.createUser({
          email: adminEmail,
          password: adminPassword,
          email_confirm: true,
          user_metadata: { full_name: adminName },
        });

      if (createErr || !created.user) {
        console.error('Failed to create admin user:', createErr?.message);
        process.exitCode = 1;
        return;
      }
      targetUser = created.user;
      console.log(`Created auth user for ${adminEmail} (${targetUser.id}).`);
    } else {
      const { error: updatePwErr } =
        await adminClient.auth.admin.updateUserById(targetUser.id, {
          password: adminPassword,
          email_confirm: true,
        });
      if (updatePwErr) {
        console.error('Failed to update existing user password:', updatePwErr.message);
        process.exitCode = 1;
        return;
      }
      console.log(`Updated existing auth user ${adminEmail} (${targetUser.id}).`);
    }

    // Assign admin role securely in public.profiles
    const { error: profileErr } = await adminClient
      .from('profiles')
      .upsert({
        id: targetUser.id,
        full_name: adminName,
        email: adminEmail,
        role: 'admin',
        updated_at: new Date().toISOString(),
      });

    if (profileErr) {
      console.error('Failed to assign admin role in profiles:', profileErr.message);
      process.exitCode = 1;
      return;
    }

    console.log('');
    console.log('SUCCESS: ABN Administrator account configured.');
    console.log(`  Email: ${adminEmail}`);
    console.log('  Role:  admin');
    console.log('  Login: /admin/login');
  } finally {
    rl.close();
  }
}

void main();
