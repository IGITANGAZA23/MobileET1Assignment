// Small reusable validation rules. Each one returns an error message, or '' when valid.
export const filled = (v) => String(v ?? '').trim().length > 0;

export const required = (message) => (v) => (filled(v) ? '' : message);

export const minLength = (n, requiredMessage, shortMessage) => (v) =>
  !filled(v) ? requiredMessage : v.trim().length < n ? shortMessage : '';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const email = (v) => (!filled(v) ? 'Email address is required.' : EMAIL.test(v.trim()) ? '' : 'Email address is invalid.');
export const optionalEmail = (v) => (!filled(v) || EMAIL.test(v.trim()) ? '' : 'Email address is invalid.');

export const phone = (v) => {
  if (!filled(v)) return 'Phone number is required.';
  const digits = v.replace(/[\s-]/g, '');
  return /^\+?\d{9,15}$/.test(digits) ? '' : 'Enter a valid phone number (9 to 15 digits).';
};

export const isNumber = (v) => /^-?\d+(\.\d+)?$/.test(String(v).trim());
export const isInteger = (v) => /^-?\d+$/.test(String(v).trim());

export const positiveNumber = (label) => (v) =>
  !filled(v) ? `${label} is required.` : !isNumber(v) ? `${label} must be a number.` : Number(v) <= 0 ? `${label} must be greater than 0.` : '';

/** Accepts only real calendar dates written as YYYY-MM-DD. */
export const parseDate = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v).trim());
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return date.getMonth() === Number(m[2]) - 1 && date.getDate() === Number(m[3]) ? date : null;
};
export const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};
export const futureDate = (label) => (v) => {
  if (!filled(v)) return `${label} is required.`;
  const date = parseDate(v);
  if (!date) return `${label} must be a real date (YYYY-MM-DD).`;
  return date < startOfToday() ? `${label} cannot be in the past.` : '';
};
