import axios from 'axios';

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim();

  if (typeof window !== 'undefined' && window.location?.hostname) {
    const pageHost = window.location.hostname;
    const isPageLocalhost =
      pageHost === 'localhost' || pageHost === '127.0.0.1' || pageHost === '::1';

    // When a mobile or tablet device opens the site via LAN IP (e.g. 10.x.x.x or 192.168.x.x),
    // never let a localhost VITE_API_URL point requests to the phone's own loopback interface.
    if (!isPageLocalhost) {
      if (
        !configured ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(configured)
      ) {
        if (import.meta.env.DEV) {
          return '/api';
        }
        return `${window.location.protocol}//${pageHost}:5000/api`;
      }
    }
  }

  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return import.meta.env.DEV ? '/api' : 'http://localhost:5000/api';
}

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
});

export function isConnectivityOrServerOutage(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return true;
  const status = error.response.status;
  return status === 502 || status === 503 || status === 504;
}

export function extractApiError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as { message?: unknown } | undefined;
    const serverMsg =
      data && typeof data === 'object' && typeof data.message === 'string'
        ? data.message.trim()
        : '';

    if (serverMsg) {
      return serverMsg;
    }

    if (error.code === 'ECONNABORTED') {
      return 'Network request timed out while contacting the ABN backend server. Please check your connection and try again.';
    }

    if (!error.response) {
      return 'Network error: unable to connect to the ABN backend server. Verify the backend server is running and reachable from this device.';
    }

    if (status === 502 || status === 504) {
      return 'ABN backend server is unavailable. Start the backend server (npm run server:dev) and try again.';
    }

    if (status === 503) {
      return 'Database or authentication service is temporarily unavailable. Please verify MongoDB Atlas connection.';
    }

    if (status === 401) {
      return 'Incorrect email address or password. Please check and try again.';
    }

    if (status === 403) {
      return 'Your account is disabled or you do not have permission for this action.';
    }

    if (typeof status === 'number' && status >= 500) {
      return 'Server error while processing your request. Please try again shortly.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
