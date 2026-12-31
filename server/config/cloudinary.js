import { v2 as cloudinary } from 'cloudinary';

let configured = false;

function hasRealValue(val) {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) return false;
  return !/your[-_]|placeholder|example/i.test(trimmed);
}

export function isCloudinaryConfigured() {
  return (
    hasRealValue(process.env.CLOUDINARY_CLOUD_NAME) &&
    hasRealValue(process.env.CLOUDINARY_API_KEY) &&
    hasRealValue(process.env.CLOUDINARY_API_SECRET)
  );
}

export function getCloudinaryClient() {
  if (!isCloudinaryConfigured()) {
    return null;
  }

  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: process.env.CLOUDINARY_API_KEY.trim(),
      api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
      secure: true,
    });
    configured = true;
  }

  return cloudinary;
}
