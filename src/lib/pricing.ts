export interface DealerNetResult {
  hasDealerDiscount: boolean;
  dealerPrice: number;
  msrpPrice: number;
  savings: number;
  badge: string;
}

/**
 * Mirrors Shopify live theme `snippets/ds-dealer-price.liquid` and automatic dealer segment rules.
 * Uses ONLY public retail pricing and tier tags (never references any distributor cost).
 */
export function computeDealerNet(price: number, tags: string[] = []): DealerNetResult {
  const msrp = Math.max(0, Number(price || 0));
  if (msrp <= 0) {
    return { hasDealerDiscount: false, dealerPrice: msrp, msrpPrice: msrp, savings: 0, badge: '' };
  }

  let dealerPrice = msrp;
  let badge = '';
  let hasDealerDiscount = false;

  if (tags.includes('dealer-ecu-400')) {
    dealerPrice = Math.max(400, msrp - 150);
    badge = 'DEALER $400';
    hasDealerDiscount = true;
  } else if (tags.includes('dealer-20')) {
    dealerPrice = Number((msrp * 0.8).toFixed(2));
    badge = 'DEALER -20%';
    hasDealerDiscount = true;
  } else if (tags.includes('dealer-kit-10')) {
    dealerPrice = Number((msrp * 0.9).toFixed(2));
    badge = 'DEALER -10% KIT';
    hasDealerDiscount = true;
  } else if (tags.includes('dealer-15')) {
    dealerPrice = Number((msrp * 0.85).toFixed(2));
    badge = 'DEALER NET';
    hasDealerDiscount = true;
  } else if (tags.includes('dealer-12')) {
    dealerPrice = Number((msrp * 0.88).toFixed(2));
    badge = 'DEALER NET';
    hasDealerDiscount = true;
  } else if (tags.includes('dealer-1075')) {
    dealerPrice = Number((msrp * 0.893).toFixed(2));
    badge = 'DEALER NET';
    hasDealerDiscount = true;
  }

  return {
    hasDealerDiscount,
    dealerPrice,
    msrpPrice: msrp,
    savings: Number(Math.max(0, msrp - dealerPrice).toFixed(2)),
    badge,
  };
}

export function computeStrongPointsForAmount(usdAmount: number): number {
  return Math.max(0, Math.floor(Math.max(0, Number(usdAmount || 0)) * 5));
}

export function formatMoney(amount: number): string {
  return '$' + Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
