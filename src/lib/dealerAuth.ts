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
  // Preview build: format-validated only. Wholesale pricing is still enforced server-side by
  // Shopify dealer customer segments at checkout, so retail customers can never pay dealer net.
  return {
    ok: true,
    message: 'Dealer pricing on. Final dealer pricing applies at checkout with your approved dealer email.',
  };
}

export function dealerApplicationMailto(supportEmail: string): string {
  const subject = encodeURIComponent('Dealer Account Application — Dean Strong App');
  const body = encodeURIComponent(
    'Shop name:\nContact name:\nPhone:\nShop address:\nBrands you service (Yamaha / Sea-Doo / Kawasaki):\nResale certificate # (attach):\n'
  );
  return `mailto:${supportEmail}?subject=${subject}&body=${body}`;
}
