import { api, extractApiError } from '@/lib/api';
import { isSafeMediaUrl } from '@/lib/validation';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function validateProductImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Unsupported file type. Please upload JPG, JPEG, PNG, or WebP images.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'File is too large. Maximum allowed size is 5 MB.';
  }
  return null;
}

/**
 * Uploads a validated product image via Express backend (/api/admin/upload) to Cloudinary.
 * Requires active authenticated admin cookie session.
 */
export async function uploadProductImage(
  file: File,
  folder: 'covers' | 'press-on'
): Promise<{ url?: string; publicId?: string; error?: string }> {
  const validationError = validateProductImageFile(file);
  if (validationError) {
    return { error: validationError };
  }

  try {
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('image', file);

    const { data } = await api.post<{
      ok: boolean;
      url?: string;
      publicId?: string;
      message?: string;
    }>('/admin/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    if (!data?.url || !isSafeMediaUrl(data.url)) {
      return { error: data?.message || 'Image URL failed validation.' };
    }

    return { url: data.url, publicId: data.publicId };
  } catch (error) {
    return {
      error: extractApiError(error, 'Image upload failed.'),
    };
  }
}

/**
 * Deletes an uploaded Cloudinary image via backend admin endpoint when publicId is known.
 */
export async function deleteProductImageFromStorage(
  urlOrPublicId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!urlOrPublicId || urlOrPublicId.startsWith('/')) {
    return { ok: true };
  }

  try {
    // Extract Cloudinary public_id if a res.cloudinary.com URL is provided
    let publicId = urlOrPublicId;
    const match = urlOrPublicId.match(/\/upload\/(?:v\d+\/)?(.+?)\.[a-z0-9]+$/i);
    if (match?.[1]) {
      publicId = match[1];
    }

    await api.delete('/admin/upload', { data: { publicId } });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: extractApiError(error, 'Could not remove uploaded image.'),
    };
  }
}
