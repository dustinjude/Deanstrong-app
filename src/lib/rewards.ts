export interface RewardOption {
  id: string;
  category: 'inhouse' | 'credit';
  title: string;
  pointsCost: number;
  storeValueLabel: string;
  badge: string;
  note: string;
}

export const STRONG_POINTS_CATALOG: RewardOption[] = [
  {
    id: 'hat',
    category: 'inhouse',
    title: "Free Dean's Team Hat",
    pointsCost: 1250,
    storeValueLabel: '$15 Store Value',
    badge: '+20% Value',
    note: 'Snapback or Pro Strapback shipped free with your next parts order or ECU return.',
  },
  {
    id: 'speed-tune',
    category: 'inhouse',
    title: 'Free Speed Limit Tune',
    pointsCost: 15000,
    storeValueLabel: '$160 Store Value',
    badge: 'In-House Tune',
    note: "Dean's Team 'Speed Limit Control' Yamaha ECU Performance Tune completely free.",
  },
  {
    id: 'half-flash',
    category: 'inhouse',
    title: '$275 Off $550 ECU Reflash',
    pointsCost: 25000,
    storeValueLabel: '50% Off Flash',
    badge: 'Store Credit',
    note: '$275 Store Credit toward any $550 Yamaha SVHO / SHO / HO Level 1–6 Championship Reflash.',
  },
  {
    id: 'free-flash',
    category: 'inhouse',
    title: 'FREE $550 ECU Reflash',
    pointsCost: 50000,
    storeValueLabel: '$550 Store Value',
    badge: 'Apex Reward',
    note: '100% free Championship Yamaha ECU Reflash (custom bench-calibrated to your ski).',
  },
  {
    id: 'credit-10',
    category: 'credit',
    title: '$10 Store Credit',
    pointsCost: 1000,
    storeValueLabel: 'Orders $100+',
    badge: '10% MAP Max',
    note: 'Single-use store credit code for $10 off any eligible $100+ parts, kit, or OEM order.',
  },
  {
    id: 'credit-25',
    category: 'credit',
    title: '$25 Store Credit',
    pointsCost: 2500,
    storeValueLabel: 'Orders $250+',
    badge: '10% MAP Max',
    note: 'Single-use store credit code for $25 off any eligible $250+ parts, intake, or prop order.',
  },
  {
    id: 'credit-50',
    category: 'credit',
    title: '$50 Store Credit',
    pointsCost: 5000,
    storeValueLabel: 'Orders $500+',
    badge: '10% MAP Max',
    note: 'Single-use store credit code for $50 off any eligible $500+ RIVA, Worx, Fizzle, or Dean Strong order.',
  },
  {
    id: 'credit-100',
    category: 'credit',
    title: '$100 Store Credit',
    pointsCost: 10000,
    storeValueLabel: 'Orders $1,000+',
    badge: '10% MAP Max',
    note: 'Single-use store credit code for $100 off any eligible $1,000+ Stage Kit, supercharger, or cooler.',
  },
];

export function getRewardsProgress(points: number): {
  pct: number;
  nextLabel: string;
  creditValue: number;
  tier: { name: string };
} {
  const pts = Math.max(0, Math.round(points));
  const creditValue = Number((pts / 100).toFixed(2));
  const tier =
    pts >= 50000
      ? { name: 'Apex Champion' }
      : pts >= 25000
        ? { name: 'Pro Stock Gold' }
        : pts >= 10000
          ? { name: 'Stage 2 Racer' }
          : pts >= 1000
            ? { name: 'Stage 1 Member' }
            : { name: 'Starter Member' };
  if (pts >= 50000) {
    return {
      pct: 100,
      creditValue,
      tier,
      nextLabel: 'FREE $550 Championship ECU Reflash unlocked!',
    };
  }
  const steps = [
    { at: 1000, name: '$10 Store Credit' },
    { at: 2500, name: '$25 Store Credit' },
    { at: 5000, name: '$50 Store Credit' },
    { at: 10000, name: '$100 Store Credit' },
    { at: 15000, name: 'Free $160 Speed Limit Tune' },
    { at: 25000, name: '$275 Off $550 ECU Reflash' },
    { at: 50000, name: 'FREE $550 ECU Reflash' },
  ];
  const next = steps.find((s) => pts < s.at) || steps[steps.length - 1];
  const pct = Math.max(8, Math.min(100, Math.round((pts / next.at) * 100)));
  return {
    pct,
    creditValue,
    tier,
    nextLabel: `${(next.at - pts).toLocaleString('en-US')} pts away from ${next.name}`,
  };
}
