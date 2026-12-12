/**
 * Dealer sign-in gate.
 *
 * Production wiring (Step 1 backend): replace the body of `verifyDealerAccess` with a call to the
 * Dean Strong backend (e.g. a Supabase Edge Function) that checks the email against Shopify customers
 * tagged `dealer` and validates the shop-issued access code. Never ship real access codes or Shopify
 * Admin credentials inside the app bundle.
 */
export interface DealerAccessResult {
  ok: boolean;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidDealerEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export async function verifyDealerAccess(
  email: string,
  accessCode: string
): Promise<DealerAccessResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = accessCode.trim();
  if (!isValidDealerEmail(cleanEmail)) {
    return { ok: false, message: 'Enter the dealer email Dean Strong has on file.' };
  }
  if (cleanCode.length < 4) {
    return { ok: false, message: 'Enter the dealer access code from your Dean Strong welcome email.' };
  }
  // Preview build: the email and code are only format-checked, so this is a price preview, not
  // a sign-in. The estimated net prices come from public product tags, checkout in the app
  // charges retail, and the shop applies dealer pricing on its invoices. Phase 1 replaces this
  // with a server check against Shopify customers tagged `dealer`.
  return {
    ok: true,
    message: 'Dealer price preview on. The shop confirms dealer pricing on your invoice.',
  };
}

export const DEALER_APPLICATION_EMAIL = {
  subject: 'Dealer Account Application (Dean Strong App)',
  body:
    'Shop name:\nContact name:\nPhone:\nShop address:\nBrands you service (Yamaha / Sea-Doo / Kawasaki):\nResale certificate # (attach):\n',
};
