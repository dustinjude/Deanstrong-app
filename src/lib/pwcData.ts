export interface PwcPlatformSpec {
  id: string;
  make: 'Yamaha' | 'Sea-Doo' | 'Kawasaki';
  name: string;
  shortName: string;
  years: string;
  isSupercharged: boolean;
  stockMph: number;
  stage1TargetMph: number;
  raceTargetMph: number;
  ecuHandle: string;
  upgradeHandles: Array<{ handle: string; gainLabel: string; reason: string }>;
  maintenanceHandles: Array<{ intervalKey: string; handle: string; note: string }>;
}

export interface ServiceIntervalTemplate {
  key: 'oil' | 'plugs' | 'pump' | 'supercharger';
  label: string;
  everyHours: number;
  description: string;
  requiresSupercharger?: boolean;
}

export const SERVICE_INTERVALS: ServiceIntervalTemplate[] = [
  {
    key: 'oil',
    label: 'Oil & Filter Service',
    everyHours: 25,
    description:
      'Replace marine oil & OEM filter every 25 hours to protect bearings, turbo/SC oil jets, and valvetrain.',
  },
  {
    key: 'plugs',
    label: 'Spark Plugs Check & Swap',
    everyHours: 25,
    description:
      'High-output PWC builds wear electrode gaps quickly. Inspect plug color & replace every 25 hours.',
  },
  {
    key: 'pump',
    label: 'Wear Ring & Jet Pump Inspection',
    everyHours: 50,
    description:
      'Worn wear-ring clearances rob 3–5 MPH holeshot & top speed. Inspect impeller edges, liner & cone oil.',
  },
  {
    key: 'supercharger',
    label: 'Supercharger Clutch & Cooling',
    everyHours: 100,
    description:
      'Verify supercharger clutch slip torque, spring washers, and intercooler pressure drop.',
    requiresSupercharger: true,
  },
];

export const PWC_PLATFORMS: PwcPlatformSpec[] = [
  {
    id: 'gp1800r-svho',
    make: 'Yamaha',
    name: 'Yamaha GP1800 / GP1800R SVHO',
    shortName: 'GP1800R SVHO',
    years: '2017–2026 · 1.8L Supercharged',
    isSupercharged: true,
    stockMph: 68.0,
    stage1TargetMph: 77.0,
    raceTargetMph: 90.2,
    ecuHandle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners',
    upgradeHandles: [
      {
        handle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners',
        gainLabel: '+7.5 MPH',
        reason: 'Removes 68 MPH cap & sharpens mid-range timing curve',
      },
      {
        handle: 'solas-yamaha-concord-13-18-impeller-svho-prop',
        gainLabel: '+2.2 MPH',
        reason: 'Matches increased RPM ceiling to hook up hard',
      },
      {
        handle: 'riva-yamaha-r4-supercharger-wheel-upgrade-package',
        gainLabel: '+6.4 MPH',
        reason: 'Step up boost cleanly into mid-80s GPS territory',
      },
      {
        handle: 'deans-team-gp1800r-level-5-kit',
        gainLabel: '90.2 MPH Kit',
        reason: 'Complete Winter Park championship Level 5 build',
      },
    ],
    maintenanceHandles: [
      {
        intervalKey: 'oil',
        handle: 'yamaha-oil-filter',
        note: 'Genuine Yamaha 5GH-13440-80 1.8L oil filter for 25-hour oil changes',
      },
      {
        intervalKey: 'plugs',
        handle: 'ngk-92038-spark-plug',
        note: 'NGK 92038 (LFR7A) performance spark plugs matched for Yamaha SVHO',
      },
      {
        intervalKey: 'pump',
        handle: 'oem-yamaha-impeller-sleeve-wear-ring-for-2020-svho-pump',
        note: 'OEM Yamaha 160mm SVHO pump wear-ring sleeve (6GN-R1337-00-00)',
      },
      {
        intervalKey: 'supercharger',
        handle: '2018-oem-yamaha-svho-waverunner-supercharger-clutch-assembly-6et-17800-00',
        note: 'Factory OEM Yamaha SVHO one-way supercharger clutch assembly',
      },
    ],
  },
  {
    id: 'fx-svho',
    make: 'Yamaha',
    name: 'Yamaha FX SVHO / Cruiser',
    shortName: 'FX SVHO',
    years: '2014–2026 · 1.8L Supercharged',
    isSupercharged: true,
    stockMph: 67.5,
    stage1TargetMph: 76.0,
    raceTargetMph: 89.0,
    ecuHandle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners',
    upgradeHandles: [
      {
        handle: 'deans-team-ecu-performance-reflash-yamaha-svho-waverunners',
        gainLabel: '+7.5 MPH',
        reason: 'Championship 91/93 octane FX SVHO calibration',
      },
      {
        handle: 'riva-yamaha-2019-fx-svho-power-filter-kit',
        gainLabel: '+2.2 MPH',
        reason: 'Eliminates restrictive stock airbox resonance',
      },
      {
        handle: 'riva-yamaha-2019-fx-rear-exhaust-kit-blue',
        gainLabel: '+1.8 MPH',
        reason: 'Cuts exhaust backpressure on heavy cruiser hulls',
      },
    ],
    maintenanceHandles: [
      {
        intervalKey: 'oil',
        handle: 'yamaha-oil-filter',
        note: 'Genuine Yamaha 5GH-13440-80 1.8L oil filter for FX SVHO service',
      },
      {
        intervalKey: 'plugs',
        handle: 'ngk-92038-spark-plug',
        note: 'NGK 92038 (LFR7A) plugs keep SVHO ignition crisp at 8,500+ RPM',
      },
      {
        intervalKey: 'pump',
        handle: 'oem-yamaha-impeller-sleeve-wear-ring-for-2020-svho-pump',
        note: 'OEM Yamaha 160mm SVHO impeller sleeve & wear ring',
      },
      {
        intervalKey: 'supercharger',
        handle: '2018-oem-yamaha-svho-waverunner-supercharger-clutch-assembly-6et-17800-00',
        note: 'OEM SVHO supercharger clutch replacement unit',
      },
    ],
  },
  {
    id: 'seadoo-325',
    make: 'Sea-Doo',
    name: 'Sea-Doo RXP-X / RXT-X 325',
    shortName: 'Sea-Doo 325',
    years: '2024–2026 · 1630 ACE 325 HP',
    isSupercharged: true,
    stockMph: 70.0,
    stage1TargetMph: 80.5,
    raceTargetMph: 88.0,
    ecuHandle: 'deans-team-sea-doo-325-ecu-unlock-reflash-service',
    upgradeHandles: [
      {
        handle: 'deans-team-sea-doo-325-ecu-unlock-reflash-service',
        gainLabel: '+8–10 MPH',
        reason: 'Bench ECU unlock + custom Dean Strong 325 map',
      },
      {
        handle: 'fizzle-supercooler-325-tubing-upgrade-kit-tial-blow-off-valve-ff-sd-ic-0090',
        gainLabel: '+3.8 MPH',
        reason: 'Heavy charge cooling w/ TiAL 50mm BOV stops heat-soak',
      },
      {
        handle: 'calas-performance-titanium-retainers-for-sea-doo-325-only-ff-sd-vt-0115',
        gainLabel: '8,800+ RPM',
        reason: 'Critical valvetrain insurance for tuned 325 builds',
      },
    ],
    maintenanceHandles: [
      {
        intervalKey: 'oil',
        handle: 'motul-5100-4t-synthetic-blend-oil-10w-40-4l',
        note: 'Motul 5100 4T 10W-40 Ester 4-Stroke Oil (4L) for 1630 ACE engines',
      },
      {
        intervalKey: 'plugs',
        handle: '',
        note: 'Use OEM Sea-Doo 1630 ACE iridium plugs (NGK KR9C-G). Call Winter Park Tech Line (689-205-7753) to order.',
      },
      {
        intervalKey: 'pump',
        handle: 'riva-sea-doo-stainless-steel-wear-ring-161mm',
        note: '161mm stainless wear ring for zero cavitation loss',
      },
      {
        intervalKey: 'supercharger',
        handle: 'riva-sea-doo-heavy-duty-supercharger-clutch-spring-washers',
        note: 'Heavy-duty Sea-Doo supercharger clutch spring washer kit',
      },
    ],
  },
  {
    id: 'seadoo-300',
    make: 'Sea-Doo',
    name: 'Sea-Doo RXP-X / RXT-X 300',
    shortName: 'Sea-Doo 300',
    years: '2016–2023 · 1630 ACE 300 HP',
    isSupercharged: true,
    stockMph: 69.0,
    stage1TargetMph: 77.0,
    raceTargetMph: 88.0,
    ecuHandle: 'worx-x-hp-tuners-sea-doo-me17-remote-tuning-bundle',
    upgradeHandles: [
      {
        handle: 'worx-x-hp-tuners-sea-doo-me17-remote-tuning-bundle',
        gainLabel: '+7.5 MPH',
        reason: 'Remote ME17 tuning flash unlocks 8,500+ RPM pulls',
      },
      {
        handle: 'riva-sea-doo-2020-rxt-gtx-300-2021-rxp-power-filter',
        gainLabel: '+2.2 MPH',
        reason: 'Matched 300 HP cold air induction kit',
      },
      {
        handle: 'riva-sea-doo-2021-2023-stage-3-kit',
        gainLabel: '84 MPH Kit',
        reason: 'Turnkey RIVA 300 Stage 3 bolt-on speed ladder',
      },
    ],
    maintenanceHandles: [
      {
        intervalKey: 'oil',
        handle: 'motul-5100-4t-synthetic-blend-oil-10w-40-4l',
        note: 'Motul 5100 4T 10W-40 Ester 4-Stroke Oil (4L) for 1630 ACE 300',
      },
      {
        intervalKey: 'plugs',
        handle: '',
        note: 'Use OEM Sea-Doo 1630 ACE spark plugs (NGK KR9C-G / DCPR8E). Call Winter Park Tech Line (689-205-7753) to order.',
      },
      {
        intervalKey: 'pump',
        handle: 'riva-sea-doo-stainless-steel-wear-ring-161mm',
        note: 'Heavy-duty stainless 161mm pump wear ring',
      },
      {
        intervalKey: 'supercharger',
        handle: 'riva-sea-doo-heavy-duty-supercharger-clutch-spring-washers',
        note: 'Heavy-duty supercharger clutch washer kit',
      },
    ],
  },
  {
    id: 'yamaha-ho',
    make: 'Yamaha',
    name: 'Yamaha VX / FX HO & JetBlaster',
    shortName: 'Yamaha HO',
    years: 'Naturally Aspirated 1.8L / 1.9L / TR-1',
    isSupercharged: false,
    stockMph: 60.0,
    stage1TargetMph: 66.0,
    raceTargetMph: 69.0,
    ecuHandle: 'ecu-performance-reflash-for-yamaha-waverunner',
    upgradeHandles: [
      {
        handle: 'ecu-performance-reflash-for-yamaha-waverunner',
        gainLabel: '+4–6 MPH',
        reason: 'Raises naturally aspirated rev ceiling cleanly',
      },
      {
        handle: 'deans-team-vx-vxr-ho-level-up-kit-1',
        gainLabel: '67–69 MPH',
        reason: 'Matched HO intake, ECU reflash & pump optimization',
      },
    ],
    maintenanceHandles: [
      {
        intervalKey: 'oil',
        handle: 'yamaha-oil-filter',
        note: 'Genuine Yamaha 5GH-13440-80 oil filter for 1.8L / TR-1 hulls',
      },
      {
        intervalKey: 'plugs',
        handle: 'ngk-92038-spark-plug',
        note: '25-hour NGK marine spark plug refresh for 1.8L Yamaha HO',
      },
      {
        intervalKey: 'pump',
        handle: 'solas-yamaha-waverunner-stainless-jet-pump-housing-wear-ring-155mm',
        note: 'Solas 155mm stainless jet pump wear ring for Yamaha HO hulls',
      },
    ],
  },
];

export const DEMO_BARCODES = [
  { label: 'Level 5 Kit (DTL5-GPR)', code: 'DTL5-GPR' },
  { label: 'Fizzle 325 Cooler (FF-SD-IC-0090)', code: 'FF-SD-IC-0090' },
  { label: 'Solas 13/18 Prop (YV-CD-13/18)', code: 'YV-CD-13/18' },
  { label: 'Billet Cover Knobs (RY19040-KS-BK)', code: 'RY19040-KS-BK' },
];
