export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (payload: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

let sdkLoadPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      sdkLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return sdkLoadPromise;
}

export async function openRazorpayCheckoutModal({
  options,
  onFailure,
}: {
  options: RazorpayCheckoutOptions;
  onFailure: (failure: RazorpayFailureResponse) => void;
}): Promise<{ opened: boolean; error?: string }> {
  const ready = await loadRazorpayCheckoutScript();
  if (!ready || !window.Razorpay) {
    return {
      opened: false,
      error:
        'Unable to load Razorpay Checkout SDK. Please check your internet connection and retry.',
    };
  }

  const instance = new window.Razorpay({
    theme: { color: '#6B4F45' },
    ...options,
  });

  instance.on('payment.failed', (response) => {
    onFailure(response || {});
  });
  instance.open();

  return { opened: true };
}
