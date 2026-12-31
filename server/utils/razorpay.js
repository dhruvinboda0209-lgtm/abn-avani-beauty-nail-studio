import crypto from 'node:crypto';

const PLACEHOLDER_RE = /(your[-_]|placeholder|example|<|>|changeme)/i;

export function isRazorpayConfigured() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? '';
  if (!keyId || !keySecret) return false;
  if (PLACEHOLDER_RE.test(keyId) || PLACEHOLDER_RE.test(keySecret)) return false;
  return keyId.startsWith('rzp_') && keySecret.length >= 10;
}

export function getRazorpayConfig() {
  if (!isRazorpayConfigured()) {
    throw new Error(
      'Razorpay online payments are not configured yet (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env).'
    );
  }
  const keyId = process.env.RAZORPAY_KEY_ID.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET.trim();
  return {
    keyId,
    keySecret,
    mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
  };
}

export async function createRazorpayGatewayOrder({
  amountPaise,
  currency = 'INR',
  receipt,
  notes = {},
}) {
  const { keyId, keySecret, mode } = getRazorpayConfig();
  const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency,
      receipt: String(receipt).slice(0, 40),
      notes,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.id) {
    const desc =
      data?.error?.description ||
      data?.message ||
      'Unable to initialize online payment with Razorpay.';
    const err = new Error(desc);
    err.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw err;
  }

  return {
    id: data.id,
    amount: data.amount,
    currency: data.currency || currency,
    keyId,
    mode,
  };
}

export function verifyRazorpayPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? '',
}) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !keySecret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(String(razorpaySignature).trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
