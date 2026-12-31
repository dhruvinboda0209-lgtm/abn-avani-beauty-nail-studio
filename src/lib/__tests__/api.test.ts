import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { extractApiError, getApiBaseUrl } from '@/lib/api';

function makeAxiosError(status?: number, data?: unknown, code?: string) {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response =
    status !== undefined
      ? {
          status,
          statusText: 'ERR',
          headers: {},
          config,
          data,
        }
      : undefined;
  return new AxiosError('Request failed', code, config, undefined, response);
}

describe('API Base URL Resolution for Desktop & Mobile LAN', () => {
  const originalLocation = window.location;

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
    vi.unstubAllEnvs();
  });

  it('uses configured localhost URL when accessed from desktop localhost', () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:5000/api');
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, hostname: 'localhost', protocol: 'http:' },
      writable: true,
      configurable: true,
    });

    expect(getApiBaseUrl()).toBe('http://localhost:5000/api');
  });

  it('never points mobile LAN visitors back to localhost', () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:5000/api');
    Object.defineProperty(window, 'location', {
      value: {
        ...originalLocation,
        hostname: '10.39.149.222',
        protocol: 'http:',
      },
      writable: true,
      configurable: true,
    });

    const resolved = getApiBaseUrl();
    expect(resolved).not.toContain('localhost');
    expect(['/api', 'http://10.39.149.222:5000/api']).toContain(resolved);
  });

  it('uses configured Render HTTPS backend URL when deployed on Render static site', () => {
    vi.stubEnv('VITE_API_URL', 'https://abn-studio-api.onrender.com/api');
    Object.defineProperty(window, 'location', {
      value: {
        ...originalLocation,
        hostname: 'abn-studio-web.onrender.com',
        protocol: 'https:',
      },
      writable: true,
      configurable: true,
    });

    expect(getApiBaseUrl()).toBe('https://abn-studio-api.onrender.com/api');

    vi.stubEnv('VITE_API_URL', 'abn-studio-api.onrender.com');
    expect(getApiBaseUrl()).toBe('https://abn-studio-api.onrender.com/api');
  });

  it('distinguishes invalid credentials, disabled accounts, DB failures, backend downtime, server errors, and network failures', () => {
    expect(
      extractApiError(
        makeAxiosError(401, {
          ok: false,
          message:
            'Incorrect email address or password. Please check and try again.',
        })
      )
    ).toMatch(/Incorrect email address or password/i);

    expect(
      extractApiError(
        makeAxiosError(403, {
          ok: false,
          message: 'Your account has been deactivated.',
        })
      )
    ).toMatch(/deactivated/i);

    expect(extractApiError(makeAxiosError(503, {}))).toMatch(
      /Database or authentication service is temporarily unavailable/i
    );

    expect(extractApiError(makeAxiosError(502, ''))).toMatch(
      /backend server is unavailable/i
    );

    expect(extractApiError(makeAxiosError(500, '<html>500</html>'))).toMatch(
      /Server error/i
    );

    expect(extractApiError(makeAxiosError(undefined, undefined, 'ERR_NETWORK'))).toMatch(
      /Network error: unable to connect/i
    );
  });
});
