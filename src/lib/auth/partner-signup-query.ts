export const ALLOWED_PARTNER_SIGNUP_ORIGINS = ['the-park-townhouse'] as const;

export type PartnerSignupOrigin = (typeof ALLOWED_PARTNER_SIGNUP_ORIGINS)[number];

export type PartnerSignupQuery = {
  tab: 'staff' | 'customer' | 'mitra' | null;
  partnerRole: 'SALES_PARTNER' | 'REFERRAL_PARTNER';
  signupOrigin: PartnerSignupOrigin | null;
};

export function parsePartnerSignupQuery(search: string, hash = ''): PartnerSignupQuery {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const tabParam = String(q.get('tab') || '').trim().toLowerCase();
  const jenis = String(q.get('jenis') || '').trim().toLowerCase();
  const asal = String(q.get('asal') || '').trim().toLowerCase();

  let tab: PartnerSignupQuery['tab'] = null;
  if (tabParam === 'mitra' || tabParam === 'customer' || tabParam === 'staff') tab = tabParam;
  else if (hash === '#mitra') tab = 'mitra';

  return {
    tab,
    partnerRole: jenis === 'referral' ? 'REFERRAL_PARTNER' : 'SALES_PARTNER',
    signupOrigin: (ALLOWED_PARTNER_SIGNUP_ORIGINS as readonly string[]).includes(asal)
      ? (asal as PartnerSignupOrigin)
      : null,
  };
}

export function normalizePartnerSignupOrigin(raw: unknown): PartnerSignupOrigin | null {
  const asal = String(raw || '').trim().toLowerCase();
  return (ALLOWED_PARTNER_SIGNUP_ORIGINS as readonly string[]).includes(asal)
    ? (asal as PartnerSignupOrigin)
    : null;
}
