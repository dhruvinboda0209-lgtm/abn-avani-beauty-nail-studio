import crypto from 'node:crypto';

export function generateOrderReference() {
  const compactDate = new Date().toISOString().slice(2, 10).replaceAll('-', '');
  const randomCode = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ABN-ORD-${compactDate}-${randomCode}`;
}

export function generateBookingReference(appointmentDate) {
  const compactDate = (appointmentDate || new Date().toISOString().slice(0, 10))
    .slice(2)
    .replaceAll('-', '');
  const randomCode = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ABN-APT-${compactDate}-${randomCode}`;
}
