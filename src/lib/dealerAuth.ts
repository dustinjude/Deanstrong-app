/**
 * Dealer price preview.
 *
 * Phase 1: replace `verifyDealerAccess` with a call to the Dean Strong backend that checks the
 * email against Shopify customers tagged `dealer`. Never ship access codes or Shopify Admin
 * credentials inside the app bundle.
 */
export interface DealerAccessResult {
  ok: boolean;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidDealerEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/**
 * Turns on the dealer price preview. Nothing is verified yet: the shop name and billing email
 * are only used to fill in the invoice request the dealer emails to the shop. The estimated
 * net prices come from public product tags, checkout in the app charges retail, and the shop
 * applies dealer pricing on its invoices. Phase 1 replaces this with a server check against
 * Shopify customers tagged `dealer`.
 */
export async function verifyDealerAccess(email: string): Promise<DealerAccessResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidDealerEmail(cleanEmail)) {
    return { ok: false, message: 'Enter the billing email for your invoices.' };
  }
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
