import { PwcPlatformSpec } from './pwcData';
import { ProductSummary } from './shopify';

export interface FitmentResult {
  status: 'exact' | 'universal' | 'check';
  label: string;
  shortLabel: string;
  note: string;
}

export function evaluateFitment(
  product: Pick<ProductSummary, 'title' | 'handle' | 'tags' | 'vendor' | 'productType'>,
  platform: PwcPlatformSpec,
  skiYear?: string
): FitmentResult {
  const hay = `${product.title} ${product.handle} ${product.productType} ${product.tags.join(' ')}`.toLowerCase();
  const yearPrefix = skiYear ? `${skiYear} ` : '';
  const modelShort = platform.shortName || platform.name;
  const compactModel =
    platform.id === 'gp1800r-svho'
      ? 'SVHO'
      : platform.id === 'fx-svho'
        ? 'FX SVHO'
        : platform.id === 'seadoo-325'
          ? '325'
          : platform.id === 'seadoo-300'
            ? '300'
            : 'Yamaha HO';

  const isYamahaPart =
    /\b(yamaha|svho|gp1800|gp1800r|fx\b|sho\b|fzr|fzs|vxr?|tr-1|1\.8l|1\.9l|ride|92038|6gn-|5gh-|6et-|superjet|160mm|155mm)\b/.test(
      hay
    );
  const isSeaDooPart =
    /\b(sea-doo|seadoo|rxp|rxt|gtx|gtr|gti|325|300|260|255|230|215|161mm|159mm|rotax|brp|ibr|spark(?![\s-]*plug)|1630|4-tec)\b/.test(
      hay
    );
  const isKawiPart =
    /\b(kawasaki|ultra\s*310|ultra\s*300|stx|sx-r|sxr|cr9ekb)\b/.test(hay);

  // Only genuinely hull-agnostic accessories/consumables qualify as Universal Fit
  const isUniversalCategory =
    /\b(grips|odi|thru-hull|connector|hat|apparel|merch|towel|lanyard|filter\s*\(|tool|motul|4t|oil|cleaning|flush|strainer)\b/.test(
      hay
    ) &&
    !isYamahaPart &&
    !isSeaDooPart &&
    !isKawiPart;

  if (isUniversalCategory) {
    return {
      status: 'universal',
      label: 'Universal PWC Fit · Verified Hardware',
      shortLabel: 'Universal Fit',
      note: 'Universal fitment across performance watercraft builds.',
    };
  }

  if (platform.make === 'Yamaha') {
    const isSvhoPlatform = platform.id === 'gp1800r-svho' || platform.id === 'fx-svho';
    const partIsHoOnly =
      /\b(ho\b|tr-1|vxr?|jetblaster|155mm)\b/.test(hay) && !/\b(svho|sho)\b/.test(hay);
    const partIsSvhoOnly =
      /\b(svho|gp1800r|supercharger|160mm)\b/.test(hay) && !/\bho\b/.test(hay);
    const partIsTwoStroke = /\b(br7hs|2t|800|951|superjet)\b/.test(hay) && !/\b1\.8l\b/.test(hay);

    if (isSeaDooPart && !isYamahaPart) {
      return {
        status: 'check',
        label: 'Fits Sea-Doo Models · Switch Ski to Match',
        shortLabel: 'Sea-Doo Only',
        note: `Designed for Sea-Doo hulls (active ski is ${yearPrefix}${modelShort}).`,
      };
    }
    if (isKawiPart && !isYamahaPart) {
      return {
        status: 'check',
        label: 'Fits Kawasaki Models · Switch Ski to Match',
        shortLabel: 'Kawasaki Only',
        note: `Designed for Kawasaki hulls (active ski is ${yearPrefix}${modelShort}).`,
      };
    }
    if (partIsTwoStroke) {
      return {
        status: 'check',
        label: '2-Stroke / SuperJet Spec · Verify Compatibility',
        shortLabel: 'Verify 2T Spec',
        note: `Designed for 2-stroke / SuperJet applications rather than 4-stroke ${modelShort}.`,
      };
    }
    if (isSvhoPlatform && partIsHoOnly) {
      return {
        status: 'check',
        label: 'Fits Yamaha HO / Naturally Aspirated Models',
        shortLabel: 'Yamaha HO Fit',
        note: `Engineered for HO / TR-1 rather than supercharged ${modelShort}.`,
      };
    }
    if (!isSvhoPlatform && partIsSvhoOnly) {
      return {
        status: 'check',
        label: 'Fits Yamaha SVHO Supercharged Models',
        shortLabel: 'SVHO Only',
        note: `Engineered for forced-induction SVHO models rather than ${modelShort}.`,
      };
    }

    if (isYamahaPart) {
      return {
        status: 'exact',
        label: `Exact Fit for Your ${yearPrefix}${modelShort}`,
        shortLabel: `Exact Fit · ${compactModel}`,
        note: `Verified compatible with your ${yearPrefix}${platform.name}.`,
      };
    }
  }

  if (platform.make === 'Sea-Doo') {
    const is325Platform = platform.id === 'seadoo-325';
    const part325 = /\b325\b/.test(hay);
    const part300 = /\b300\b/.test(hay) && !part325;
    const partSpark = /\bspark\b(?![\s-]*plug)/.test(hay) && !/\b(325|300|1630)\b/.test(hay);

    if (isYamahaPart && !isSeaDooPart) {
      return {
        status: 'check',
        label: 'Fits Yamaha WaveRunners · Switch Ski to Match',
        shortLabel: 'Yamaha Only',
        note: `Designed for Yamaha hulls (active ski is ${yearPrefix}${modelShort}).`,
      };
    }
    if (isKawiPart && !isSeaDooPart) {
      return {
        status: 'check',
        label: 'Fits Kawasaki Models · Switch Ski to Match',
        shortLabel: 'Kawasaki Only',
        note: `Designed for Kawasaki hulls (active ski is ${yearPrefix}${modelShort}).`,
      };
    }
    if (partSpark) {
      return {
        status: 'check',
        label: 'Fits Sea-Doo Spark · Verify 1630 Fitment',
        shortLabel: 'Spark Only',
        note: `Designed for Sea-Doo Spark hulls rather than ${modelShort}.`,
      };
    }
    if (is325Platform && part300) {
      return {
        status: 'check',
        label: 'Fits Sea-Doo 300 Models (Verify 325 Clearance)',
        shortLabel: 'Sea-Doo 300 Fit',
        note: 'Standard RXP/RXT 300 hardware — verify 325 brace/hose clearance.',
      };
    }
    if (!is325Platform && part325) {
      return {
        status: 'check',
        label: 'Fits Sea-Doo 325 Models Only',
        shortLabel: 'Sea-Doo 325 Fit',
        note: 'Engineered specifically for 2024+ Sea-Doo 325 hulls.',
      };
    }

    if (isSeaDooPart) {
      return {
        status: 'exact',
        label: `Exact Fit for Your ${yearPrefix}${modelShort}`,
        shortLabel: `Exact Fit · ${compactModel}`,
        note: `Verified compatible with your ${yearPrefix}${platform.name}.`,
      };
    }
  }

  // Strict fallback: unrecognized parts require verification instead of passing Exact Fit Only
  return {
    status: 'check',
    label: `Verify Fitment · Check ${compactModel} Specs`,
    shortLabel: 'Verify Fit',
    note: 'Tap for complete specifications or call Winter Park Tech Line (689-205-7753) to confirm fitment.',
  };
}

export function getFulfillmentTag(
  product: Pick<ProductSummary, 'title' | 'productType' | 'handle'>
): { label: string; isEcu: boolean } {
  const txt = `${product.title} ${product.productType} ${product.handle}`.toLowerCase();
  if (/\b(ecu|reflash|tune|unlock)\b/.test(txt)) {
    return { label: 'Same-Day Winter Park Bench Flash', isEcu: true };
  }
  return { label: 'Ships Today · Winter Park, FL', isEcu: false };
}
