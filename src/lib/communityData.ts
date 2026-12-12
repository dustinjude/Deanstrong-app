export interface EcuReflashRecord {
  code: string; // 4-digit Dean Strong bench code, e.g. "4821"
  label: string;
  hullModel: string;
  stage: string;
  revLimitRpm: number;
  boostTargetPsi: string;
  fuelOctane: string;
  impellerRec: string;
  requiredMods: string[];
  benchDate: string;
  technician: string;
  benchNotes: string;
}

export interface CustomPackageRequest {
  id: string;
  createdAt: string;
  watercraft: string;
  year: string;
  currentSetup: string;
  goal: string;
  targetMph: string;
  fuelType: string;
  budget: string;
  riderName: string;
  contact: string;
  status: 'Submitted · Winter Park Reviewing';
}

export interface RiderProfileInfo {
  handle: string;
  displayName: string;
  homeLake: string;
  bio: string;
  verifiedPeakMph: number;
  primarySki: string;
  badge: string;
}

export interface ClubComment {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

export interface ClubPost {
  id: string;
  authorName: string;
  authorHandle: string;
  authorBadge: string;
  homeLake: string;
  skiModel: string;
  category: 'Speed Brag' | 'Build Pic' | 'Video Clip' | 'Tech Tip';
  caption: string;
  timestamp: string;
  photoUri?: string;
  bannerKey?: 'ramgeet' | 'action' | 'holeshot' | 'flag';
  mediaType: 'photo' | 'video' | 'speed-card';
  gpsBadge?: {
    peakMph: number;
    zeroTo60Sec: number | null;
    setupSummary: string;
    ecuCode?: string;
  };
  likes: number;
  likedByMe?: boolean;
  comments: ClubComment[];
}

export interface BoardThread {
  id: string;
  topic: 'Top Speed Brags' | 'SVHO Builds' | 'Sea-Doo 325 Tech' | 'Lake Meetups';
  title: string;
  author: string;
  authorBadge: string;
  timestamp: string;
  body: string;
  replies: ClubComment[];
}

/**
 * Customer's linked ECU reflashes — selectable by 4-digit Dean Strong bench code.
 */
export const DEFAULT_USER_ECU_FLASHES: EcuReflashRecord[] = [
  {
    code: '4821',
    label: 'GP1800R SVHO · Level 5 Championship Map',
    hullModel: '2024 Yamaha GP1800R SVHO',
    stage: 'Level 5 · R4 Boost + Intercooler',
    revLimitRpm: 9300,
    boostTargetPsi: '16.5–17.2 PSI',
    fuelOctane: '93 Octane Pump Gas (Mandatory)',
    impellerRec: 'Solas Concord 13/18 or 14/20 SVHO',
    requiredMods: [
      'RIVA R4 Supercharger Wheel Upgrade',
      'High-Flow Intercooler + Blow-Off Valve',
      '4" Cold Air Power Filter & Ribbon Delete',
      'Upgraded Fuel Pressure Regulator + 1000cc Injectors',
      'NGK 92038 (LFR7A) Spark Plugs gapped @ 0.024"',
    ],
    benchDate: 'Nov 14, 2026',
    technician: "Dean's Team Bench · Winter Park, FL",
    benchNotes:
      'Verified clean AFR (11.6–11.8) across WOT pull to 9,300 RPM. Use fresh 93 octane only; inspect plugs every 20–25 hours.',
  },
  {
    code: '7104',
    label: 'GP1800R SVHO · Stage 2 Lake Cruiser Map',
    hullModel: '2024 Yamaha GP1800R SVHO',
    stage: 'Stage 2 · Stock SC Wheel',
    revLimitRpm: 8350,
    boostTargetPsi: '12.5–13.0 PSI',
    fuelOctane: '91 / 93 Octane Pump Gas',
    impellerRec: 'OEM SVHO or Solas Concord 13/18',
    requiredMods: [
      'Cold Air Power Filter Kit',
      'OEM Intercooler & Stock Injectors OK',
      'NGK 92038 Spark Plugs gapped @ 0.028"',
    ],
    benchDate: 'Sep 02, 2026',
    technician: "Dean's Team Bench · Winter Park, FL",
    benchNotes:
      'Safe all-day endurance lake map with 68 MPH factory limiter removed (~78–80 MPH GPS). Ideal spare ECU for group rides.',
  },
];

/**
 * Additional 4-digit codes loaded by Dean Strong's bench team that riders can link to their profile.
 */
export const BENCH_ECU_DIRECTORY: Record<string, EcuReflashRecord> = {
  '3190': {
    code: '3190',
    label: 'Sea-Doo RXP-X 325 · Bench Unlock & Stage 2',
    hullModel: '2025 Sea-Doo RXP-X / RXT-X 325',
    stage: '325 Unlock · Fizzle SuperCooler Map',
    revLimitRpm: 8650,
    boostTargetPsi: '15.8 PSI',
    fuelOctane: '93 Octane Pump Gas',
    impellerRec: 'Solas 13/18 or 14/19 Stainless 161mm',
    requiredMods: [
      'Fizzle 325 SuperCooler + TiAL 50mm BOV',
      'Cold Air Intake / Catch Can',
      'Calas Titanium Valve Retainers (for 8,600+ RPM)',
    ],
    benchDate: 'Nov 28, 2026',
    technician: "Dean's Team Bench · Winter Park, FL",
    benchNotes:
      'Full bench ECU unlock completed. Smooth boost ramp with launch control sharpened; verify coolant temps after first WOT pass.',
  },
  '5512': {
    code: '5512',
    label: 'Yamaha FX SVHO · Stage 3 Offshore Map',
    hullModel: '2023 Yamaha FX SVHO Cruiser',
    stage: 'Stage 3 · Rear Exhaust + Intake',
    revLimitRpm: 8550,
    boostTargetPsi: '14.0 PSI',
    fuelOctane: '93 Octane Pump Gas',
    impellerRec: 'Solas Concord 13/18 SVHO',
    requiredMods: [
      'RIVA FX SVHO Power Filter Kit',
      'RIVA Free-Flow Rear Exhaust Kit',
      'Worx 1.8L Oil Catch Can',
    ],
    benchDate: 'Oct 19, 2026',
    technician: "Dean's Team Bench · Winter Park, FL",
    benchNotes:
      'Calibrated for heavy cruiser hull load with crisp mid-range punch in chop.',
  },
  '6040': {
    code: '6040',
    label: 'Yamaha VX / FX HO · NA Performance Map',
    hullModel: '2024 Yamaha FX HO / VX Cruiser HO',
    stage: 'Naturally Aspirated Rev-Limit + Timing',
    revLimitRpm: 8200,
    boostTargetPsi: 'Naturally Aspirated',
    fuelOctane: '91 / 93 Octane Pump Gas',
    impellerRec: 'Solas 155mm Concord 13/19',
    requiredMods: [
      'RIVA HO Power Filter Kit',
      '155mm Stainless Wear Ring Inspection',
    ],
    benchDate: 'Oct 04, 2026',
    technician: "Dean's Team Bench · Winter Park, FL",
    benchNotes:
      'Snappier holeshot and +4–6 MPH top speed over stock factory limiter.',
  },
};

export const DEFAULT_RIDER_PROFILE: RiderProfileInfo = {
  handle: '@lakemaverick',
  displayName: 'Winter Park Rider',
  homeLake: 'Lake Conway · Orlando, FL',
  bio: 'Chasing 90 MPH on pump gas. Yamaha GP1800R SVHO + Sea-Doo RXP-X 325.',
  verifiedPeakMph: 84.6,
  primarySki: '2024 Yamaha GP1800R SVHO',
  badge: 'DEAN STRONG TEAM',
};

export const INITIAL_CLUB_POSTS: ClubPost[] = [
  {
    id: 'post-1',
    authorName: 'Dustin C.',
    authorHandle: '@deanstrong_fl',
    authorBadge: 'WINTER PARK BENCH',
    homeLake: 'Lake Butler, FL',
    skiModel: '2024 Yamaha GP1800R SVHO',
    category: 'Speed Brag',
    caption:
      'Dialed in ECU #4821 on mirror glass this morning — crisp 90.2 MPH verified on 93 octane with the Level 5 kit & Concord 13/18 prop. Zero heat soak back-to-back!',
    timestamp: '2h ago',
    bannerKey: 'ramgeet',
    mediaType: 'speed-card',
    gpsBadge: {
      peakMph: 90.2,
      zeroTo60Sec: 2.6,
      setupSummary: 'Level 5 Kit · R4 SC · Fizzle Cooler · ECU #4821',
      ecuCode: '4821',
    },
    likes: 47,
    comments: [
      {
        id: 'c-1',
        author: 'Marcus R.',
        text: 'That 2.6s 0-60 hookup is unreal! What prop pitch are you running?',
        timestamp: '1h ago',
      },
      {
        id: 'c-2',
        author: 'Dustin C.',
        text: 'Solas Concord 13/18 with a fresh OEM 160mm sleeve.',
        timestamp: '52m ago',
      },
    ],
  },
  {
    id: 'post-2',
    authorName: 'Trey V.',
    authorHandle: '@rxpx325_tampa',
    authorBadge: 'PRO-AM MEMBER',
    homeLake: 'Tampa Bay, FL',
    skiModel: '2025 Sea-Doo RXP-X 325',
    category: 'Build Pic',
    caption:
      'Just wrapped the Fizzle 325 SuperCooler + TiAL 50mm BOV install with ECU #3190 unlock. The blow-off sound off the throttle is addictive!',
    timestamp: '5h ago',
    bannerKey: 'holeshot',
    mediaType: 'photo',
    gpsBadge: {
      peakMph: 85.4,
      zeroTo60Sec: 2.9,
      setupSummary: 'Fizzle 325 SuperCooler · TiAL BOV · ECU #3190',
      ecuCode: '3190',
    },
    likes: 31,
    comments: [
      {
        id: 'c-3',
        author: 'Kyle B.',
        text: 'Clean engine bay! Did intake air temps stay flat after 5 pulls?',
        timestamp: '3h ago',
      },
    ],
  },
  {
    id: 'post-3',
    authorName: 'Jordan M.',
    authorHandle: '@svho_holeshot',
    authorBadge: 'VERIFIED RIDER',
    homeLake: 'Lake Norman, NC',
    skiModel: '2023 Yamaha FX SVHO',
    category: 'Video Clip',
    caption:
      'Sunday morning holeshot clip vs two tuned 300s — Dean Strong ECU #5512 + RIVA rear exhaust pulled 3 ski lengths out of the gate.',
    timestamp: 'Yesterday',
    bannerKey: 'action',
    mediaType: 'video',
    likes: 26,
    comments: [],
  },
];

export const INITIAL_BOARD_THREADS: BoardThread[] = [
  {
    id: 'th-1',
    topic: 'Top Speed Brags',
    title: 'Post your verified GPS Peak MPH + ECU 4-Digit Code!',
    author: 'Dustin C.',
    authorBadge: 'WINTER PARK BENCH',
    timestamp: 'Today · Pinned',
    body: 'Drop your best verified GPS pull from the app along with your hull, prop, fuel octane, and Dean Strong 4-digit flash code so riders can compare setups.',
    replies: [
      {
        id: 'r-1',
        author: 'Marcus R.',
        text: '2024 GP1800R SVHO · 84.8 MPH GPS · ECU #7104 + RIVA filter + Solas 13/18.',
        timestamp: '3h ago',
      },
      {
        id: 'r-2',
        author: 'Trey V.',
        text: '2025 RXP-X 325 · 85.4 MPH GPS · ECU #3190 + Fizzle 325 SuperCooler.',
        timestamp: '1h ago',
      },
    ],
  },
  {
    id: 'th-2',
    topic: 'SVHO Builds',
    title: 'Best plug gap & oil interval on Level 4 / Level 5 SVHO?',
    author: 'Chris D.',
    authorBadge: 'STAGE 1 MEMBER',
    timestamp: 'Yesterday',
    body: 'Running 93 octane with ECU #4821 and R4 wheel. Are you guys gapping NGK 92038 plugs to 0.024" and swapping at 20h or 25h?',
    replies: [
      {
        id: 'r-3',
        author: 'Winter Park Tech',
        text: 'Gap NGK 92038 (LFR7A) at 0.024" for 16+ PSI builds and check/swap every 20–25 hours with OEM 5GH-13440-80 oil filter.',
        timestamp: '18h ago',
      },
    ],
  },
  {
    id: 'th-3',
    topic: 'Lake Meetups',
    title: 'Central Florida Lake Conway / Winter Park Saturday Run',
    author: 'Jordan M.',
    authorBadge: 'VERIFIED RIDER',
    timestamp: '2d ago',
    body: 'Meeting at 8:30 AM Saturday for calm-water GPS pulls and lunch run. All Yamaha & Sea-Doo riders welcome!',
    replies: [],
  },
];
