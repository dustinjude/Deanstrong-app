export const COLORS = {
  // OEM+ Motorsport Light Canvas aligned 1-to-1 with deanstrong.cc
  bg: '#FAFBFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F4F6F9',
  surfaceMuted: '#EEF2F7',
  photoStage: '#F5F7FA',
  border: '#DCE3EC',
  borderStrong: '#C3CDD9',

  // High-contrast outdoor daylight ink hierarchy
  ink: '#0F172A',
  inkSoft: '#334155',
  muted: '#52627A',
  white: '#FFFFFF',
  black: '#000000',

  // Dark Carbon Chrome (utility strips & active ski bar)
  carbon: '#111317',
  charcoal: '#16191E',
  carbonCard: '#1A1F29',
  carbonBorder: '#2B3240',

  // Strict 2-accent + semantic motorsport tokens
  red: '#C4301C',
  redBright: '#DC2626',
  redDark: '#991B1B',
  redSoft: '#FCECE9',
  navy: '#1D349A',
  blue: '#1D349A',
  blueLight: '#2544C6',
  blueSoft: '#EDF2FA',
  green: '#0D8756',
  greenBright: '#0D8756',
  greenDark: '#065F46',
  greenSoft: '#E7F6EF',
  voltBg: '#F6F8C8',
  voltInk: '#1E2008',
  amber: '#B45309',
  amberDark: '#92400E',
  gold: '#B45309',
  goldBright: '#D97706',
  goldSoft: '#FEF3C7',

  // Compatibility aliases
  card: '#FFFFFF',
  cardAlt: '#F4F6F9',
  borderLight: '#C3CDD9',
  text: '#0F172A',
  textSoft: '#334155',
  redPressed: '#991B1B',
} as const;

// Dedicated Dark Motorsport Instrument Cluster palette (GPS Speed Cockpit + Speed Card Studio)
export const COCKPIT = {
  bg: '#0D1016',
  surface: '#141922',
  surfaceElevated: '#1A212D',
  border: '#262F3F',
  ink: '#F8FAFC',
  inkSoft: '#CBD5E1',
  muted: '#94A3B8',
  red: '#E03A24',
  green: '#22C55E',
  blue: '#3B82F6',
  voltBg: '#F6F8C8',
  voltInk: '#1E2008',
} as const;

export const RADIUS = {
  none: 0,
  xs: 2,
  sm: 4,
  md: 6,
  lg: 8,
} as const;

export const FONTS = {
  display: 'Teko_600SemiBold',
  displayBold: 'Teko_700Bold',
  regular: 'InstrumentSans_500Medium',
  semi: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const CARD_SHADOW = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 10,
  elevation: 2,
} as const;

/**
 * Shopify supports each Storefront API version for about 12 months. When a version is
 * retired, Shopify quietly serves the oldest supported one instead, so move this forward
 * every year (versions ship in January, April, July and October).
 */
export const SHOPIFY_API_VERSION = '2026-10';

export const SHOP_CONFIG = {
  storeName: 'Dean Strong Watercraft Performance',
  domain: 'deanstrong.cc',
  storefrontApiUrl: `https://deanstrong.cc/api/${SHOPIFY_API_VERSION}/graphql.json`,
  /**
   * Public Storefront API token from the Headless channel, set as
   * EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN. Optional today, but Shopify documents product
   * tags (used for dealer pricing and fitment) as needing it, and it raises rate limits.
   */
  storefrontToken: process.env.EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN ?? '',
  /** Strong Points balance and reward claims live on the website account. */
  rewardsUrl: 'https://deanstrong.cc/collections/rewards',
  websiteUrl: 'https://deanstrong.cc',
  phoneDisplay: '689-205-7753',
  phoneTel: 'tel:6892057753',
  supportEmail: 'support@deanstrong.cc',
  shopAddress: '225 W Canton Ave, Ste 500, Winter Park, FL 32789',
  /** Mail-in ECU address and the website's spec form, as deanstrong.cc/pages/reflash-order-form shows them. */
  ecuShipTo: [
    'Dean Strong Watercraft Performance',
    'Attn: ECU Reflash Bench',
    '225 W Canton Ave, Ste 500',
    'Winter Park, FL 32789',
  ],
  reflashFormUrl: 'https://deanstrong.cc/pages/reflash-order-form',
} as const;
