/**
 * Public, environment-driven personalization for Thuli.
 *
 * Set these in `.env.local` (or Vercel → Environment Variables) to customize
 * your private couple space without committing personal names or emails to GitHub.
 */

export const APP_SPACE_ID =
  (import.meta.env.VITE_SPACE_ID || '').trim().toLowerCase() || 'thuli-couple-space';

export const APP_OWNER_EMAIL = (import.meta.env.VITE_OWNER_EMAIL || '').trim().toLowerCase();

export const APP_OWNER_NAME = (import.meta.env.VITE_OWNER_NAME || '').trim() || 'Partner';

export const APP_PARTNER_NAME = (import.meta.env.VITE_PARTNER_NAME || '').trim() || 'My Love';

export const APP_CONTACT_URL = (import.meta.env.VITE_CONTACT_URL || '').trim();
