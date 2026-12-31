import { api } from '@/lib/api';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/constants';
import type { BusinessSettings } from '@/types';

/**
 * Fetches business settings from the Express/MongoDB backend,
 * falling back cleanly to defaults if the backend is temporarily offline.
 */
export async function getBusinessSettings(): Promise<BusinessSettings> {
  try {
    const { data } = await api.get<{
      ok: boolean;
      settings?: BusinessSettings;
    }>('/settings');
    return data?.settings ?? DEFAULT_BUSINESS_SETTINGS;
  } catch {
    return DEFAULT_BUSINESS_SETTINGS;
  }
}
