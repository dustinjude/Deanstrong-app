export const BRAND_IMAGES = {
  logoLight: require('../../assets/brand/deanstrong-logo.png'),
  logoDark: require('../../assets/brand/deanstrong-logo-dark.png'),
  raceFlag114: require('../../assets/brand/race-flag-114.jpg'),
  raceHoleshot3Wide: require('../../assets/brand/race-holeshot-3wide.jpg'),
  raceRamgeet116Spray: require('../../assets/brand/race-ramgeet-116-spray.jpg'),
  raceLoftin114Air: require('../../assets/brand/race-loftin-114-air.jpg'),
  raceDean2024MarkHahn: require('../../assets/brand/race-dean-2024-mark-hahn.jpg'),
  race2016Podium: require('../../assets/brand/race-2016-pro-stock-podium.jpg'),
  raceCaldwell193: require('../../assets/brand/race-caldwell-193.jpg'),
  raceAqsaAswar17: require('../../assets/brand/race-aqsa-aswar-17-air.jpg'),
};

export interface DepartmentItem {
  label: string;
  handle: string;
}

export interface DepartmentGroup {
  id: string;
  title: string;
  subtitle: string;
  leadHandle: string;
  items: DepartmentItem[];
}

export const STORE_DEPARTMENTS: DepartmentGroup[] = [
  {
    id: 'deanstrong',
    title: 'Dean Strong Parts',
    subtitle: 'In-house tunes, kits & hardware',
    leadHandle: 'dean-strong-parts',
    items: [
      { label: 'All Dean Strong & Team Parts', handle: 'dean-strong-parts' },
      { label: 'Best Selling Products', handle: 'best-selling-products' },
      { label: 'Newest Arrivals', handle: 'newest-products' },
      { label: 'Performance Products', handle: 'performance-products' },
    ],
  },
  {
    id: 'kits',
    title: 'Performance Kits',
    subtitle: 'Matched Stage 1 to Level 6+ packages',
    leadHandle: 'performance-packages',
    items: [
      { label: 'All Performance Packages', handle: 'performance-packages' },
      { label: 'GP1800 / GP1800R SVHO Kits', handle: 'gp1800-gp1800r-performance-packages' },
      { label: 'FX SVHO Kits', handle: 'fx-svho-performance-packages' },
      { label: 'FZR / FZS Kits', handle: 'fzr-fzs-performance-packages' },
      { label: 'Yamaha VX / VXR / FX HO Kits', handle: 'yamaha-vxr-vx-fx-ho-performance-packages' },
      { label: 'Sea-Doo 325 Kits', handle: 'sea-doo-325-performance-packages' },
      { label: 'Sea-Doo 300 Kits', handle: 'sea-doo-300-performance-packages' },
    ],
  },
  {
    id: 'ecu',
    title: 'ECU & Tuning',
    subtitle: 'World-champion Yamaha & Sea-Doo calibration',
    leadHandle: 'ecu-reflash',
    items: [
      { label: 'All ECU Reflash & Tuning', handle: 'ecu-reflash' },
      { label: 'Sea-Doo ECU Reflash & Unlocks', handle: 'sea-doo-ecu-reflash' },
      { label: 'Dealer $400 Yamaha ECU Tier', handle: 'dealer-tier-ecu-400' },
    ],
  },
  {
    id: 'byski',
    title: 'Shop by Ski',
    subtitle: 'Full platform parts directories',
    leadHandle: 'yamaha-performance-parts',
    items: [
      { label: 'Yamaha Performance Parts', handle: 'yamaha-performance-parts' },
      { label: 'Yamaha FZR / FZS Parts', handle: 'yamaha-fzr-fzs' },
      { label: 'Yamaha SuperJet Parts', handle: 'yamaha-superjet' },
      { label: 'Sea-Doo Performance Parts', handle: 'sea-doo-performance-parts' },
      { label: 'Kawasaki Performance Parts', handle: 'kawasaki-performance-parts' },
    ],
  },
  {
    id: 'boost',
    title: 'Boost & Cooling',
    subtitle: 'Intercoolers, BOVs & SC wheels',
    leadHandle: 'intercoolers',
    items: [
      { label: 'Yamaha Supercharger', handle: 'supercharger' },
      { label: 'Yamaha Supercharger Wheels', handle: 'supercharger-wheel' },
      { label: 'Yamaha Supercharger & Components', handle: 'yamaha-supercharger-components' },
      { label: 'Yamaha Intercoolers', handle: 'intercoolers' },
      { label: 'Yamaha Blow-Off Valves', handle: 'blow-off-valve' },
      { label: 'Sea-Doo Supercharger', handle: 'sea-doo-supercharger' },
      { label: 'Sea-Doo Supercharger Wheels', handle: 'sea-doo-supercharger-wheels' },
      { label: 'Sea-Doo Intercoolers', handle: 'sea-doo-intercoolers' },
      { label: 'Sea-Doo Blow-Off Valves', handle: 'sea-doo-blow-off-valve' },
      { label: 'Cooling System Upgrades', handle: 'cooling-system-upgrade' },
    ],
  },
  {
    id: 'intake_fuel',
    title: 'Intake, Exhaust & Fuel',
    subtitle: 'Airflow, waterboxes, rails & injectors',
    leadHandle: 'air-intake',
    items: [
      { label: 'All Air Intake', handle: 'air-intake' },
      { label: 'Yamaha Cold Air Intake', handle: 'cold-air-intake' },
      { label: 'Sea-Doo Cold Air Intake', handle: 'sea-doo-cold-air-intake' },
      { label: 'Engine Breather / Catch Cans', handle: 'engine-breather-catch-can' },
      { label: 'Intake Manifold Upgrades', handle: 'intake-manifold-upgrade' },
      { label: 'All Exhaust', handle: 'exhaust' },
      { label: 'Free-Flow Exhaust', handle: 'free-flow-exhaust' },
      { label: 'Rear Exhaust & Waterboxes', handle: 'rear-exhaust' },
      { label: 'All Fuel Systems', handle: 'fuel' },
      { label: 'Yamaha Fuel Upgrades', handle: 'yamaha-fuel-upgrades' },
      { label: 'Sea-Doo Fuel Upgrades', handle: 'seadoo-fuel-upgrades' },
      { label: 'Fuel Injector Kits', handle: 'fuel-injector-kits' },
      { label: 'Fuel Regulators & Pumps', handle: 'fuel-pressure-regulator-fuel-pump' },
      { label: 'Fuel Rails', handle: 'fuel-rail' },
    ],
  },
  {
    id: 'engine',
    title: 'Engine',
    subtitle: 'Valve train, pistons, rods & build kits',
    leadHandle: 'engine-upgrade',
    items: [
      { label: 'All Engine Upgrades', handle: 'engine-upgrade' },
      { label: 'Yamaha Engine Upgrade Packages', handle: 'engine-upgrade-package' },
      { label: 'Sea-Doo Engine Upgrade Packages', handle: 'sea-doo-engine-upgrade-package' },
      { label: 'Yamaha Valve Train Upgrades', handle: 'valve-train-upgrade' },
      { label: 'Sea-Doo Valve Train Upgrades', handle: 'sea-doo-valve-train-upgrade' },
      { label: 'Yamaha Piston Kits', handle: 'piston-kit' },
      { label: 'Yamaha Connecting Rods', handle: 'connecting-rods' },
      { label: 'Sea-Doo Connecting Rods', handle: 'sea-doo-connecting-rods' },
    ],
  },
  {
    id: 'pump',
    title: 'Pump & Handling',
    subtitle: 'Solas props, grates, plates & steering',
    leadHandle: 'pump-handling',
    items: [
      { label: 'All Pump & Handling', handle: 'pump-handling' },
      { label: 'Yamaha Props / Impellers', handle: 'props' },
      { label: 'Sea-Doo Props / Impellers', handle: 'sea-doo-props' },
      { label: 'All Intake Grates', handle: 'intake-grates' },
      { label: 'Yamaha Intake Grates', handle: 'intake-grate' },
      { label: 'Sea-Doo Intake Grates', handle: 'sea-doo-intake-grate' },
      { label: 'Ride Plates', handle: 'ride-plates' },
      { label: 'Jet Pumps & Components', handle: 'jet-pumps-components' },
      { label: 'Yamaha Sponsons', handle: 'sponsons' },
      { label: 'Sea-Doo Sponsons', handle: 'sea-doo-sponsons' },
      { label: 'Yamaha Steering Upgrades', handle: 'steering-upgrade' },
      { label: 'Sea-Doo Steering Upgrades', handle: 'sea-doo-steering-upgrade' },
      { label: 'Driveline', handle: 'driveline' },
    ],
  },
  {
    id: 'oem',
    title: 'OEM & Accessories',
    subtitle: 'Genuine factory maintenance & rigging',
    leadHandle: 'oem',
    items: [
      { label: 'Factory OEM Parts', handle: 'oem' },
      { label: 'Accessories & Apparel', handle: 'accessories' },
    ],
  },
];

export interface AuthorizedBrand {
  id: string;
  name: string;
  tagline: string;
  count: number;
  vendorQuery?: string;
  collectionHandle?: string;
}

export const AUTHORIZED_BRANDS: AuthorizedBrand[] = [
  { id: 'deanstrong', name: 'Dean Strong', tagline: 'World-Champion Tunes & Kits', count: 36, collectionHandle: 'dean-strong-parts' },
  { id: 'oem', name: 'Factory OEM', tagline: 'Yamaha & Sea-Doo Genuine', count: 21, collectionHandle: 'oem' },
  { id: 'riva', name: 'RIVA Racing', tagline: 'Authorized Full Line', count: 351, vendorQuery: 'Riva' },
  { id: 'worx', name: 'Worx Racing', tagline: 'Grates, Sponsons & Handling', count: 251, vendorQuery: 'Worx' },
  { id: 'fizzle', name: 'Fizzle', tagline: 'SuperCoolers & Charge Tubes', count: 74, vendorQuery: 'Fizzle' },
  { id: 'fueltech', name: 'FuelTech', tagline: 'Standalone ECU & Telemetry', count: 21, vendorQuery: 'FuelTech' },
  { id: 'solas', name: 'Solas', tagline: 'Concord Stainless Impellers', count: 18, vendorQuery: 'Solas' },
  { id: 'molnar', name: 'Molnar', tagline: 'Forged Billet Connecting Rods', count: 6, vendorQuery: 'Molnar' },
  { id: 'yamaha', name: 'Yamaha OEM', tagline: 'Genuine Factory Parts', count: 15, vendorQuery: 'Yamaha' },
  { id: 'wsm', name: 'WSM', tagline: 'Rebuilds, Seals & Cables', count: 10, vendorQuery: 'WSM' },
  { id: 'seadoo', name: 'Sea-Doo OEM', tagline: 'BRP Factory Hardware', count: 6, vendorQuery: 'Sea-Doo' },
  { id: 'lucky13', name: 'Lucky 13', tagline: 'Adjustable Pump Cones', count: 3, vendorQuery: 'Lucky 13' },
  { id: 'prok', name: 'PROK', tagline: 'Pro-Series Flame Arrestors', count: 3, vendorQuery: 'PROK' },
  { id: 'bosch', name: 'Bosch', tagline: 'High-Flow Fuel Injectors', count: 2, vendorQuery: 'Bosch' },
  { id: 'supertech', name: 'Supertech', tagline: 'Valves, Springs & Retainers', count: 2, vendorQuery: 'Supertech' },
  { id: 'tial', name: 'TiAL', tagline: 'Q50 & QRJ Blow-Off Valves', count: 1, vendorQuery: 'TiAL' },
  { id: 'candoo', name: 'CanDooPro', tagline: 'Marine Diagnostic Systems', count: 1, vendorQuery: 'CanDooPro' },
];

export interface SkiQuickCard {
  id: string;
  label: string;
  spec: string;
  collectionHandle: string;
}

export const SHOP_BY_SKI_PLATFORMS: SkiQuickCard[] = [
  { id: 'gp1800r', label: 'GP1800 / GP1800R', spec: 'SVHO 1.8L · up to 90.2+ MPH', collectionHandle: 'gp1800-gp1800r-performance-packages' },
  { id: 'fxsvho', label: 'FX SVHO / Cruiser', spec: 'SVHO 1.8L · up to 89+ MPH', collectionHandle: 'fx-svho-performance-packages' },
  { id: 'fzrfzs', label: 'FZR / FZS', spec: 'SVHO & SHO NanoXcel', collectionHandle: 'fzr-fzs-performance-packages' },
  { id: 'sd325', label: 'Sea-Doo 325', spec: 'RXP-X / RXT-X / GTX 325', collectionHandle: 'sea-doo-325-performance-packages' },
  { id: 'sd300', label: 'Sea-Doo 300', spec: '1630 ACE Stage 1 to 4', collectionHandle: 'sea-doo-300-performance-packages' },
  { id: 'yamahaho', label: 'Yamaha HO 1.8 / 1.9', spec: 'VX / VXR / FX HO', collectionHandle: 'yamaha-vxr-vx-fx-ho-performance-packages' },
  { id: 'kawasaki', label: 'Kawasaki 310 & SX-R', spec: 'Ultra 310 & 1500 Stand-Up', collectionHandle: 'kawasaki-performance-parts' },
  { id: 'superjet', label: 'Yamaha SuperJet', spec: '4-Stroke & 2-Stroke', collectionHandle: 'yamaha-superjet' },
];

export interface StageLadderCol {
  stage: '1' | '2' | '3' | '4';
  eyebrow: string;
  speed: string;
  summary: string;
  accent?: boolean;
}

export const STAGE_LADDER: StageLadderCol[] = [
  { stage: '1', eyebrow: 'Stage 1 · Bolt-On', speed: '74–79 MPH', summary: 'ECU limiter removal, cold air intake & pump hookup' },
  { stage: '2', eyebrow: 'Stage 2 · High-Boost', speed: '82–87 MPH', summary: 'R3/R4 SC wheel, retainers, tubing & blow-off valve' },
  { stage: '3', eyebrow: 'Stage 3 / Level 5', speed: '88–90.2 MPH', summary: 'World-championship cooler, 9,300 RPM calibration & prop', accent: true },
  { stage: '4', eyebrow: 'Stage 4 / Level 6+', speed: '93+ MPH RACE', summary: 'Forged internals, 19+ PSI boost & pro-stock race tuning' },
];

export interface HubKit {
  handle: string;
  stage: '1' | '2' | '3' | '4';
  badge: string;
  speedLabel: string;
  flagship: boolean;
  bullets: [string, string, string];
  fallbackPrice: number;
  fallbackTitle: string;
}

export interface HubPlatform {
  id: string;
  brand: 'yamaha' | 'seadoo' | 'kawasaki';
  title: string;
  meta: string;
  stages: string[];
  kits: HubKit[];
}

export const PACKAGE_PLATFORMS: HubPlatform[] = [
  {
    id: 'model-gp1800r-svho',
    brand: 'yamaha',
    title: 'GP1800 / GP1800R SVHO',
    meta: '2017–2026 · 1.8L Supercharged · Stock 68 MPH -> 93+ MPH Race',
    stages: ['1', '2', '3', '4'],
    kits: [
      {
        handle: 'deans-team-2021-gp1800r-level-up-kit',
        stage: '1',
        badge: 'LEVEL 1–2',
        speedLabel: '75–77 MPH GPS',
        flagship: false,
        bullets: ["Dean's Team Level-Up ECU Reflash", 'Matched Cold Air Intake & Handling Setup', '91–93 Octane Rec / Trail Calibration'],
        fallbackPrice: 749,
        fallbackTitle: "Dean's Team Yamaha GP1800R Level Up Kit",
      },
      {
        handle: 'deans-team-worx-yamaha-svho-waverunner-starter-kit',
        stage: '1',
        badge: 'LEVEL 2 STARTER',
        speedLabel: '77–79 MPH GPS',
        flagship: false,
        bullets: ["Dean's Team ECU Reflash Calibration", 'Worx Racing Intake Grate & Sponsons', 'Crisper Holeshot & Rough-Water Hookup'],
        fallbackPrice: 1099,
        fallbackTitle: "Dean's Team / Worx Yamaha SVHO WaveRunner Starter Kit",
      },
      {
        handle: 'deans-team-riva-yamaha-svho-waverunner-starter-kit',
        stage: '1',
        badge: 'LEVEL 2 STARTER',
        speedLabel: '78–80 MPH GPS',
        flagship: false,
        bullets: ["Dean's Team Level 2 ECU Reflash", 'RIVA SVHO Cold Air Intake & Filter Kit', 'Includes Matched Wear Ring / Handling Hardware'],
        fallbackPrice: 1149,
        fallbackTitle: "Dean's Team / Riva Yamaha SVHO WaveRunner Starter Kit [Level 2]",
      },
      {
        handle: 'deans-team-yamaha-svho-boost-upgrade-package',
        stage: '2',
        badge: 'R3 BOOST PKG',
        speedLabel: '83–85 MPH GPS',
        flagship: false,
        bullets: ['RIVA R3 High-Flow Supercharger Wheel', "Dean's Team Valve Springs & Intake Upgrades", 'Matched ECU Reflash Included (+5–7 MPH)'],
        fallbackPrice: 2185.9,
        fallbackTitle: "Dean's Team Riva R3 Yamaha SVHO Boost Upgrade Package",
      },
      {
        handle: 'deans-team-riva-r4-yamaha-svho-boost-upgrade-package',
        stage: '2',
        badge: 'R4 BOOST PKG',
        speedLabel: '85–87 MPH GPS',
        flagship: false,
        bullets: ['RIVA R4 Big-Boost Impeller Wheel', 'Upgraded Valve Train + Cooling Upgrade', '93 Octane High-Boost ECU Tune Included'],
        fallbackPrice: 2324.76,
        fallbackTitle: "Dean's Team Riva R4 Yamaha SVHO Boost Upgrade Package",
      },
      {
        handle: 'deans-team-gp1800r-level-5-kit',
        stage: '3',
        badge: 'LEVEL 5 FLAGSHIP',
        speedLabel: '90.2 MPH GPS (+22)',
        flagship: true,
        bullets: ['Dean Strong Level 5 ECU (9,300 RPM)', 'Fizzle Y1000 or RIVA PowerCooler w/ TiAL BOV', 'R4 SC Wheel, Springs, Rods & Solas 13/18 Prop'],
        fallbackPrice: 4669,
        fallbackTitle: "Dean's Team GP1800R Level 5 Kit",
      },
      {
        handle: 'riva-yamaha-2019-2024-gp1800r-stage-3-kit',
        stage: '3',
        badge: 'RIVA STAGE 3',
        speedLabel: '88+ MPH GPS',
        flagship: false,
        bullets: ['Complete RIVA 2019–2024 GP1800R Stage 3 BOM', 'Gen-3 PowerCooler, R4 Wheel, Intake & Exhaust', 'Turnkey RIVA Bolt-On Speed Package'],
        fallbackPrice: 5941.41,
        fallbackTitle: 'Riva Yamaha 2021-2024 GP1800R Stage 3 Kit',
      },
      {
        handle: 'deans-team-level-6-yamaha-svho-19-lb-supercharged-parts-package',
        stage: '4',
        badge: 'LEVEL 6+ PRO',
        speedLabel: '93+ MPH RACE',
        flagship: false,
        bullets: ['19+ PSI High-Boost Supercharger Package', 'Injectors, Intercooler, BOV & Engine Internals', 'Race-Proven Level 6+ ECU Tune Architecture'],
        fallbackPrice: 5497,
        fallbackTitle: "Dean's Team 'Level 6 PLUS' Yamaha SVHO Performance Package",
      },
    ],
  },
  {
    id: 'model-fx-svho',
    brand: 'yamaha',
    title: 'FX SVHO / FX Cruiser SVHO',
    meta: '2014–2026 · 1.8L Supercharged · Stock 67 MPH -> 89+ MPH GPS',
    stages: ['1', '2', '4'],
    kits: [
      {
        handle: 'deans-team-fx-svho-level-up-kit',
        stage: '1',
        badge: 'LEVEL UP KIT',
        speedLabel: '74–76 MPH GPS',
        flagship: false,
        bullets: ["Dean's Team Custom FX SVHO ECU Reflash", 'Removes Stock 67 MPH GPS Speed Cap', 'Plug-and-Play Filter & Valve Upgrades'],
        fallbackPrice: 925,
        fallbackTitle: "Dean's Team FX SVHO Level Up Kit",
      },
      {
        handle: 'deans-team-2019-fx-svho-waverunner-starter-kit',
        stage: '1',
        badge: 'RIVA STARTER',
        speedLabel: '76–78 MPH GPS',
        flagship: false,
        bullets: ['Matched for 2019+ FX / FX Cruiser Hulls', 'RIVA Intake, ECU Unlock & Driveline Hookup', 'Reliable Pump-Gas Touring & Speed Gain'],
        fallbackPrice: 1248,
        fallbackTitle: "Dean's Team / Riva 2019+ FX SVHO WaveRunner Starter Kit",
      },
      {
        handle: 'deans-team-worx-2019-fx-svho-waverunner-starter-kit',
        stage: '1',
        badge: 'WORX STARTER',
        speedLabel: '76–78 MPH GPS',
        flagship: false,
        bullets: ['Matched for 2019+ FX SVHO WaveRunners', "Worx Sponsons, Grate & Dean's Team ECU", 'Locked-In Straightline Stability & Planing'],
        fallbackPrice: 1389,
        fallbackTitle: "Dean's Team / Worx 2019+ FX SVHO WaveRunner Starter Kit",
      },
      {
        handle: 'deans-team-yamaha-svho-boost-upgrade-package',
        stage: '2',
        badge: 'R3 BOOST PKG',
        speedLabel: '81–83 MPH GPS',
        flagship: false,
        bullets: ['RIVA R3 Supercharger Wheel Package', 'Valve Train Safety & Matched Fuel/Air Flow', "Dean's Team Custom Boost Calibration Included"],
        fallbackPrice: 2185.9,
        fallbackTitle: "Dean's Team Riva R3 Yamaha SVHO Boost Upgrade Package",
      },
      {
        handle: 'deans-team-level-6-yamaha-svho-19-lb-supercharged-parts-package',
        stage: '4',
        badge: 'LEVEL 6+ PRO',
        speedLabel: '89+ MPH RACE',
        flagship: false,
        bullets: ['Full 19 lb Supercharged Hardware Suite', 'Upgraded Intercooler, Injectors & Valve Train', 'Pro-Stock Proven High-RPM Reliability'],
        fallbackPrice: 5497,
        fallbackTitle: "Dean's Team 'Level 6 PLUS' Yamaha SVHO Performance Package",
      },
    ],
  },
  {
    id: 'model-fzr-sho',
    brand: 'yamaha',
    title: 'FZR / FZS SVHO & 1.8L SHO',
    meta: '2009–2016 · Light NanoXcel Race Hulls',
    stages: ['1'],
    kits: [
      {
        handle: 'deans-team-fzr-fzs-svho-level-up-kit',
        stage: '1',
        badge: 'SVHO LEVEL UP',
        speedLabel: '76–78 MPH GPS',
        flagship: false,
        bullets: ['Calibrated for 2014–2016 FZR / FZS SVHO', 'ECU Reflash + Cold Air Intake Specs', 'Instant Midrange Pull & Higher Rev Ceiling'],
        fallbackPrice: 749,
        fallbackTitle: "Dean's Team FZR/FZS SVHO Level Up Kit",
      },
      {
        handle: 'deans-team-worx-yamaha-sho-waverunner-starter-kit',
        stage: '1',
        badge: 'SHO STARTER',
        speedLabel: '73–75 MPH GPS',
        flagship: false,
        bullets: ['Matched for 1.8L SHO WaveRunners', 'Worx Handling Hardware + ECU Tune', 'Removes Stock Limiter & Sharpens Cornering'],
        fallbackPrice: 1099,
        fallbackTitle: "Dean's Team / Worx Yamaha SHO WaveRunner Starter Kit",
      },
    ],
  },
  {
    id: 'model-yamaha-ho',
    brand: 'yamaha',
    title: 'VX / VXR / FX HO & JetBlaster',
    meta: 'Naturally Aspirated 1.8L / 1.9L & TR-1 Lightweights',
    stages: ['1', '2'],
    kits: [
      {
        handle: 'deans-team-vx-vxr-ho-level-up-kit',
        stage: '1',
        badge: 'HO LEVEL 1',
        speedLabel: '+3–4 MPH GPS',
        flagship: false,
        bullets: ["Entry-Level Dean's Team HO Speed Kit", 'Cleans Up Throttle Response & Idle Stability', 'Easy 1-Hour DIY Install'],
        fallbackPrice: 299,
        fallbackTitle: "Dean's Team Yamaha HO Level 1 Kit",
      },
      {
        handle: '2025-yamaha-jetblaster-stage-1-performance-kit',
        stage: '1',
        badge: 'WORX STAGE 1',
        speedLabel: 'Instant Hookup',
        flagship: false,
        bullets: ['Worx 2025+ Yamaha JetBlaster Stage 1', 'Billet Intake Grate, Filter & Sponson Handling', 'Built for Playful Carving & Quick Planing'],
        fallbackPrice: 793.95,
        fallbackTitle: 'Worx 2025+ Yamaha Jetblaster Stage 1 Performance Kit',
      },
      {
        handle: 'deans-team-vx-vxr-ho-level-up-kit-1',
        stage: '2',
        badge: 'VX / VXR LEVEL UP',
        speedLabel: '67–69 MPH GPS',
        flagship: false,
        bullets: ['Complete NA ECU Reflash + Air & Pump Pkg', 'Higher Rev Ceiling on 87/91 Pump Gas', 'Strongest Dollar-per-MPH NA Yamaha Kit'],
        fallbackPrice: 1149,
        fallbackTitle: "Dean's Team VX / VXR HO Level Up Kit",
      },
    ],
  },
  {
    id: 'model-seadoo-325',
    brand: 'seadoo',
    title: 'Sea-Doo RXP-X 325 / RXT-X 325',
    meta: '2024–2026 · 1630 ACE 325 HP · Coolers, BOV Kits & Valvetrain',
    stages: ['1', '2', '3', '4'],
    kits: [
      {
        handle: 'ribbon-delete-kit-imuk-for-sea-doo-325-300-230-ff-sd-rd-0103',
        stage: '1',
        badge: 'STAGE 1 · AIRFLOW',
        speedLabel: 'Clean +1.5 PSI Boost',
        flagship: false,
        bullets: ['Fizzle / DDR Ribbon Delete Sleeve (IMUK)', 'Removes Restrictive Flame Arrestor Mesh', 'Bolt-On Fitment for 325 / 300 / 230 Models'],
        fallbackPrice: 139,
        fallbackTitle: 'Ribbon Delete Kit (IMUK) for Sea-Doo 325/300/230',
      },
      {
        handle: 'fizzle-intercooler-tubing-upgrade-kit-with-tial-qrj-bov-for-sea-doo-325-350-ff-sd-ic-0121',
        stage: '2',
        badge: 'STAGE 2 · BOV + TUBING',
        speedLabel: 'Sharp Throttle Snap',
        flagship: false,
        bullets: ['Heavy-Duty 325 Silicone Charge Piping Kit', 'Genuine TiAL QRJ Blow-Off Valve Included', 'Eliminates OEM Coupling Expansion Under Boost'],
        fallbackPrice: 519,
        fallbackTitle: 'Fizzle Intercooler Tubing Upgrade w/ TiAL QRJ BOV (325)',
      },
      {
        handle: 'fizzle-supercooler-325-tubing-upgrade-kit-tial-blow-off-valve-ff-sd-ic-0090',
        stage: '3',
        badge: 'STAGE 3 FLAGSHIP · 325',
        speedLabel: '85+ MPH Cooling',
        flagship: true,
        bullets: ['Fizzle SuperCooler Core + Full 325 Piping Kit', 'Genuine TiAL Q50 50mm Blow-Off Valve', 'Ready to Pair w/ Dean Strong / RIVA Tuning'],
        fallbackPrice: 1019,
        fallbackTitle: 'Fizzle SuperCooler + 325 Tubing + TiAL BOV',
      },
      {
        handle: 'calas-performance-titanium-retainers-for-sea-doo-325-only-ff-sd-vt-0115',
        stage: '4',
        badge: 'STAGE 4 · VALVETRAIN',
        speedLabel: '8,800+ RPM Safety',
        flagship: false,
        bullets: ['12x Military-Certified Titanium Retainers', 'Direct Fit on OEM 2024–2026 325 Springs', 'Essential High-RPM Insurance for 325 Tunes'],
        fallbackPrice: 220,
        fallbackTitle: 'Calas Performance Titanium Retainers (Sea-Doo 325)',
      },
    ],
  },
  {
    id: 'model-rxpx-300',
    brand: 'seadoo',
    title: 'Sea-Doo RXP-X 300 / RXT-X 300',
    meta: '2016–2023 · 1630 ACE Supercharged · Complete RIVA Stage 1–4 Ladder',
    stages: ['1', '2', '3', '4'],
    kits: [
      {
        handle: 'riva-sea-doo-2021-2023-stage-1-kit',
        stage: '1',
        badge: 'RIVA STAGE 1',
        speedLabel: '74 MPH @ 8,200 RPM',
        flagship: false,
        bullets: ['MaptunerX + Sea-Doo 300 Tune License', 'RIVA Free-Flow Exhaust + Power Filter', 'Simple No-Internal Bolt-On Package'],
        fallbackPrice: 897.15,
        fallbackTitle: 'Riva Sea-Doo RXP-X (2021-2023) Stage 1 Kit',
      },
      {
        handle: 'riva-sea-doo-2021-2023-stage-2-kit',
        stage: '2',
        badge: 'RIVA STAGE 2',
        speedLabel: '79 MPH @ 8,500 RPM',
        flagship: false,
        bullets: ['Adds Solas Concorde Prop & Top-Loader Grate', 'Includes Pro-Series Sponsons & Waterbox', 'Crisp Pump Hookup + 9 MPH Over Stock'],
        fallbackPrice: 2132.46,
        fallbackTitle: 'Riva Sea-Doo RXP-X (2021-2023) Stage 2 Kit',
      },
      {
        handle: 'riva-sea-doo-rxp-x-2021-2023-stage-3-plus-kit',
        stage: '3',
        badge: 'RIVA STAGE 3+',
        speedLabel: '86+ MPH @ 8,850 RPM',
        flagship: true,
        bullets: ['Adds RIVA Billet Catch Can & Steering', 'Precision Titanium Retainers & Valve Specs', 'Proven All-Day High-Boost Pump Gas Kit'],
        fallbackPrice: 4862.66,
        fallbackTitle: 'Riva Sea-Doo RXP-X (2021-2023) Stage 3 PLUS Kit',
      },
      {
        handle: 'riva-sea-doo-rxp-x-2021-2023-stage-4-kit',
        stage: '4',
        badge: 'RIVA STAGE 4',
        speedLabel: '88+ MPH RACE',
        flagship: false,
        bullets: ['Full Billet High-Boost Supercharger Wheel', 'Heavy-Duty Clutch, Oil Cooling & Fuel Upgrades', 'Maximum Turnkey Sea-Doo 300 Hardware'],
        fallbackPrice: 6741.16,
        fallbackTitle: 'Riva Sea-Doo RXP-X (2021-2023) Stage 4 Kit',
      },
    ],
  },
  {
    id: 'model-kawasaki-ultra-sxr',
    brand: 'kawasaki',
    title: 'Kawasaki Ultra 310 & SX-R 1500',
    meta: 'Authorized RIVA Racing & Worx Racing Hardware',
    stages: ['1', '2'],
    kits: [
      {
        handle: 'kawasaki-air-filter-kit',
        stage: '1',
        badge: 'STAGE 1 · WORX INTAKE',
        speedLabel: 'Crisp Throttle',
        flagship: false,
        bullets: ['High-Flow Worx Racing Kawasaki Intake Kit', 'Eliminates Restrictive OEM Airbox Baffles', 'Marine-Grade Flame Arrestor Filter Element'],
        fallbackPrice: 199,
        fallbackTitle: 'Worx Kawasaki Air Filter Kit',
      },
      {
        handle: 'riva-kawasaki-sx-r-1500-power-filter-kit',
        stage: '1',
        badge: 'STAGE 1 · SX-R 1500',
        speedLabel: '+2–3 MPH Gain',
        flagship: false,
        bullets: ['RIVA 2017+ SX-R 1500 Power Filter Kit', 'Massive Midrange Acceleration Boost', 'Stainless K&N Cone Element Included'],
        fallbackPrice: 365.45,
        fallbackTitle: 'Riva Kawasaki SX-R 1500 Power Filter Kit',
      },
      {
        handle: 'riva-kawasaki-ultra-310-k3-supercharger-pulley-kit',
        stage: '2',
        badge: 'STAGE 2 · ULTRA 310',
        speedLabel: '+3–4 MPH Top End',
        flagship: false,
        bullets: ["RIVA Ultra 310 'K3' Supercharger Pulley Kit", 'Raises Boost Safely to 14.5 PSI @ 8,000 RPM', 'Precision Belt & Tensioner Alignment Included'],
        fallbackPrice: 579.95,
        fallbackTitle: "Riva Kawasaki Ultra 310 'K3' Supercharger Pulley Kit",
      },
    ],
  },
];

export interface EstimatorHull {
  id: 'gp1800r-svho' | 'fx-svho' | 'seadoo-325' | 'seadoo-300';
  make: 'Yamaha' | 'Sea-Doo';
  name: string;
  stockMph: number;
  stockRpm: number;
  ecuHandle: string;
  ecuTitle: string;
  ecuPrice: number;
}

export const ESTIMATOR_HULLS: EstimatorHull[] = [
  { id: 'gp1800r-svho', make: 'Yamaha', name: 'Yamaha GP1800R SVHO', stockMph: 68.0, stockRpm: 7500, ecuHandle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners', ecuTitle: 'Yamaha SVHO ECU Performance Reflash', ecuPrice: 550 },
  { id: 'fx-svho', make: 'Yamaha', name: 'Yamaha FX SVHO', stockMph: 67.5, stockRpm: 7500, ecuHandle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners', ecuTitle: 'Yamaha SVHO ECU Performance Reflash', ecuPrice: 550 },
  { id: 'seadoo-325', make: 'Sea-Doo', name: 'Sea-Doo RXP-X / RXT-X 325', stockMph: 70.0, stockRpm: 8000, ecuHandle: 'deans-team-sea-doo-325-ecu-unlock-reflash-service', ecuTitle: 'Sea-Doo 325 ECU Unlock & Reflash Service', ecuPrice: 999 },
  { id: 'seadoo-300', make: 'Sea-Doo', name: 'Sea-Doo RXP-X / RXT-X 300', stockMph: 69.0, stockRpm: 8000, ecuHandle: 'worx-x-hp-tuners-sea-doo-me17-remote-tuning-bundle', ecuTitle: 'Worx x HP Tuners Sea-Doo ME17 Remote Tuning Bundle', ecuPrice: 848.98 },
];

export interface EstimatorMod {
  id: string;
  makes: Array<'Yamaha' | 'Sea-Doo'>;
  label: string;
  mph: number;
  rpm: number;
  defaultOn: boolean;
  handle: string | null;
  fallbackPrice: number;
  hullHandles?: Record<string, { handle: string; price: number; title: string }>;
}

export const ESTIMATOR_MODS: EstimatorMod[] = [
  { id: 'ecu', makes: ['Yamaha', 'Sea-Doo'], label: 'Dean Strong ECU Performance Reflash / Unlock', mph: 7.5, rpm: 700, defaultOn: true, handle: null, fallbackPrice: 550 },
  {
    id: 'intake',
    makes: ['Yamaha', 'Sea-Doo'],
    label: 'Cold Air Intake / Power Filter Kit',
    mph: 2.2,
    rpm: 150,
    defaultOn: true,
    handle: 'riva-sea-doo-rxt-rxp-gtx-325-power-filter-kit',
    fallbackPrice: 419.95,
    hullHandles: {
      'gp1800r-svho': { handle: 'riva-yamaha-2021-gp1800r-svho-power-filter-kit', price: 354.95, title: 'Riva Yamaha 2021+ GP1800R SVHO Power Filter Kit' },
      'fx-svho': { handle: 'riva-yamaha-2019-fx-svho-power-filter-kit', price: 354.95, title: 'RIVA Yamaha FX SVHO 2019+ Power Filter Kit' },
      'seadoo-325': { handle: 'riva-sea-doo-rxt-rxp-gtx-325-power-filter-kit', price: 419.95, title: 'RIVA Sea-Doo RXT/RXP/GTX 325 Power Filter Kit' },
      'seadoo-300': { handle: 'riva-sea-doo-2020-rxt-gtx-300-2021-rxp-power-filter', price: 569.95, title: 'Riva Sea-Doo 2020+ RXT/GTX 300 & 2021+ RXP Power Filter' },
    },
  },
  {
    id: 'exhaust',
    makes: ['Yamaha', 'Sea-Doo'],
    label: 'Free-Flow Exhaust Kit',
    mph: 1.8,
    rpm: 120,
    defaultOn: false,
    handle: 'sea-doo-4-tec-all-free-flow-exhaust-pipe',
    fallbackPrice: 115,
    hullHandles: {
      'gp1800r-svho': { handle: 'riva-yamaha-2019-fx-rear-exhaust-kit-blue', price: 499.95, title: 'Riva Yamaha FX/GP Rear Exhaust Kit' },
      'fx-svho': { handle: 'riva-yamaha-2019-fx-rear-exhaust-kit-blue', price: 499.95, title: 'Riva Yamaha 2019+ FX Rear Exhaust Kit' },
    },
  },
  { id: 'supercharger', makes: ['Yamaha'], label: 'R4 High-Flow Supercharger Wheel + Intercooler', mph: 6.4, rpm: 550, defaultOn: false, handle: 'riva-yamaha-r4-supercharger-wheel-upgrade-package', fallbackPrice: 1079.9 },
  { id: 'valvetrain', makes: ['Yamaha'], label: 'PV Valve Springs & Retainer Safety Kit (9,300 RPM)', mph: 2.1, rpm: 280, defaultOn: false, handle: 'deans-team-pv-yamaha-high-performance-valve-springs-retainer-upgrade-kit', fallbackPrice: 580 },
  { id: 'prop', makes: ['Yamaha'], label: 'Solas Concord 13/18 SVHO Impeller', mph: 2.2, rpm: 0, defaultOn: false, handle: 'solas-yamaha-concord-13-18-impeller-svho-prop', fallbackPrice: 329.95 },
  {
    id: 'intercooler_sd',
    makes: ['Sea-Doo'],
    label: 'Fizzle SuperCooler + Intercooler Tubing + TiAL BOV',
    mph: 3.8,
    rpm: 250,
    defaultOn: false,
    handle: 'fizzle-supercooler-325-tubing-upgrade-kit-tial-blow-off-valve-ff-sd-ic-0090',
    fallbackPrice: 1019,
    hullHandles: {
      'seadoo-325': { handle: 'fizzle-supercooler-325-tubing-upgrade-kit-tial-blow-off-valve-ff-sd-ic-0090', price: 1019, title: 'Fizzle SuperCooler + 325 Tubing + TiAL BOV' },
      'seadoo-300': { handle: 'fizzle-supercooler-300-intercooler-tubing-upgrade-kit-tial-blow-off-valve-ff-sd-ic-0032', price: 1019, title: 'Fizzle SuperCooler + 300 Tubing + TiAL BOV' },
    },
  },
  {
    id: 'valvetrain_sd',
    makes: ['Sea-Doo'],
    label: 'Calas Titanium Retainers / Valve Train Safety Kit',
    mph: 1.6,
    rpm: 200,
    defaultOn: false,
    handle: 'calas-performance-titanium-retainers-for-sea-doo-325-only-ff-sd-vt-0115',
    fallbackPrice: 220,
    hullHandles: {
      'seadoo-325': { handle: 'calas-performance-titanium-retainers-for-sea-doo-325-only-ff-sd-vt-0115', price: 220, title: 'Calas Titanium Retainers (Sea-Doo 325)' },
      'seadoo-300': { handle: 'calas-performance-springs-retainers-for-sea-doo-ff-sd-vt-0046', price: 389, title: 'Calas Springs & Retainers (Sea-Doo)' },
    },
  },
];

export interface ReflashTierRow {
  id: string;
  handle: string;
  tierName: string;
  builtFor: string;
  fuel: string;
  partsNeeded: string;
  /** Turnaround as the store's own listing states it. */
  turnaround: string;
  /** Platform ids from pwcData this tune is built for (used to suggest a tier). */
  platformIds: string[];
  fallbackPrice: number;
  dealerEcuEligible: boolean;
}

export const REFLASH_TIERS: ReflashTierRow[] = [
  {
    id: 'ho-sho',
    handle: 'ecu-performance-reflash-for-yamaha-waverunner',
    tierName: 'Yamaha HO & SHO ECU Reflash',
    builtFor: 'Yamaha 1.8L HO / 1.9L HO & SHO stock or bolt-on builds',
    fuel: '91 octane (93+ for max timing)',
    partsNeeded: 'Stock or cold air intake + repitched Solas impeller',
    turnaround: 'Ships back within 24 hours of arriving at the bench',
    platformIds: ['yamaha-ho'],
    fallbackPrice: 550,
    dealerEcuEligible: true,
  },
  {
    id: 'svho',
    handle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners',
    tierName: 'Yamaha SVHO ECU Performance Reflash',
    builtFor: 'Yamaha SVHO bolt-on & high-boost builds (8,350–9,300 RPM)',
    fuel: '91–93 octane pump gas or race fuel',
    partsNeeded: 'Power filter, ribbon delete & repitched Solas Concord prop',
    turnaround: 'Same-day bench flash, free express return shipping',
    platformIds: ['gp1800r-svho', 'fx-svho'],
    fallbackPrice: 550,
    dealerEcuEligible: true,
  },
  {
    id: 'seadoo-325',
    handle: 'deans-team-sea-doo-325-ecu-unlock-reflash-service',
    tierName: 'Sea-Doo 325 Bosch MG1 Bench Unlock',
    builtFor: '2024+ Sea-Doo RXP-X / RXT-X / GTX 325 Bosch MG1',
    fuel: '91–93 octane pump gas',
    partsNeeded: 'Full bench unlock, GPS governor removal & custom boost map',
    turnaround: '5–7 days once your ECU arrives',
    platformIds: ['seadoo-325'],
    fallbackPrice: 999,
    dealerEcuEligible: false,
  },
];

export const REFLASH_FORM_MODS = [
  'Cold Air Intake',
  'Free-Flow Exhaust',
  'Intercooler + BOV',
  'Supercharger Wheel',
  'Upgraded Injectors',
  'Valve Springs',
  'Forged Rods',
  'Impeller & Grate',
] as const;

export const CHAMPIONSHIP_YEARS = ['2014', '2015', '2016', '2017', '2018', '2020', '2021', '2025'];

export const WINNERS_CIRCLE_CARDS = [
  {
    id: 'wc-1',
    kpi: '8x TITLES',
    badge: '3-Wide Holeshot · #193 / #77 / #71',
    title: 'Pro Stock World Champions',
    desc: "Dean's Team world championships in '14, '15, '16, '17, '18, '20, '21 and '25.",
    image: BRAND_IMAGES.raceHoleshot3Wide,
    route: '/winners-circle',
  },
  {
    id: 'wc-2',
    kpi: '2025 CHAMPS',
    badge: "#116 Vanjae Ramgeet · Dean's Team",
    title: 'Pro Runabout Stock World Title',
    desc: 'Vanjae Ramgeet won the 2025 IJSBA Pro Runabout Stock World Championship on a Dean Strong reflash.',
    image: BRAND_IMAGES.raceRamgeet116Spray,
    route: '/reflash',
  },
  {
    id: 'wc-3',
    kpi: '90.2 MPH',
    badge: '#114 Loftin · Checkered Flag',
    title: 'GPS-Tested at 9,300 RPM',
    desc: 'Our GP1800R Level 5 Kit ran 90.2 MPH at 9,300 RPM in Winter Park testing.',
    image: BRAND_IMAGES.raceFlag114,
    route: '/packages',
    accent: true,
  },
];

export const RACE_GALLERY = [
  { id: 'g1', title: '#114 Checkered Flag', caption: "Dean's Team / VR Racing Yamaha SVHO — Level 5 90.2 MPH", image: BRAND_IMAGES.raceFlag114 },
  { id: 'g2', title: '3-Wide Pro Stock Holeshot', caption: '#193 / #77 / #71 pack launch off the line', image: BRAND_IMAGES.raceHoleshot3Wide },
  { id: 'g3', title: '2025 Pro Runabout World Title', caption: '#116 Vanjae Ramgeet — Dean Strong ECU Reflash', image: BRAND_IMAGES.raceRamgeet116Spray },
  { id: 'g4', title: '#114 Offshore Launch', caption: 'Full hookup with Solas Concord & Worx hardware', image: BRAND_IMAGES.raceLoftin114Air },
  { id: 'g5', title: '2024 Mark Hahn 300', caption: 'Dustin & Dean Strong Endurance Ironman Championship', image: BRAND_IMAGES.raceDean2024MarkHahn },
  { id: 'g6', title: 'Pro Stock Podium Legacy', caption: 'Eight Pro Stock World Championships since 1995', image: BRAND_IMAGES.race2016Podium },
];

export const RIDER_TESTIMONIALS = [
  {
    id: 't1',
    badge: '10+ Year Tuning Client',
    quote: "I've trusted Dustin and his team with tuning all my jet skis for over 10 years, logging hundreds of hours on the water without a single issue. Dean Strong's expertise and precision in jet ski tuning are truly unmatched.",
    author: 'Omar G.',
    location: 'Clermont, FL',
  },
  {
    id: 't2',
    badge: 'Complete Motor & Parts',
    quote: 'Dean Strong has been my number 1 place to get all my watercraft parts from the simplest little things to complete motors. Dustin will get what you need in a quick, reasonable time — 100% best customer service since day one.',
    author: 'Christopher K.',
    location: 'Tampa, FL',
  },
  {
    id: 't3',
    badge: 'Verified Reflash Owner',
    quote: "I've been a long-term customer throughout the years and let me tell you Dustin is the man to go to for parts, always on time with everything. Thanks to Dustin my ski is dialed in perfectly.",
    author: 'Marcus G.',
    location: 'Orlando, FL',
  },
  {
    id: 't4',
    badge: 'Next-Day Shipping',
    quote: 'Always great service. I placed my order and received my shipping information the next day — Dustin has always been very helpful.',
    author: 'Scott R.',
    location: 'Nashville, TN',
  },
  {
    id: 't5',
    badge: 'International Rider',
    quote: "From Dean's Team to Dean Strong, still getting some of the best support in the business. Continue the great service!",
    author: 'Wayne C.',
    location: 'Cayman Islands',
  },
];
