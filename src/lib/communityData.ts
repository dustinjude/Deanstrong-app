/** A Winter Park bench spec sheet. Reserved for when specs come from Dean Strong's server. */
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
  /** What actually happened to the request, e.g. 'Opened in your email app'. */
  status: string;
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

/** A rider who hasn't filled in their profile yet. Nothing here is invented for them. */
export const EMPTY_RIDER_PROFILE: RiderProfileInfo = {
  handle: '',
  displayName: '',
  homeLake: '',
  bio: '',
  verifiedPeakMph: 0,
  primarySki: '',
  badge: '',
};
