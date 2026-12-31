import nodemailer from 'nodemailer';

const SMTP_PLACEHOLDER_PATTERNS = [
  '<',
  '>',
  'your_email',
  'your-email',
  'your_app_password',
  'your-app-password',
  'your_smtp',
  'example.com',
  'changeme',
];

function hasRealValue(raw = '') {
  const val = String(raw || '').trim();
  if (!val) return false;
  const lower = val.toLowerCase();
  return !SMTP_PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function isSmtpConfigured() {
  return (
    hasRealValue(process.env.SMTP_HOST) &&
    hasRealValue(process.env.SMTP_USER) &&
    hasRealValue(process.env.SMTP_PASS)
  );
}

export function resolveSmtpSecureOption() {
  const port = Number(process.env.SMTP_PORT || 587);
  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  if (rawSecure === 'true') return true;
  if (rawSecure === 'false') return false;
  return port === 465;
}

export function createSmtpTransporter() {
  if (!isSmtpConfigured()) {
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

export async function sendPasswordResetEmail({ toEmail, fullName, resetUrl }) {
  const transporter = createSmtpTransporter();
  const fromAddress =
    process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim();
  const safeName = String(fullName || 'Guest').trim();

  await transporter.sendMail({
    from: `"ABN – Avani Beauty and Nail Studio" <${fromAddress}>`,
    to: toEmail,
    subject: 'ABN Studio – Reset Your Password',
    text: [
      `Hello ${safeName},`,
      '',
      'We received a request to reset your password for ABN – Avani Beauty and Nail Studio.',
      `Open this single-use link within 20 minutes to choose a new password: ${resetUrl}`,
      '',
      'If you did not request a password reset, please ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#F8F3ED; padding:28px 16px; color:#6B4F45;">
        <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid rgba(198,165,107,0.45); border-radius:4px; padding:28px;">
          <p style="margin:0 0 8px; font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:#C6A56B; font-weight:700;">
            ABN &ndash; AVANI BEAUTY AND NAIL STUDIO
          </p>
          <h1 style="margin:0 0 14px; font-family:Georgia, serif; font-size:24px; color:#6B4F45;">
            Reset Your Password
          </h1>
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
        </div>
      </div>
    `.trim(),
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
  const transporter = createSmtpTransporter();
  const fromAddress =
    process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim();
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

  await transporter.sendMail({
    from: `"ABN – Avani Beauty and Nail Studio" <${fromAddress}>`,
    to: toEmail,
    subject: `ABN Studio Order Update (${orderReference}): ${status}`,
    text: [
      `Hello ${safeName},`,
      '',
      'There is an update on your ABN Studio order:',
      ...detailLines,
      '',
      'You can view live tracking inside My Account -> My Orders.',
    ].join('\n'),
    html: `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#F8F3ED; padding:28px 16px; color:#6B4F45;">
        <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid rgba(198,165,107,0.45); border-radius:4px; padding:28px;">
          <p style="margin:0 0 8px; font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:#C6A56B; font-weight:700;">
            ABN &ndash; AVANI BEAUTY AND NAIL STUDIO
          </p>
          <h1 style="margin:0 0 12px; font-family:Georgia, serif; font-size:24px; color:#6B4F45;">
            Order Update: ${status}
          </h1>
          <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#8A6D62;">
            Hello ${safeName.replace(/[<>&"]/g, '')}, your order <strong>${orderReference}</strong> has been updated.
          </p>
          <div style="background:#F8F3ED; border:1px solid rgba(107,79,69,0.14); border-radius:4px; padding:14px 16px; font-size:13px; line-height:1.7;">
            ${detailLines.map((line) => `<div>${line.replace(/[<>&"]/g, '')}</div>`).join('')}
          </div>
          <p style="margin:18px 0 0; font-size:12px; color:#8A6D62;">
            Sign in to your ABN customer dashboard to view the complete delivery tracking timeline.
          </p>
        </div>
      </div>
    `.trim(),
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
  const transporter = createSmtpTransporter();
  const fromAddress =
    process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim();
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

  await transporter.sendMail({
    from: `"ABN – Avani Beauty and Nail Studio" <${fromAddress}>`,
    to: toEmail,
    subject: `ABN Studio Quote Confirmed (${orderReference}) – Total ₹${Number(totalAmount ?? 0).toLocaleString('en-IN')}`,
    text: [
      `Hello ${safeName},`,
      '',
      'Avani Studio has confirmed the final bill for your custom order:',
      ...summaryLines,
      '',
      'Please sign in to My Account -> My Orders to choose Online Payment or Cash on Delivery.',
    ].join('\n'),
    html: `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#F8F3ED; padding:28px 16px; color:#6B4F45;">
        <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid rgba(198,165,107,0.45); border-radius:4px; padding:28px;">
          <p style="margin:0 0 8px; font-size:11px; letter-spacing:0.22em; text-transform:uppercase; color:#C6A56B; font-weight:700;">
            ABN &ndash; AVANI BEAUTY AND NAIL STUDIO
          </p>
          <h1 style="margin:0 0 12px; font-family:Georgia, serif; font-size:24px; color:#6B4F45;">
            Final Order Bill Confirmed
          </h1>
          <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#8A6D62;">
            Hello ${safeName.replace(/[<>&"]/g, '')}, the final payable amount for order <strong>${orderReference}</strong> is now confirmed:
          </p>
          <div style="background:#F8F3ED; border:1px solid rgba(107,79,69,0.14); border-radius:4px; padding:14px 16px; font-size:13px; line-height:1.8;">
            ${summaryLines.map((line) => `<div>${line.replace(/[<>&"]/g, '')}</div>`).join('')}
          </div>
          <p style="margin:18px 0 0; font-size:12px; color:#8A6D62;">
            Sign in to My Account &rarr; My Orders to complete your payment or select Cash on Delivery.
          </p>
        </div>
      </div>
    `.trim(),
  });
}
