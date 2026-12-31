import nodemailer from 'nodemailer';

const PLACEHOLDER_PATTERNS = [
  'your_email',
  'your-email',
  'your_app_password',
  'your-app-password',
  'your_smtp',
  'your_resend',
  'your-resend',
  'your_brevo',
  'your-brevo',
  'example.com',
  'changeme',
  'placeholder',
];

const PLACEHOLDER_ANGLE_RE =
  /<\s*(your|example|email|smtp|resend|brevo|password|key|secret|token|user|from|api)[^<>]*>/i;

function hasRealValue(raw = '') {
  const val = String(raw || '').trim();
  if (!val) return false;
  if (PLACEHOLDER_ANGLE_RE.test(val)) return false;
  const lower = val.toLowerCase();
  return !PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function getEmailProvider() {
  if (hasRealValue(process.env.RESEND_API_KEY)) {
    return 'resend';
  }
  if (hasRealValue(process.env.BREVO_API_KEY)) {
    return 'brevo';
  }
  if (
    hasRealValue(process.env.SMTP_HOST) &&
    hasRealValue(process.env.SMTP_USER) &&
    hasRealValue(process.env.SMTP_PASS)
  ) {
    return 'smtp';
  }
  return 'none';
}

export function isEmailConfigured() {
  return getEmailProvider() !== 'none';
}

export function isSmtpConfigured() {
  return isEmailConfigured();
}

export function resolveSmtpSecureOption() {
  const port = Number(process.env.SMTP_PORT || 587);
  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  if (rawSecure === 'true') return true;
  if (rawSecure === 'false') return false;
  return port === 465;
}

export function createSmtpTransporter() {
  if (
    !hasRealValue(process.env.SMTP_HOST) ||
    !hasRealValue(process.env.SMTP_USER) ||
    !hasRealValue(process.env.SMTP_PASS)
  ) {
    throw new Error('SMTP mail delivery is not configured.');
  }

  const host = process.env.SMTP_HOST.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = resolveSmtpSecureOption();

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.trim(),
    },
  });
}

function parseSenderIdentity() {
  const raw =
    (hasRealValue(process.env.EMAIL_FROM) && process.env.EMAIL_FROM.trim()) ||
    (hasRealValue(process.env.RESEND_FROM) && process.env.RESEND_FROM.trim()) ||
    (hasRealValue(process.env.SMTP_FROM) && process.env.SMTP_FROM.trim()) ||
    (hasRealValue(process.env.SMTP_USER) && process.env.SMTP_USER.trim()) ||
    '';

  const defaultName = 'ABN – Avani Beauty and Nail Studio';
  if (!raw) {
    return { name: defaultName, email: '', formatted: '' };
  }

  const bracketMatch = raw.match(/^(.*?)\s*<([^<>@\s]+@[^<>@\s]+)>$/);
  if (bracketMatch) {
    const parsedName = bracketMatch[1].replace(/^["']|["']$/g, '').trim() || defaultName;
    const parsedEmail = bracketMatch[2].trim();
    return {
      name: parsedName,
      email: parsedEmail,
      formatted: `"${parsedName}" <${parsedEmail}>`,
    };
  }

  return {
    name: defaultName,
    email: raw,
    formatted: `"${defaultName}" <${raw}>`,
  };
}

function renderEmailShell({ title, bodyHtml }) {
  return `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#F8F3ED; padding:28px 16px; color:#6B4F45;">
      <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid rgba(198,165,107,0.45); border-radius:4px; padding:28px;">
        <p style="margin:0 0 8px; font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:#C6A56B; font-weight:700;">
          ABN &ndash; AVANI BEAUTY AND NAIL STUDIO
        </p>
        <h1 style="margin:0 0 14px; font-family:Georgia, serif; font-size:24px; color:#6B4F45;">
          ${title}
        </h1>
        ${bodyHtml}
      </div>
    </div>
  `.trim();
}

async function dispatchEmailMessage({ toEmail, subject, text, html }) {
  const provider = getEmailProvider();
  const sender = parseSenderIdentity();

  if (provider === 'resend') {
    const fromHeader = sender.formatted || 'ABN Studio <onboarding@resend.dev>';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromHeader,
        to: [toEmail],
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(
        payload?.message || payload?.error || `Resend API error (${response.status}).`
      );
    }
    return;
  }

  if (provider === 'brevo') {
    if (!sender.email) {
      throw new Error(
        'EMAIL_FROM must be set to your verified Brevo sender email address.'
      );
    }
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': process.env.BREVO_API_KEY.trim(),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: toEmail }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(
        payload?.message || `Brevo API error (${response.status}).`
      );
    }
    return;
  }

  if (provider === 'smtp') {
    const transporter = createSmtpTransporter();
    await transporter.sendMail({
      from: sender.formatted,
      to: toEmail,
      subject,
      text,
      html,
    });
    return;
  }

  throw new Error('Transactional email provider is not configured on the server.');
}

export async function sendPasswordResetEmail({ toEmail, fullName, resetUrl }) {
  const safeName = String(fullName || 'Guest').trim();

  await dispatchEmailMessage({
    toEmail,
    subject: 'ABN Studio – Reset Your Password',
    text: [
      `Hello ${safeName},`,
      '',
      'We received a request to reset your password for ABN – Avani Beauty and Nail Studio.',
      `Open this single-use link within 20 minutes to choose a new password: ${resetUrl}`,
      '',
      'If you did not request a password reset, please ignore this email.',
    ].join('\n'),
    html: renderEmailShell({
      title: 'Reset Your Password',
      bodyHtml: `
        <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#8A6D62;">
          Hello ${safeName.replace(/[<>&"]/g, '')},<br />
          We received a request to reset the password on your ABN customer account.
        </p>
        <p style="margin:24px 0;">
          <a href="${resetUrl}" style="display:inline-block; background:#6B4F45; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:4px; font-size:13px; letter-spacing:0.12em; text-transform:uppercase; font-weight:600;">
            Reset Password
          </a>
        </p>
        <p style="margin:0 0 12px; font-size:12px; line-height:1.6; color:#8A6D62;">
          This single-use link expires in <strong>20 minutes</strong>. If the button does not work, copy and paste this link into your browser:<br />
          <span style="word-break:break-all; color:#6B4F45;">${resetUrl}</span>
        </p>
        <hr style="border:none; border-top:1px solid rgba(107,79,69,0.14); margin:20px 0;" />
        <p style="margin:0; font-size:11px; color:#8A6D62;">
          If you did not request this password reset, you can safely ignore this email.
        </p>
      `,
    }),
  });
}

export async function sendOrderStatusNotificationEmail({
  toEmail,
  customerName,
  orderReference,
  status,
  expectedDeliveryDate,
  estimatedDispatchDate,
  courierName,
  trackingNumber,
  deliveryNotes,
}) {
  const safeName = String(customerName || 'Valued Guest').trim();

  const detailLines = [
    `Order Reference: ${orderReference}`,
    `Updated Status: ${status}`,
    estimatedDispatchDate ? `Estimated Dispatch Date: ${estimatedDispatchDate}` : null,
    expectedDeliveryDate ? `Expected Delivery Date: ${expectedDeliveryDate}` : null,
    courierName ? `Courier Partner: ${courierName}` : null,
    trackingNumber ? `Tracking Number: ${trackingNumber}` : null,
    deliveryNotes ? `Delivery Instructions: ${deliveryNotes}` : null,
  ].filter(Boolean);

  await dispatchEmailMessage({
    toEmail,
    subject: `ABN Studio Order Update (${orderReference}): ${status}`,
    text: [
      `Hello ${safeName},`,
      '',
      'There is an update on your ABN Studio order:',
      ...detailLines,
      '',
      'You can view live tracking inside My Account -> My Orders.',
    ].join('\n'),
    html: renderEmailShell({
      title: `Order Update: ${status}`,
      bodyHtml: `
        <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#8A6D62;">
          Hello ${safeName.replace(/[<>&"]/g, '')}, your order <strong>${orderReference}</strong> has been updated.
        </p>
        <div style="background:#F8F3ED; border:1px solid rgba(107,79,69,0.14); border-radius:4px; padding:14px 16px; font-size:13px; line-height:1.7;">
          ${detailLines.map((line) => `<div>${line.replace(/[<>&"]/g, '')}</div>`).join('')}
        </div>
        <p style="margin:18px 0 0; font-size:12px; color:#8A6D62;">
          Sign in to your ABN customer dashboard to view the complete delivery tracking timeline.
        </p>
      `,
    }),
  });
}

export async function sendOrderPriceConfirmedEmail({
  toEmail,
  customerName,
  orderReference,
  subtotalAmount,
  discountAmount,
  additionalCharges,
  deliveryCharge,
  totalAmount,
}) {
  const safeName = String(customerName || 'Valued Guest').trim();

  const summaryLines = [
    `Order Reference: ${orderReference}`,
    `Product Subtotal: ₹${Number(subtotalAmount ?? totalAmount ?? 0).toLocaleString('en-IN')}`,
    Number(discountAmount) > 0
      ? `Discount: -₹${Number(discountAmount).toLocaleString('en-IN')}`
      : null,
    Number(additionalCharges) > 0
      ? `Additional Charges: ₹${Number(additionalCharges).toLocaleString('en-IN')}`
      : null,
    `Delivery Charges: ₹${Number(deliveryCharge ?? 0).toLocaleString('en-IN')}`,
    `Final Amount Payable: ₹${Number(totalAmount ?? 0).toLocaleString('en-IN')}`,
  ].filter(Boolean);

  await dispatchEmailMessage({
    toEmail,
    subject: `ABN Studio Quote Confirmed (${orderReference}) – Total ₹${Number(totalAmount ?? 0).toLocaleString('en-IN')}`,
    text: [
      `Hello ${safeName},`,
      '',
      'Avani Studio has confirmed the final bill for your custom order:',
      ...summaryLines,
      '',
      'Please sign in to My Account -> My Orders to choose Online Payment or Cash on Delivery.',
    ].join('\n'),
    html: renderEmailShell({
      title: 'Final Order Bill Confirmed',
      bodyHtml: `
        <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#8A6D62;">
          Hello ${safeName.replace(/[<>&"]/g, '')}, the final payable amount for order <strong>${orderReference}</strong> is now confirmed:
        </p>
        <div style="background:#F8F3ED; border:1px solid rgba(107,79,69,0.14); border-radius:4px; padding:14px 16px; font-size:13px; line-height:1.8;">
          ${summaryLines.map((line) => `<div>${line.replace(/[<>&"]/g, '')}</div>`).join('')}
        </div>
        <p style="margin:18px 0 0; font-size:12px; color:#8A6D62;">
          Sign in to My Account &rarr; My Orders to complete your payment or select Cash on Delivery.
        </p>
      `,
    }),
  });
}
