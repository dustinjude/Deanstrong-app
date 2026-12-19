import { PwcPlatformSpec } from './pwcData';
import { ProductSummary } from './shopify';
import { SHOP_CONFIG } from '../theme/tokens';

/**
 * How sure the app is that a part fits the rider's ski.
 *
 * - `exact`: the store tagged the product `fit:<platform id>` (for example `fit:gp1800r-svho`).
 *   This is the only status that says a part fits.
 * - `likely`: the part's name names the rider's model or engine. A guess, labelled as one.
 * - `make`: the name says the rider's make but no model. Kept by the "my ski" filter, but the
 *   label asks the rider to check their model.
 * - `universal`: a general accessory or consumable with no model in its name.
 * - `unknown`: the name names no make or model, so there's nothing to go on either way.
 * - `check`: the name points to another make, model or model year.
 * - `no-ski`: the rider hasn't added a ski yet.
 */
export type FitmentStatus =
  | 'exact'
  | 'likely'
  | 'make'
  | 'universal'
  | 'unknown'
  | 'check'
  | 'no-ski';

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

/** Parts that the "parts for my ski" filter keeps: everything not flagged for another model or year. */
export function passesSkiFilter(status: FitmentStatus): boolean {
  return status !== 'check';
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

  // Make and model are read from the part's own name only. Store tags such as "yamaha" are
  // also put on brand-neutral parts (handlebars, FuelTech ECUs), so they say nothing about fit.
  const name = `${product.title} ${product.handle.replace(/-/g, ' ')}`.toLowerCase();

  const isYamahaPart =
    /\b(yamaha|waverunner|svho|sho|gp\s?1800r?|gp\s?1300r?|gp\s?800r?|fx|fzr|fzs|vx[rs]?|ex[rs]?|tr-?1|jetblaster|superjet|super jet|xlt|1\.8l|1\.9l)\b/.test(
      name
    );
  const isKawiPart = /\b(kawasaki|ultra\s*3[01]0[rx]?|stx|sx-?r|jet\s?ski)\b/.test(name);
  // "300"/"325" alone also appear in Kawasaki Ultra 300/310 names, so they only count as Sea-Doo
  // when the part isn't a Kawasaki part.
  const isSeaDooPart =
    /\b(sea-?doo|rxp(-?x)?|rxt(-?x)?|gtx|gtr|gti|wake pro|rotax|brp|ibr|spark(?![\s-]*plug)|1630|4-tec)\b/.test(name) ||
    (!isKawiPart && /\b(325|300|260|255|230|215)\b/.test(name));

  // Only genuinely hull-agnostic accessories/consumables count as general parts.
  const isUniversalCategory =
    /\b(grips|odi|thru-hull|connector|hat|apparel|shirt|merch|towel|lanyard|tool|motul|4t|oil|cleaning|flush|strainer|sticker|decal|gift card)\b/.test(
      name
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
  const otherModels = (make: string) => ({
    status: 'check' as const,
    label: `Named for other ${make} models · check fitment`,
    shortLabel: 'Other Models',
    note: `The part's name lists ${make} models other than the ${modelShort}. Check the description or call ${SHOP_CONFIG.phoneDisplay}.`,
  });
  const likely = {
    status: 'likely' as const,
    label: `Likely fits your ${yearPrefix}${modelShort} · confirm`,
    shortLabel: 'Likely Fits',
    note: CONFIRM_NOTE,
  };
  const sameMake = (make: string) => ({
    status: 'make' as const,
    label: `${make} part · check your model`,
    shortLabel: `${make} Part`,
    note: `The name says ${make} but not which models. Check the description or call ${SHOP_CONFIG.phoneDisplay}.`,
  });

  // Model years in the name: "2002-2008", "2017~20", "'14-'19", "17-20", "2020+", "'21+".
  // True when every range in the name leaves out the rider's year. A name with fewer ranges
  // than hulls ("GP1800, '19~21 FX") can't say which hull a range belongs to, so it isn't
  // flagged when it also names the rider's hull.
  const yearsExclude = (
    hullsNamed = 1,
    namesRiderHull = false,
    riderHull?: RegExp
  ): boolean => {
    const year = skiYear ? Number(skiYear) : NaN;
    if (!Number.isFinite(year) || year < 1980) return false;
    const spanRe =
      /(['`]?(?:19|20)?\d{2})\s*(?:-|–|~|to)\s*(['`]?(?:19|20)?\d{2})|(['`]?(?:19|20)?\d{2})\s*\+(?!\s*psi)/;
    // A range written right before the rider's hull ("'17~18 GP1800R") is that hull's range.
    if (riderHull) {
      const m = name.match(
        new RegExp(`(?:^|[\\s(,/&\`])(?:${spanRe.source})\\s*(?:yamaha\\s*)?(?:${riderHull.source})`)
      );
      if (m) {
        const raw = (x: string) => {
          const n = Number(x.replace(/['`]/g, ''));
          return n < 100 ? 2000 + n : n;
        };
        const from = raw(m[1] ?? m[3]);
        const to = m[2] ? raw(m[2]) : 9999;
        if (from >= 1990 && to >= from) return year < from || year > to;
      }
    }
    const yr = (raw: string) => {
      const n = Number(raw.replace(/['`]/g, ''));
      return n < 100 ? 2000 + n : n;
    };
    const spans: [number, number][] = [];
    for (const m of name.matchAll(
      /(?:^|[\s(,/&`])(['`]?(?:19|20)?\d{2})\s*(?:-|–|~|to)\s*(['`]?(?:19|20)?\d{2})(?=$|[\s),/&])/g
    )) {
      const from = yr(m[1]);
      const to = yr(m[2]);
      if (from >= 1990 && to >= from && to <= 2035) spans.push([from, to]);
    }
    for (const m of name.matchAll(/(?:^|[\s(,/&`])(['`]?(?:19|20)?\d{2})\s*\+(?!\s*psi)/g)) {
      const from = yr(m[1]);
      if (from >= 1990 && from <= 2035) spans.push([from, 9999]);
    }
    if (spans.length === 0) return false;
    if (namesRiderHull && hullsNamed > spans.length) return false;
    return spans.every(([from, to]) => year < from || year > to);
  };
  const otherYears = {
    status: 'check' as const,
    label: `Named for other model years · not ${skiYear ?? ''}`.trim(),
    shortLabel: 'Other Years',
    note: `The part's name gives model years that don't include your ${skiYear ?? ''} ski.`,
  };

  if (platform.make === 'Yamaha') {
    if (isSeaDooPart && !isYamahaPart) return otherMake('Sea-Doo');
    if (isKawiPart && !isYamahaPart) return otherMake('Kawasaki');

    const partIsTwoStroke =
      /\b(br7hs|2t|2-stroke|800|951|superjet|super jet|xlt|gp\s?1300r?|gp\s?800r?)\b/.test(name) &&
      !/\b(1\.8l?|1\.9l?|svho|sho)\b/.test(name);
    if (partIsTwoStroke) {
      return {
        status: 'check',
        label: '2-stroke / SuperJet part · check fitment',
        shortLabel: 'Check 2T Fit',
        note: `Looks like a 2-stroke / SuperJet part rather than one for the 4-stroke ${modelShort}.`,
      };
    }

    // Hull names: the part fits when its name lists the rider's hull; a name that lists only
    // other hulls (an FZS seat cover, EX air filter) is flagged.
    const hulls: Record<string, RegExp> = {
      gp: /\bgp\s?(1800\s?r?|svho|ho)?\b|\bgp1800r?\b/,
      fx: /\bfx\b/,
      vx: /\bvx[rs]?\b/,
      fz: /\bfz[rs]?\b/,
      ex: /\bex[rs]?\b/,
      jetblaster: /\bjet\s?blaster\b/,
      superjet: /\bsuper\s?jet\b/,
    };
    const riderHulls =
      platform.id === 'gp1800r-svho' ? ['gp'] : platform.id === 'fx-svho' ? ['fx'] : ['fx', 'vx', 'jetblaster'];
    const named = Object.keys(hulls).filter((h) => hulls[h].test(name));
    const namesRiderHull = named.some((h) => riderHulls.includes(h));
    const riderHullRe = new RegExp(riderHulls.map((h) => hulls[h].source).join('|'));
    if (yearsExclude(Math.max(named.length, 1), namesRiderHull, riderHullRe)) return otherYears;

    const isSvhoPlatform = platform.id === 'gp1800r-svho' || platform.id === 'fx-svho';
    const namesSvho = /\b(svho|supercharg\w*)\b/.test(name);
    const namesHoOnly = /\b(ho|tr-?1)\b/.test(name) && !namesSvho && !/\bsho\b/.test(name);

    if (isSvhoPlatform && namesHoOnly && !namesSvho) {
      return {
        status: 'check',
        label: 'Made for Yamaha HO models · check fitment',
        shortLabel: 'Yamaha HO Part',
        note: `Looks like a part for naturally aspirated HO / TR-1 skis, not the supercharged ${modelShort}.`,
      };
    }
    if (!isSvhoPlatform && namesSvho && !/\bho\b/.test(name)) {
      return {
        status: 'check',
        label: 'Made for Yamaha SVHO models · check fitment',
        shortLabel: 'SVHO Part',
        note: `Looks like a part for supercharged SVHO skis rather than the ${modelShort}.`,
      };
    }
    if (namesRiderHull) return likely;
    if (named.length > 0) return otherModels('Yamaha');
    // Engine parts named for the rider's engine but no hull (an SVHO intercooler).
    if (isSvhoPlatform && namesSvho) return likely;
    if (!isSvhoPlatform && /\b(ho|tr-?1|1\.9l?)\b/.test(name)) return likely;
    if (isYamahaPart) return sameMake('Yamaha');
  }

  if (platform.make === 'Sea-Doo') {
    if (isYamahaPart && !isSeaDooPart) return otherMake('Yamaha');
    if (isKawiPart && !isSeaDooPart) return otherMake('Kawasaki');
    const is325Platform = platform.id === 'seadoo-325';
    const part325 = /\b325\b/.test(name);
    const part300 = /\b300\b/.test(name) && !part325;
    const partSpark = /\bspark\b(?![\s-]*plug)/.test(name) && !/\b(325|300|1630)\b/.test(name);
    const partOtherHp = /\b(260|255|230|215|170|130)(hp)?\b/.test(name) && !part325 && !part300;
    if (yearsExclude()) return otherYears;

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
    if (partOtherHp) return otherModels('Sea-Doo');
    if ((is325Platform && part325) || (!is325Platform && part300)) return likely;
    if (/\b(rxp(-?x)?|rxt(-?x)?|1630)\b/.test(name)) return likely;
    if (isSeaDooPart) return sameMake('Sea-Doo');
  }

  if (platform.make === 'Kawasaki') {
    if (isYamahaPart && !isKawiPart) return otherMake('Yamaha');
    if (isSeaDooPart && !isKawiPart) return otherMake('Sea-Doo');
    if (yearsExclude()) return otherYears;
    if (isKawiPart) return sameMake('Kawasaki');
  }

  if (yearsExclude()) return otherYears;
  return {
    status: 'unknown',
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
