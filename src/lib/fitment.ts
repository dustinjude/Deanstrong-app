import { PwcPlatformSpec } from './pwcData';
import { ProductSummary } from './shopify';
import { SHOP_CONFIG } from '../theme/tokens';

/**
 * How sure the app is that a part fits the rider's ski.
 *
 * - `exact`: the store tagged the product `fit:<platform id>` (for example `fit:gp1800r-svho`).
 *   This is the only status that says a part fits.
 * - `likely`: the part's name and tags mention the rider's make/model. A guess, labelled as one.
 * - `universal`: a general accessory or consumable with no model in its name.
 * - `check`: made for another make/model, or nothing to go on.
 * - `no-ski`: the rider hasn't added a ski yet.
 */
export type FitmentStatus = 'exact' | 'likely' | 'universal' | 'check' | 'no-ski';

export interface FitmentResult {
  status: FitmentStatus;
  label: string;
  shortLabel: string;
  note: string;
}

/** Color family for a fitment badge. Only a store-confirmed fit is green. */
export function fitmentTone(status: FitmentStatus): 'good' | 'neutral' | 'warn' {
  if (status === 'exact') return 'good';
  if (status === 'check') return 'warn';
  return 'neutral';
}

/** Parts that the "parts for my ski" filter keeps: everything not flagged for another model. */
export function passesSkiFilter(status: FitmentStatus): boolean {
  return status === 'exact' || status === 'likely' || status === 'universal';
}

const CONFIRM_NOTE = `Matched from the part's name, not a fitment chart. Check the description or call ${SHOP_CONFIG.phoneDisplay} before ordering.`;

export function evaluateFitment(
  product: Pick<ProductSummary, 'title' | 'handle' | 'tags' | 'vendor' | 'productType'>,
  platform: PwcPlatformSpec | null,
  skiYear?: string
): FitmentResult {
  if (!platform) {
    return {
      status: 'no-ski',
      label: 'Add your ski to check fitment',
      shortLabel: 'Check Fit',
      note: 'Add your watercraft in the garage and the app will flag parts made for other models.',
    };
  }

  const tags = product.tags.map((t) => t.toLowerCase().trim());
  const yearPrefix = skiYear ? `${skiYear} ` : '';
  const modelShort = platform.shortName || platform.name;

  // Store-confirmed fitment: an explicit fit:<platform-id> tag set by the Dean Strong team.
  if (tags.includes(`fit:${platform.id}`)) {
    return {
      status: 'exact',
      label: `Fits your ${yearPrefix}${modelShort}`,
      shortLabel: 'Fits Your Ski',
      note: `Dean Strong lists this part for the ${platform.name}.`,
    };
  }
  if (tags.some((t) => t.startsWith('fit:'))) {
    return {
      status: 'check',
      label: 'Listed for other models',
      shortLabel: 'Other Models',
      note: `Dean Strong lists this part for other models, not the ${platform.name}.`,
    };
  }

  const hay = `${product.title} ${product.handle} ${product.productType} ${tags.join(' ')}`.toLowerCase();

  const isYamahaPart =
    /\b(yamaha|waverunner|svho|gp1800|gp1800r|fx\b|sho\b|fzr|fzs|vxr?|tr-1|1\.8l|1\.9l|92038|6gn-|5gh-|6et-|superjet|160mm|155mm)\b/.test(
      hay
    );
  const isKawiPart = /\b(kawasaki|ultra\s*310|ultra\s*300|ultra\s*310[rx]?|stx|sx-r|sxr|cr9ekb)\b/.test(hay);
  // "300"/"325" alone also appear in Kawasaki Ultra 300/310 names, so they only count as Sea-Doo
  // when the part isn't a Kawasaki part.
  const isSeaDooPart =
    /\b(sea-doo|seadoo|rxp|rxt|gtx|gtr|gti|rotax|brp|ibr|spark(?![\s-]*plug)|1630|4-tec|161mm|159mm)\b/.test(hay) ||
    (!isKawiPart && /\b(325|300|260|255|230|215)\b/.test(hay));

  // Only genuinely hull-agnostic accessories/consumables count as general parts.
  const isUniversalCategory =
    /\b(grips|odi|thru-hull|connector|hat|apparel|shirt|merch|towel|lanyard|tool|motul|4t|oil|cleaning|flush|strainer)\b/.test(
      hay
    ) &&
    !isYamahaPart &&
    !isSeaDooPart &&
    !isKawiPart;

  if (isUniversalCategory) {
    return {
      status: 'universal',
      label: 'General PWC part · not model-specific',
      shortLabel: 'General Part',
      note: 'Not made for one model. Check sizes and specs in the description.',
    };
  }

  const otherMake = (make: string) => ({
    status: 'check' as const,
    label: `Made for ${make} · not your ${modelShort}`,
    shortLabel: `${make} Part`,
    note: `This part's name points to ${make} models (your ski is a ${yearPrefix}${modelShort}).`,
  });

  if (platform.make === 'Yamaha') {
    const isSvhoPlatform = platform.id === 'gp1800r-svho' || platform.id === 'fx-svho';
    const partIsHoOnly =
      /\b(ho\b|tr-1|vxr?|jetblaster|155mm)\b/.test(hay) && !/\b(svho|sho)\b/.test(hay);
    const partIsSvhoOnly =
      /\b(svho|gp1800r|supercharger|160mm)\b/.test(hay) && !/\bho\b/.test(hay);
    const partIsTwoStroke = /\b(br7hs|2t|800|951|superjet)\b/.test(hay) && !/\b1\.8l\b/.test(hay);

    if (isSeaDooPart && !isYamahaPart) return otherMake('Sea-Doo');
    if (isKawiPart && !isYamahaPart) return otherMake('Kawasaki');
    if (partIsTwoStroke) {
      return {
        status: 'check',
        label: '2-stroke / SuperJet part · check fitment',
        shortLabel: 'Check 2T Fit',
        note: `Looks like a 2-stroke / SuperJet part rather than one for the 4-stroke ${modelShort}.`,
      };
    }
    if (isSvhoPlatform && partIsHoOnly) {
      return {
        status: 'check',
        label: 'Made for Yamaha HO models · check fitment',
        shortLabel: 'Yamaha HO Part',
        note: `Looks like a part for naturally aspirated HO / TR-1 skis, not the supercharged ${modelShort}.`,
      };
    }
    if (!isSvhoPlatform && partIsSvhoOnly) {
      return {
        status: 'check',
        label: 'Made for Yamaha SVHO models · check fitment',
        shortLabel: 'SVHO Part',
        note: `Looks like a part for supercharged SVHO skis rather than the ${modelShort}.`,
      };
    }
    if (isYamahaPart) {
      return {
        status: 'likely',
        label: `Likely fits your ${yearPrefix}${modelShort} · confirm`,
        shortLabel: 'Likely Fits',
        note: CONFIRM_NOTE,
      };
    }
  }

  if (platform.make === 'Sea-Doo') {
    const is325Platform = platform.id === 'seadoo-325';
    const part325 = /\b325\b/.test(hay);
    const part300 = /\b300\b/.test(hay) && !part325;
    const partSpark = /\bspark\b(?![\s-]*plug)/.test(hay) && !/\b(325|300|1630)\b/.test(hay);

    if (isYamahaPart && !isSeaDooPart) return otherMake('Yamaha');
    if (isKawiPart && !isSeaDooPart) return otherMake('Kawasaki');
    if (partSpark) {
      return {
        status: 'check',
        label: 'Made for Sea-Doo Spark · check fitment',
        shortLabel: 'Spark Part',
        note: `Looks like a part for the Sea-Doo Spark rather than the ${modelShort}.`,
      };
    }
    if (is325Platform && part300) {
      return {
        status: 'check',
        label: 'Made for Sea-Doo 300 · check 325 fitment',
        shortLabel: 'Sea-Doo 300 Part',
        note: 'Named for the RXP/RXT 300. Ask the shop whether it fits the 325.',
      };
    }
    if (!is325Platform && part325) {
      return {
        status: 'check',
        label: 'Made for Sea-Doo 325 · check fitment',
        shortLabel: 'Sea-Doo 325 Part',
        note: 'Named for the 2024+ Sea-Doo 325 models.',
      };
    }
    if (isSeaDooPart) {
      return {
        status: 'likely',
        label: `Likely fits your ${yearPrefix}${modelShort} · confirm`,
        shortLabel: 'Likely Fits',
        note: CONFIRM_NOTE,
      };
    }
  }

  if (platform.make === 'Kawasaki') {
    if (isYamahaPart && !isKawiPart) return otherMake('Yamaha');
    if (isSeaDooPart && !isKawiPart) return otherMake('Sea-Doo');
    if (isKawiPart) {
      return {
        status: 'likely',
        label: `Likely fits your ${yearPrefix}${modelShort} · confirm`,
        shortLabel: 'Likely Fits',
        note: CONFIRM_NOTE,
      };
    }
  }

  return {
    status: 'check',
    label: 'Check fitment for your ski',
    shortLabel: 'Check Fit',
    note: `The part's name doesn't say which skis it fits. Check the description or call ${SHOP_CONFIG.phoneDisplay}.`,
  };
}

export type FulfillmentKind = 'bench' | 'service' | 'ship';

/**
 * How a product reaches the rider, in the store's own words:
 * - 'bench': a Dean's Team ECU service; the rider sends their ECU to the Winter Park bench.
 *   The Yamaha reflash listings say it ships back within a day of arrival; the Sea-Doo 325
 *   unlock listing says 5–7 days.
 * - 'service': another brand's service (for example RIVA's mail-in override); the part page
 *   explains where it goes.
 * - 'ship': everything else. The store's shipping policy says processing is generally
 *   3–5 business days. Checkout offers shipping only (no in-store pickup locations).
 */
export function getFulfillmentTag(
  product: Pick<ProductSummary, 'title' | 'productType' | 'handle'>
): { label: string; kind: FulfillmentKind; isEcu: boolean } {
  const title = product.title.toLowerCase();
  const txt = `${title} ${product.productType} ${product.handle}`.toLowerCase();
  const deansTeam = /dean['’]?s team|deans-team/.test(txt);
  // "Complete" ECU listings are new, pre-flashed units that ship like any other part.
  if (deansTeam && /\b(reflash|unlock|tune)\b/.test(txt) && !/\bcomplete\b/.test(title)) {
    const label = /sea-?doo/.test(txt)
      ? 'Mail-in ECU service · about 5–7 days once it arrives'
      : /\breflash\b/.test(txt)
        ? 'Mail-in ECU service · back within a day of arrival'
        : 'Mail-in ECU service · ship your ECU to Winter Park';
    return { label, kind: 'bench', isEcu: true };
  }
  if (/\bservice\b/.test(txt)) {
    return { label: 'Service · see the details for how it works', kind: 'service', isEcu: false };
  }
  return { label: 'Usually ships in 3–5 business days', kind: 'ship', isEcu: false };
}

/** "+7.5 MPH" gain claims are typical results, so they're shown as estimates. */
export function formatGainLabel(label: string): string {
  return /^\+/.test(label.trim()) ? `Est. ${label.trim()}` : label;
}
