import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { AppState, Platform } from 'react-native';
import {
  addCartLines,
  CartLineInputPayload,
  CartMutationResult,
  createCart,
  fetchCart,
  ProductSummary,
  removeCartLines,
  ShopifyCart,
  ShopifyUserError,
  StoreUnreachableError,
  updateCartLineQty,
} from '../lib/shopify';
import { PWC_PLATFORMS, PwcPlatformSpec } from '../lib/pwcData';
import { computeDealerNet } from '../lib/pricing';
import { SHOP_CONFIG } from '../theme/tokens';
import { clearGpsLocalData } from '../lib/gpsRecorder';
import {
  BoardThread,
  ClubPost,
  CustomPackageRequest,
  EMPTY_RIDER_PROFILE,
  RiderProfileInfo,
} from '../lib/communityData';

export type GarageSubTabKey = 'maintenance' | 'gps' | 'ecu';

export interface GarageSubTabIntent {
  subTab: GarageSubTabKey;
  nonce: number;
}

export interface GarageSki {
  id: string;
  nickname: string;
  platformId: string;
  year: string;
  engineHours: number;
  ecuStage: string;
  mods: string[];
  lastServiceHours: {
    oil: number;
    plugs: number;
    pump: number;
    supercharger: number;
  };
}

export interface GpsRunRecord {
  id: string;
  skiId: string;
  skiName: string;
  timestamp: string;
  /** ISO time the run was saved (runs saved before this field existed don't have it). */
  recordedAt?: string;
  peakMph: number;
  zeroTo60Sec: number | null;
  zeroTo75Sec: number | null;
  zeroTo80Sec?: number | null;
  distanceMiles: number;
  durationSec?: number;
  avgAccuracyM?: number | null;
  /** True only for runs measured by the phone's GPS (never for simulated pulls). */
  verifiedGps?: boolean;
  backgroundRecorded?: boolean;
  samples: number[];
  track?: Array<{ lat: number; lon: number; mph: number; t: number }>;
  note: string;
}

export interface DealerQuickItem {
  variantId: string;
  handle: string;
  sku: string;
  title: string;
  msrp: number;
  tags: string[];
  quantity: number;
}

export interface NotificationTopics {
  ecuReturn: boolean;
  backInStock: boolean;
  raceContingency: boolean;
  dealerBulletins: boolean;
}

export type AccountSectionKey = 'garage' | 'ecu' | 'rewards' | 'dealer' | 'profile';

export interface AccountSectionIntent {
  section: AccountSectionKey;
  nonce: number;
}

export interface BuildListItem {
  handle: string;
  variantId: string;
  title: string;
  vendor: string;
  sku: string;
  price: number;
  imageUrl: string | null;
  tags: string[];
  addedFrom?: string;
}

export interface ReflashSpecSubmission {
  id: string;
  submittedAt: string;
  orderNumber: string;
  fullName: string;
  email: string;
  phone: string;
  skiYear: string;
  make: string;
  hullModel: string;
  fuelOctane: string;
  waterConditions: string;
  mods: string[];
  notes: string;
}

/**
 * A 4-digit ECU code the rider typed in themselves (from their Dean Strong receipt or ECU label).
 * The tune specs behind the code stay with the Winter Park shop; the app only keeps the code.
 */
export interface SavedEcuCode {
  code: string;
  note: string;
  skiLabel: string;
  savedAt: string;
}

export interface ShopFilterIntent {
  category: string;
  vendor?: string;
  title?: string;
  query: string;
  exactFitOnly?: boolean;
  nonce: number;
}

export type ToastTone = 'success' | 'error' | 'info';

/** How a rider's ECU reaches the Winter Park bench for a Dean's Team ECU service. */
export type EcuHandOff = 'mail-in' | 'drop-off';

interface PersistedData {
  skis: GarageSki[];
  activeSkiId: string;
  /** Set once the first-launch "add your ski" sheet has been shown. */
  skiPromptSeen: boolean;
  filterByActiveSki: boolean;
  gpsRuns: GpsRunRecord[];
  cartId: string | null;
  dealerEnabled: boolean;
  dealerShopName: string;
  dealerEmail: string;
  dealerPoNumber: string;
  dealerQuickOrder: DealerQuickItem[];
  rewardsEmail: string;
  pushTopics: NotificationTopics;
  ecuCodes: SavedEcuCode[];
  activeEcuCode: string;
  customRequests: CustomPackageRequest[];
  buildList: BuildListItem[];
  reflashSubmissions: ReflashSpecSubmission[];
  riderProfile: RiderProfileInfo;
  clubPosts: ClubPost[];
  boardThreads: BoardThread[];
  /** Posts this rider reported or hid (Apple Guideline 1.2 UGC safety). */
  hiddenPostIds: string[];
  /** Rider handles this user blocked — their posts/threads are filtered out. */
  blockedHandles: string[];
  clubRulesAccepted: boolean;
}

export const APP_STORAGE_KEY = 'deanstrong_official_app_v4';
/** Keys used by earlier builds; removed when the rider erases local data. */
const LEGACY_STORAGE_KEYS = ['deanstrong_app_state_v1'];

const DEFAULT_PERSISTED: PersistedData = {
  skis: [],
  activeSkiId: '',
  skiPromptSeen: false,
  filterByActiveSki: false,
  gpsRuns: [],
  cartId: null,
  dealerEnabled: false,
  dealerShopName: '',
  dealerEmail: '',
  dealerPoNumber: '',
  dealerQuickOrder: [],
  rewardsEmail: '',
  pushTopics: {
    ecuReturn: true,
    backInStock: true,
    raceContingency: true,
    dealerBulletins: false,
  },
  ecuCodes: [],
  activeEcuCode: '',
  customRequests: [],
  buildList: [],
  reflashSubmissions: [],
  riderProfile: EMPTY_RIDER_PROFILE,
  clubPosts: [],
  hiddenPostIds: [],
  blockedHandles: [],
  clubRulesAccepted: false,
  boardThreads: [],
};

/*
 * Earlier builds pre-filled every install with demo data: two skis, a GPS run, five ECU
 * spec sheets, a rider profile, club posts and board threads. These are the ids and values
 * of that demo data, so it can be stripped from phones that already saved it. Anything
 * the rider created keeps its own generated id and is left alone.
 */
const DEMO_SKI_IDS = new Set(['ski-default-1', 'ski-default-2']);
const DEMO_RUN_IDS = new Set(['run-seed-1']);
const DEMO_POST_IDS = new Set(['post-1', 'post-2', 'post-3']);
const DEMO_THREAD_IDS = new Set(['th-1', 'th-2', 'th-3']);
const DEMO_ECU_LABELS: Record<string, string> = {
  '4821': 'GP1800R SVHO · Level 5 Championship Map',
  '7104': 'GP1800R SVHO · Stage 2 Lake Cruiser Map',
  '3190': 'Sea-Doo RXP-X 325 · Bench Unlock & Stage 2',
  '5512': 'Yamaha FX SVHO · Stage 3 Offshore Map',
  '6040': 'Yamaha VX / FX HO · NA Performance Map',
};
const DEMO_PROFILE_VALUES: Partial<Record<keyof RiderProfileInfo, string>> = {
  handle: '@lakemaverick',
  displayName: 'Winter Park Rider',
  homeLake: 'Lake Conway · Orlando, FL',
  bio: 'Chasing 90 MPH on pump gas. Yamaha GP1800R SVHO + Sea-Doo RXP-X 325.',
  primarySki: '2024 Yamaha GP1800R SVHO',
  badge: 'DEAN STRONG TEAM',
};
const DEMO_PO_NUMBER = 'PO-2026-01';

function arrayOr<T>(value: unknown, fallback: T[]): T[] {
  return Array.isArray(value) ? (value as T[]) : fallback;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/** Converts spec sheets saved by earlier builds into plain saved codes, dropping the demo ones. */
function migrateLegacyEcuFlashes(raw: unknown): SavedEcuCode[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedEcuCode[] = [];
  for (const rec of raw) {
    if (!rec || typeof rec !== 'object') continue;
    const code = stringOr((rec as { code?: unknown }).code, '').replace(/\D/g, '').slice(0, 4);
    const label = stringOr((rec as { label?: unknown }).label, '');
    if (code.length !== 4) continue;
    if (DEMO_ECU_LABELS[code] && DEMO_ECU_LABELS[code] === label) continue;
    if (out.some((c) => c.code === code)) continue;
    out.push({
      code,
      note: label,
      skiLabel: stringOr((rec as { hullModel?: unknown }).hullModel, ''),
      savedAt: '',
    });
  }
  return out;
}

/** Validates stored JSON and removes the demo data that earlier builds seeded. */
function sanitizePersisted(parsed: Record<string, unknown>): PersistedData {
  const base = DEFAULT_PERSISTED;

  const skis = arrayOr<GarageSki>(parsed.skis, []).filter(
    (s) => s && typeof s.id === 'string' && !DEMO_SKI_IDS.has(s.id)
  );
  const gpsRuns = arrayOr<GpsRunRecord>(parsed.gpsRuns, []).filter(
    (r) => r && typeof r.id === 'string' && !DEMO_RUN_IDS.has(r.id)
  );
  const clubPosts = arrayOr<ClubPost>(parsed.clubPosts, []).filter(
    (p) => p && typeof p.id === 'string' && !DEMO_POST_IDS.has(p.id)
  );
  const boardThreads = arrayOr<BoardThread>(parsed.boardThreads, []).filter(
    (t) => t && typeof t.id === 'string' && !DEMO_THREAD_IDS.has(t.id)
  );
  const hiddenPostIds = arrayOr<string>(parsed.hiddenPostIds, []).filter(
    (id) => typeof id === 'string' && !DEMO_POST_IDS.has(id)
  );

  const ecuCodes = Array.isArray(parsed.ecuCodes)
    ? arrayOr<SavedEcuCode>(parsed.ecuCodes, []).filter(
        (c) => c && typeof c.code === 'string' && /^\d{4}$/.test(c.code)
      )
    : migrateLegacyEcuFlashes(parsed.ecuFlashes);

  const storedProfile =
    parsed.riderProfile && typeof parsed.riderProfile === 'object'
      ? (parsed.riderProfile as Partial<RiderProfileInfo>)
      : {};
  const riderProfile: RiderProfileInfo = { ...EMPTY_RIDER_PROFILE };
  (Object.keys(EMPTY_RIDER_PROFILE) as Array<keyof RiderProfileInfo>).forEach((key) => {
    if (key === 'verifiedPeakMph') return; // derived from saved GPS runs instead
    const value = storedProfile[key];
    if (typeof value === 'string' && value !== DEMO_PROFILE_VALUES[key]) {
      (riderProfile[key] as string) = value;
    }
  });

  const activeSkiId = skis.some((s) => s.id === parsed.activeSkiId)
    ? (parsed.activeSkiId as string)
    : (skis[0]?.id ?? '');
  const activeEcuCode = ecuCodes.some((c) => c.code === parsed.activeEcuCode)
    ? (parsed.activeEcuCode as string)
    : (ecuCodes[0]?.code ?? '');
  const dealerPoNumber = stringOr(parsed.dealerPoNumber, '');

  return {
    skis,
    activeSkiId,
    // Riders who already had a ski saved never need the first-launch prompt.
    skiPromptSeen: Boolean(parsed.skiPromptSeen) || skis.length > 0,
    filterByActiveSki: Boolean(parsed.filterByActiveSki) && skis.length > 0,
    gpsRuns,
    cartId: typeof parsed.cartId === 'string' ? parsed.cartId : null,
    dealerEnabled: Boolean(parsed.dealerEnabled),
    dealerShopName: stringOr(parsed.dealerShopName, ''),
    dealerEmail: stringOr(parsed.dealerEmail, ''),
    dealerPoNumber: dealerPoNumber === DEMO_PO_NUMBER ? '' : dealerPoNumber,
    dealerQuickOrder: arrayOr<DealerQuickItem>(parsed.dealerQuickOrder, []),
    rewardsEmail: stringOr(parsed.rewardsEmail, ''),
    pushTopics: {
      ...base.pushTopics,
      ...(parsed.pushTopics && typeof parsed.pushTopics === 'object'
        ? (parsed.pushTopics as Partial<NotificationTopics>)
        : {}),
    },
    ecuCodes,
    activeEcuCode,
    customRequests: arrayOr<CustomPackageRequest>(parsed.customRequests, []),
    buildList: arrayOr<BuildListItem>(parsed.buildList, []),
    reflashSubmissions: arrayOr<ReflashSpecSubmission>(parsed.reflashSubmissions, []),
    riderProfile,
    clubPosts,
    boardThreads,
    hiddenPostIds,
    blockedHandles: arrayOr<string>(parsed.blockedHandles, []),
    clubRulesAccepted: Boolean(parsed.clubRulesAccepted),
  };
}

export function platformForSki(ski: Pick<GarageSki, 'platformId'> | null | undefined) {
  if (!ski) return null;
  return PWC_PLATFORMS.find((p) => p.id === ski.platformId) || null;
}

/** "2024 Shop Race GP1800R" — year and nickname, whichever the rider filled in. */
export function skiLabel(ski: Pick<GarageSki, 'year' | 'nickname'> | null | undefined): string {
  if (!ski) return '';
  return [ski.year, ski.nickname].filter((s) => s && s.trim()).join(' ').trim();
}

function cartErrorMessage(err: unknown): string {
  if (err instanceof ShopifyUserError) return err.message;
  if (err instanceof StoreUnreachableError) {
    return "Couldn't reach the store. Check your connection and try again.";
  }
  return "The store couldn't update your cart. Please try again.";
}

interface AppStateContextValue {
  hydrated: boolean;
  skis: GarageSki[];
  /** The ski the rider picked, or null until they add one. */
  activeSki: GarageSki | null;
  /** Platform of the active ski, or null when no ski is saved. */
  activePlatform: PwcPlatformSpec | null;
  skiPromptSeen: boolean;
  markSkiPromptSeen: () => void;
  filterByActiveSki: boolean;
  setFilterByActiveSki: (val: boolean) => void;
  setActiveSkiId: (id: string) => void;
  addSki: (input: Omit<GarageSki, 'id' | 'lastServiceHours'>) => void;
  removeSki: (skiId: string) => void;
  adjustSkiHours: (skiId: string, delta: number) => void;
  markServiceDone: (skiId: string, key: keyof GarageSki['lastServiceHours']) => void;
  gpsRuns: GpsRunRecord[];
  saveGpsRun: (run: Omit<GpsRunRecord, 'id'>) => GpsRunRecord;
  deleteGpsRun: (runId: string) => void;
  cart: ShopifyCart | null;
  cartBusy: boolean;
  /** Resolves true once Shopify confirms the line was added. */
  addProductToCart: (
    product: ProductSummary,
    variantId?: string,
    quantity?: number,
    /** ECU services only: how the rider's ECU will reach the bench (added as an order note). */
    ecuHandOff?: EcuHandOff
  ) => Promise<boolean>;
  /** Resolves true once Shopify confirms the lines were added. */
  addLinesToCart: (lines: CartLineInputPayload[], note?: string) => Promise<boolean>;
  setCartLineQty: (lineId: string, qty: number) => Promise<void>;
  removeCartLine: (lineId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  openShopifyCheckout: () => Promise<void>;
  shopIntent: ShopFilterIntent;
  requestShopFilter: (opts: {
    category?: string;
    vendor?: string;
    title?: string;
    query?: string;
    exactFitOnly?: boolean;
  }) => void;
  garageIntent: GarageSubTabIntent;
  requestGarageSubTab: (subTab: GarageSubTabKey) => void;
  accountIntent: AccountSectionIntent;
  requestAccountSection: (section: AccountSectionKey) => void;
  buildList: BuildListItem[];
  toggleBuildListItem: (item: BuildListItem) => void;
  removeBuildListItem: (handle: string) => void;
  clearBuildList: () => void;
  addBuildListToCart: () => Promise<void>;
  reflashSubmissions: ReflashSpecSubmission[];
  saveReflashSpecSheet: (
    form: Omit<ReflashSpecSubmission, 'id' | 'submittedAt'>
  ) => ReflashSpecSubmission;
  prefillCustomQuote: string | null;
  setPrefillCustomQuote: (text: string | null) => void;
  dealerEnabled: boolean;
  dealerShopName: string;
  dealerEmail: string;
  dealerPoNumber: string;
  dealerQuickOrder: DealerQuickItem[];
  setDealerEnabled: (enabled: boolean) => void;
  updateDealerProfile: (shopName: string, email: string, poNumber: string) => void;
  addDealerQuickItem: (product: ProductSummary, qty?: number) => void;
  updateDealerQuickQty: (variantId: string, delta: number) => void;
  clearDealerQuickOrder: () => void;
  pushDealerQuickOrderToCart: () => Promise<boolean>;
  rewardsEmail: string;
  pushTopics: NotificationTopics;
  setRewardsEmail: (email: string) => void;
  togglePushTopic: (topic: keyof NotificationTopics) => void;
  // ECU codes the rider saved
  ecuCodes: SavedEcuCode[];
  activeEcuCode: string;
  setActiveEcuCode: (code: string) => void;
  saveEcuCode: (code: string, note: string) => { ok: boolean; message: string };
  removeEcuCode: (code: string) => void;
  // Custom package requests (drafted here, sent by the rider's email app)
  customRequests: CustomPackageRequest[];
  saveCustomPackageRequest: (
    req: Omit<CustomPackageRequest, 'id' | 'createdAt' | 'status'>
  ) => CustomPackageRequest;
  /** Records how a saved request left the phone (the app can't see whether it was sent). */
  markCustomPackageEmailed: (id: string, via?: 'email' | 'shared') => void;
  // Rider profile + Club
  riderProfile: RiderProfileInfo;
  updateRiderProfile: (patch: Partial<RiderProfileInfo>) => void;
  clubPosts: ClubPost[];
  addClubPost: (
    post: Omit<ClubPost, 'id' | 'timestamp' | 'likes' | 'likedByMe' | 'comments'>
  ) => void;
  toggleLikePost: (postId: string) => void;
  addCommentToPost: (postId: string, text: string) => void;
  boardThreads: BoardThread[];
  addBoardThread: (
    thread: Omit<BoardThread, 'id' | 'timestamp' | 'replies'>
  ) => void;
  addBoardReply: (threadId: string, text: string) => void;
  // Community safety (report / block / delete)
  hiddenPostIds: string[];
  blockedHandles: string[];
  clubRulesAccepted: boolean;
  acceptClubRules: () => void;
  reportClubPost: (postId: string, reason: string) => void;
  hideClubPost: (postId: string) => void;
  deleteClubPost: (postId: string) => void;
  blockRider: (handle: string) => void;
  unblockRider: (handle: string) => void;
  /** Stops any GPS recording, deletes everything this app stored on the phone and resets state. */
  eraseLocalData: () => Promise<void>;
  // Toast
  toastMessage: string | null;
  toastTone: ToastTone;
  showToast: (msg: string, tone?: ToastTone) => void;
  dismissToast: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedData>(DEFAULT_PERSISTED);
  const [hydrated, setHydrated] = useState(false);
  const [cart, setCart] = useState<ShopifyCart | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<ToastTone>('success');
  const [prefillCustomQuote, setPrefillCustomQuote] = useState<string | null>(null);
  const [shopIntent, setShopIntent] = useState<ShopFilterIntent>({
    category: 'all',
    vendor: undefined,
    title: undefined,
    query: '',
    exactFitOnly: false,
    nonce: 0,
  });
  const [garageIntent, setGarageIntent] = useState<GarageSubTabIntent>({
    subTab: 'maintenance',
    nonce: 0,
  });
  const [accountIntent, setAccountIntent] = useState<AccountSectionIntent>({
    section: 'garage',
    nonce: 0,
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Set by eraseLocalData so the reset state isn't immediately written back to storage. */
  const skipNextSaveRef = useRef(false);

  const showToast = useCallback((msg: string, tone: ToastTone = 'success') => {
    setToastMessage(msg);
    setToastTone(tone);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(
      () => {
        setToastMessage(null);
      },
      tone === 'error' ? 4500 : 2800
    );
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(null);
  }, []);

  const persist = useCallback((updater: (prev: PersistedData) => PersistedData) => {
    setState(updater);
  }, []);

  // Save after every change, but only once the stored data has been loaded,
  // so an early write can never overwrite what the rider saved last time.
  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    AsyncStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  useEffect(() => {
    let alive = true;
    (async () => {
      let cartId: string | null = null;
      try {
        const raw = await AsyncStorage.getItem(APP_STORAGE_KEY);
        if (raw && alive) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            const clean = sanitizePersisted(parsed as Record<string, unknown>);
            cartId = clean.cartId;
            setState(clean);
          }
        }
      } catch {
        // Ignore corrupt local state and start fresh.
      } finally {
        if (alive) setHydrated(true);
      }
      if (cartId && alive) {
        try {
          const loaded = await fetchCart(cartId);
          if (!alive) return;
          if (loaded) {
            setCart(loaded);
          } else {
            // The cart was checked out or expired on Shopify.
            setState((prev) => ({ ...prev, cartId: null }));
          }
        } catch {
          // Offline: keep the cart id and try again when the app returns to the foreground.
        }
      }
    })();
    return () => {
      alive = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const currentCartId = cart?.id ?? state.cartId;

  // Cart changes run one at a time, and each reads the newest cart id from this ref, so two
  // quick adds can't each create their own cart (the second would replace the first).
  const cartIdRef = useRef<string | null>(currentCartId ?? null);
  useEffect(() => {
    cartIdRef.current = currentCartId ?? null;
  }, [currentCartId]);
  const cartQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const cartOpsPendingRef = useRef(0);
  const runCartOp = useCallback(<T,>(op: () => Promise<T>): Promise<T> => {
    cartOpsPendingRef.current += 1;
    setCartBusy(true);
    const run = cartQueueRef.current.then(op, op);
    cartQueueRef.current = run.catch(() => undefined);
    return run.finally(() => {
      cartOpsPendingRef.current -= 1;
      if (cartOpsPendingRef.current === 0) setCartBusy(false);
    });
  }, []);

  const refreshCart = useCallback(async () => {
    if (!currentCartId) return;
    try {
      const fresh = await fetchCart(currentCartId);
      if (fresh) {
        setCart(fresh);
      } else {
        cartIdRef.current = null;
        setCart(null);
        persist((prev) => ({ ...prev, cartId: null }));
      }
    } catch {
      // Offline: keep showing the last known cart.
    }
  }, [currentCartId, persist]);

  // Pick up changes made outside the app (for example a completed checkout) when it returns
  // to the foreground.
  useEffect(() => {
    if (!hydrated) return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshCart();
    });
    return () => sub.remove();
  }, [hydrated, refreshCart]);

  const activeSki = state.skis.find((s) => s.id === state.activeSkiId) || state.skis[0] || null;
  const activePlatform = platformForSki(activeSki);

  const verifiedPeakMph = state.gpsRuns.reduce(
    (best, r) => (r.verifiedGps && r.peakMph > best ? r.peakMph : best),
    0
  );

  const markSkiPromptSeen = useCallback(
    () => persist((prev) => (prev.skiPromptSeen ? prev : { ...prev, skiPromptSeen: true })),
    [persist]
  );

  const setActiveSkiId = useCallback(
    (id: string) => persist((prev) => ({ ...prev, activeSkiId: id })),
    [persist]
  );

  const setFilterByActiveSki = useCallback(
    (val: boolean) => persist((prev) => ({ ...prev, filterByActiveSki: val })),
    [persist]
  );

  const addSki = useCallback(
    (input: Omit<GarageSki, 'id' | 'lastServiceHours'>) => {
      const newSki: GarageSki = {
        ...input,
        id: 'ski-' + Date.now(),
        lastServiceHours: {
          oil: input.engineHours,
          plugs: input.engineHours,
          pump: input.engineHours,
          supercharger: input.engineHours,
        },
      };
      persist((prev) => ({
        ...prev,
        skis: [newSki, ...prev.skis],
        activeSkiId: newSki.id,
        skiPromptSeen: true,
      }));
      showToast(`Added ${skiLabel(newSki) || 'your ski'} to your garage`);
    },
    [persist, showToast]
  );

  const removeSki = useCallback(
    (skiId: string) => {
      persist((prev) => {
        const nextSkis = prev.skis.filter((s) => s.id !== skiId);
        const nextActive =
          prev.activeSkiId === skiId || !nextSkis.some((s) => s.id === prev.activeSkiId)
            ? (nextSkis[0]?.id ?? '')
            : prev.activeSkiId;
        return {
          ...prev,
          skis: nextSkis,
          activeSkiId: nextActive,
          filterByActiveSki: nextSkis.length > 0 ? prev.filterByActiveSki : false,
        };
      });
    },
    [persist]
  );

  const adjustSkiHours = useCallback(
    (skiId: string, delta: number) => {
      persist((prev) => ({
        ...prev,
        skis: prev.skis.map((s) =>
          s.id === skiId
            ? { ...s, engineHours: Math.max(0, Number((s.engineHours + delta).toFixed(1))) }
            : s
        ),
      }));
    },
    [persist]
  );

  const markServiceDone = useCallback(
    (skiId: string, key: keyof GarageSki['lastServiceHours']) => {
      persist((prev) => ({
        ...prev,
        skis: prev.skis.map((s) =>
          s.id === skiId
            ? {
                ...s,
                lastServiceHours: { ...s.lastServiceHours, [key]: s.engineHours },
              }
            : s
        ),
      }));
    },
    [persist]
  );

  const saveGpsRun = useCallback(
    (run: Omit<GpsRunRecord, 'id'>): GpsRunRecord => {
      const rec: GpsRunRecord = { ...run, id: 'run-' + Date.now() };
      persist((prev) => ({
        ...prev,
        gpsRuns: [rec, ...prev.gpsRuns].slice(0, 25),
      }));
      return rec;
    },
    [persist]
  );

  const deleteGpsRun = useCallback(
    (runId: string) => {
      persist((prev) => ({
        ...prev,
        gpsRuns: prev.gpsRuns.filter((r) => r.id !== runId),
      }));
      showToast('GPS run removed');
    },
    [persist, showToast]
  );

  const applyCartResult = useCallback(
    (result: CartMutationResult) => {
      cartIdRef.current = result.cart.id;
      setCart(result.cart);
      persist((prev) => (prev.cartId === result.cart.id ? prev : { ...prev, cartId: result.cart.id }));
    },
    [persist]
  );

  const addLinesToCart = useCallback(
    async (lines: CartLineInputPayload[], note = ''): Promise<boolean> => {
      if (!lines.length) return false;
      return runCartOp(async () => {
        try {
          const cartIdNow = cartIdRef.current;
          let result: CartMutationResult;
          if (cartIdNow) {
            try {
              result = await addCartLines(cartIdNow, lines);
            } catch (err) {
              // Start a new cart only when the old one no longer exists on Shopify (it was
              // checked out or expired). Any other failure is reported, not papered over.
              const existing = await fetchCart(cartIdNow);
              if (existing) throw err;
              result = await createCart(lines, note);
            }
          } else {
            result = await createCart(lines, note);
          }
          applyCartResult(result);
          if (result.warnings.length) {
            // Shopify added what it could (for example, limited stock) and said why.
            showToast(result.warnings[0], 'info');
          } else {
            const ecuNote = lines
              .flatMap((l) => l.attributes ?? [])
              .find((a) => a.key === 'ECU Service')?.value;
            showToast(
              lines.length > 1
                ? `Added ${lines.length} parts to your cart`
                : ecuNote?.startsWith('Mailing')
                  ? 'Added to cart. After checkout, mail your ECU to the Winter Park bench.'
                  : ecuNote
                    ? `Added to cart. Call ${SHOP_CONFIG.phoneDisplay} to set up your drop-off.`
                    : 'Added to cart'
            );
          }
          if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          }
          return true;
        } catch (err) {
          showToast(cartErrorMessage(err), 'error');
          return false;
        }
      });
    },
    [runCartOp, applyCartResult, showToast]
  );

  const addProductToCart = useCallback(
    async (
      product: ProductSummary,
      variantId?: string,
      quantity = 1,
      ecuHandOff?: EcuHandOff
    ): Promise<boolean> => {
      const targetVar = variantId || product.primaryVariantId;
      if (!targetVar) {
        showToast('This part is sold out online. Call the shop to order it.', 'error');
        return false;
      }
      // A note for the bench on how the rider's ECU will arrive (ECU services only).
      const attributes = ecuHandOff
        ? [
            {
              key: 'ECU Service',
              value:
                ecuHandOff === 'drop-off'
                  ? 'Dropping my ECU off in Winter Park'
                  : 'Mailing my ECU to the Winter Park bench',
            },
          ]
        : undefined;
      return addLinesToCart([
        { merchandiseId: targetVar, quantity, ...(attributes ? { attributes } : {}) },
      ]);
    },
    [addLinesToCart, showToast]
  );

  const setCartLineQty = useCallback(
    (lineId: string, qty: number) =>
      runCartOp(async () => {
        const cartId = cartIdRef.current;
        if (!cartId) return;
        try {
          const result =
            qty <= 0
              ? await removeCartLines(cartId, [lineId])
              : await updateCartLineQty(cartId, lineId, qty);
          applyCartResult(result);
          if (result.warnings.length) showToast(result.warnings[0], 'info');
        } catch (err) {
          showToast(cartErrorMessage(err), 'error');
        }
      }),
    [runCartOp, applyCartResult, showToast]
  );

  const removeCartLine = useCallback(
    (lineId: string) =>
      runCartOp(async () => {
        const cartId = cartIdRef.current;
        if (!cartId) return;
        try {
          const result = await removeCartLines(cartId, [lineId]);
          applyCartResult(result);
        } catch (err) {
          showToast(cartErrorMessage(err), 'error');
        }
      }),
    [runCartOp, applyCartResult, showToast]
  );

  const openShopifyCheckout = useCallback(async () => {
    if (!cart?.checkoutUrl) {
      showToast('Your cart is empty.', 'info');
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(cart.checkoutUrl);
    } finally {
      // On iOS this runs when the checkout sheet closes; Android refreshes on return to the app.
      refreshCart();
    }
  }, [cart?.checkoutUrl, refreshCart, showToast]);

  const requestShopFilter = useCallback(
    (opts: {
      category?: string;
      vendor?: string;
      title?: string;
      query?: string;
      exactFitOnly?: boolean;
    }) => {
      if (typeof opts.exactFitOnly === 'boolean') {
        persist((prev) => ({ ...prev, filterByActiveSki: Boolean(opts.exactFitOnly) }));
      }
      setShopIntent((prev) => ({
        category: opts.category ?? 'all',
        vendor: opts.vendor,
        title: opts.title,
        query: opts.query ?? '',
        exactFitOnly: opts.exactFitOnly,
        nonce: prev.nonce + 1,
      }));
    },
    [persist]
  );

  const requestGarageSubTab = useCallback((subTab: GarageSubTabKey) => {
    setGarageIntent((prev) => ({ subTab, nonce: prev.nonce + 1 }));
    if (subTab === 'ecu') {
      setAccountIntent((prev) => ({ section: 'ecu', nonce: prev.nonce + 1 }));
    } else if (subTab === 'maintenance') {
      setAccountIntent((prev) => ({ section: 'garage', nonce: prev.nonce + 1 }));
    }
  }, []);

  const requestAccountSection = useCallback((section: AccountSectionKey) => {
    setAccountIntent((prev) => ({ section, nonce: prev.nonce + 1 }));
  }, []);

  const toggleBuildListItem = useCallback(
    (item: BuildListItem) => {
      const exists = state.buildList.some((b) => b.handle === item.handle);
      persist((prev) => ({
        ...prev,
        buildList: exists
          ? prev.buildList.filter((b) => b.handle !== item.handle)
          : [item, ...prev.buildList.filter((b) => b.handle !== item.handle)],
      }));
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      showToast(exists ? 'Removed from My Build List' : 'Saved to My Build List');
    },
    [persist, showToast, state.buildList]
  );

  const removeBuildListItem = useCallback(
    (handle: string) => {
      persist((prev) => ({
        ...prev,
        buildList: prev.buildList.filter((b) => b.handle !== handle),
      }));
      showToast('Removed from Build List');
    },
    [persist, showToast]
  );

  const clearBuildList = useCallback(() => {
    persist((prev) => ({ ...prev, buildList: [] }));
    showToast('Build List cleared');
  }, [persist, showToast]);

  const addBuildListToCart = useCallback(async () => {
    const items = state.buildList.filter((b) => b.variantId);
    const skipped = state.buildList.length - items.length;
    if (!items.length) {
      showToast('Open each part and choose its options, then add it to your cart.', 'info');
      return;
    }
    const ok = await addLinesToCart(
      items.map((b) => ({
        merchandiseId: b.variantId,
        quantity: 1,
        attributes: [{ key: 'Source', value: 'Dean Strong Build List' }],
      })),
      `Dean Strong Build List (${items.length} part${items.length === 1 ? '' : 's'})`
    );
    if (ok && skipped > 0) {
      showToast(
        `Added ${items.length} part${items.length === 1 ? '' : 's'}. ${skipped} more need${
          skipped === 1 ? 's' : ''
        } an option chosen on the part page.`,
        'info'
      );
    }
  }, [state.buildList, addLinesToCart, showToast]);

  const saveReflashSpecSheet = useCallback(
    (form: Omit<ReflashSpecSubmission, 'id' | 'submittedAt'>): ReflashSpecSubmission => {
      const rec: ReflashSpecSubmission = {
        ...form,
        id: 'ECU-' + Date.now().toString().slice(-6),
        submittedAt: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
      };
      persist((prev) => ({
        ...prev,
        reflashSubmissions: [rec, ...prev.reflashSubmissions].slice(0, 20),
      }));
      return rec;
    },
    [persist]
  );

  const setDealerEnabled = useCallback(
    (enabled: boolean) => persist((prev) => ({ ...prev, dealerEnabled: enabled })),
    [persist]
  );

  const updateDealerProfile = useCallback(
    (shopName: string, email: string, poNumber: string) =>
      persist((prev) => ({
        ...prev,
        dealerShopName: shopName,
        dealerEmail: email,
        dealerPoNumber: poNumber,
      })),
    [persist]
  );

  const addDealerQuickItem = useCallback(
    (product: ProductSummary, qty = 1) => {
      const vId = product.primaryVariantId;
      if (!vId) {
        showToast('This part is sold out online. Call the shop to order it.', 'error');
        return;
      }
      persist((prev) => {
        const existing = prev.dealerQuickOrder.find((x) => x.variantId === vId);
        if (existing) {
          return {
            ...prev,
            dealerQuickOrder: prev.dealerQuickOrder.map((x) =>
              x.variantId === vId ? { ...x, quantity: x.quantity + qty } : x
            ),
          };
        }
        return {
          ...prev,
          dealerQuickOrder: [
            {
              variantId: vId,
              handle: product.handle,
              sku: product.primarySku || product.handle.toUpperCase(),
              title: product.title,
              msrp: product.price,
              tags: product.tags,
              quantity: qty,
            },
            ...prev.dealerQuickOrder,
          ],
        };
      });
      showToast(`Added ${product.primarySku || product.title} to Dealer Quick-Order`);
    },
    [persist, showToast]
  );

  const updateDealerQuickQty = useCallback(
    (variantId: string, delta: number) => {
      persist((prev) => ({
        ...prev,
        dealerQuickOrder: prev.dealerQuickOrder
          .map((x) => (x.variantId === variantId ? { ...x, quantity: x.quantity + delta } : x))
          .filter((x) => x.quantity > 0),
      }));
    },
    [persist]
  );

  const clearDealerQuickOrder = useCallback(
    () => persist((prev) => ({ ...prev, dealerQuickOrder: [] })),
    [persist]
  );

  const pushDealerQuickOrderToCart = useCallback(async (): Promise<boolean> => {
    if (!state.dealerQuickOrder.length) return false;
    const lines = state.dealerQuickOrder.map((item) => ({
      merchandiseId: item.variantId,
      quantity: item.quantity,
    }));
    const note = [
      'DEALER APP QUICK ORDER',
      state.dealerShopName ? `Shop: ${state.dealerShopName}` : '',
      state.dealerEmail ? `Email: ${state.dealerEmail}` : '',
      state.dealerPoNumber ? `PO #: ${state.dealerPoNumber}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    return addLinesToCart(lines, note);
  }, [
    addLinesToCart,
    state.dealerQuickOrder,
    state.dealerShopName,
    state.dealerEmail,
    state.dealerPoNumber,
  ]);

  const setRewardsEmail = useCallback(
    (email: string) => persist((prev) => ({ ...prev, rewardsEmail: email })),
    [persist]
  );

  const togglePushTopic = useCallback(
    (topic: keyof NotificationTopics) =>
      persist((prev) => ({
        ...prev,
        pushTopics: { ...prev.pushTopics, [topic]: !prev.pushTopics[topic] },
      })),
    [persist]
  );

  const setActiveEcuCode = useCallback(
    (code: string) => persist((prev) => ({ ...prev, activeEcuCode: code })),
    [persist]
  );

  const saveEcuCode = useCallback(
    (rawCode: string, note: string): { ok: boolean; message: string } => {
      const code = rawCode.replace(/\D/g, '').slice(0, 4);
      if (code.length !== 4) {
        return { ok: false, message: 'Enter the 4-digit code from your Dean Strong receipt or ECU label.' };
      }
      const label = skiLabel(activeSki);
      const record: SavedEcuCode = {
        code,
        note: note.trim(),
        skiLabel: label,
        savedAt: new Date().toISOString(),
      };
      persist((prev) => ({
        ...prev,
        ecuCodes: [record, ...prev.ecuCodes.filter((c) => c.code !== code)],
        activeEcuCode: code,
      }));
      return { ok: true, message: `Saved ECU #${code} on this phone.` };
    },
    [activeSki, persist]
  );

  const removeEcuCode = useCallback(
    (code: string) =>
      persist((prev) => {
        const ecuCodes = prev.ecuCodes.filter((c) => c.code !== code);
        return {
          ...prev,
          ecuCodes,
          activeEcuCode:
            prev.activeEcuCode === code ? (ecuCodes[0]?.code ?? '') : prev.activeEcuCode,
        };
      }),
    [persist]
  );

  const saveCustomPackageRequest = useCallback(
    (req: Omit<CustomPackageRequest, 'id' | 'createdAt' | 'status'>): CustomPackageRequest => {
      const created: CustomPackageRequest = {
        ...req,
        id: 'pkg-' + Date.now(),
        createdAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        status: 'Draft saved on this phone · not sent',
      };
      persist((prev) => ({
        ...prev,
        customRequests: [created, ...prev.customRequests],
      }));
      return created;
    },
    [persist]
  );

  const markCustomPackageEmailed = useCallback(
    (id: string, via: 'email' | 'shared' = 'email') =>
      persist((prev) => ({
        ...prev,
        customRequests: prev.customRequests.map((r) =>
          r.id === id
            ? { ...r, status: via === 'email' ? 'Opened in your email app' : 'Shared from this phone' }
            : r
        ),
      })),
    [persist]
  );

  const updateRiderProfile = useCallback(
    (patch: Partial<RiderProfileInfo>) =>
      persist((prev) => ({
        ...prev,
        riderProfile: { ...prev.riderProfile, ...patch },
      })),
    [persist]
  );

  const addClubPost = useCallback(
    (post: Omit<ClubPost, 'id' | 'timestamp' | 'likes' | 'likedByMe' | 'comments'>) => {
      const nextPost: ClubPost = {
        ...post,
        id: 'post-' + Date.now(),
        timestamp: 'Just now',
        likes: 0,
        likedByMe: false,
        comments: [],
      };
      persist((prev) => ({
        ...prev,
        clubPosts: [nextPost, ...prev.clubPosts],
      }));
      showToast('Posted to the Rider Club');
    },
    [persist, showToast]
  );

  const acceptClubRules = useCallback(() => {
    persist((prev) => ({ ...prev, clubRulesAccepted: true }));
  }, [persist]);

  const hideClubPost = useCallback(
    (postId: string) => {
      persist((prev) => ({
        ...prev,
        hiddenPostIds: prev.hiddenPostIds.includes(postId)
          ? prev.hiddenPostIds
          : [...prev.hiddenPostIds, postId],
      }));
      showToast('Post hidden from your feed');
    },
    [persist, showToast]
  );

  const reportClubPost = useCallback(
    (postId: string, reason: string) => {
      persist((prev) => ({
        ...prev,
        hiddenPostIds: prev.hiddenPostIds.includes(postId)
          ? prev.hiddenPostIds
          : [...prev.hiddenPostIds, postId],
      }));
      // Reports are only hidden locally until the Club backend exists; the Club screen
      // offers to email the report to Dean Strong.
      showToast(`Hidden on this phone (${reason}).`, 'info');
    },
    [persist, showToast]
  );

  const deleteClubPost = useCallback(
    (postId: string) => {
      persist((prev) => ({
        ...prev,
        clubPosts: prev.clubPosts.filter((p) => p.id !== postId),
      }));
      showToast('Post deleted');
    },
    [persist, showToast]
  );

  const blockRider = useCallback(
    (handle: string) => {
      persist((prev) => ({
        ...prev,
        blockedHandles: prev.blockedHandles.includes(handle)
          ? prev.blockedHandles
          : [...prev.blockedHandles, handle],
      }));
      showToast(`Blocked ${handle}. You won't see their posts.`);
    },
    [persist, showToast]
  );

  const unblockRider = useCallback(
    (handle: string) => {
      persist((prev) => ({
        ...prev,
        blockedHandles: prev.blockedHandles.filter((h) => h !== handle),
      }));
      showToast(`Unblocked ${handle}`);
    },
    [persist, showToast]
  );

  const toggleLikePost = useCallback(
    (postId: string) => {
      persist((prev) => ({
        ...prev,
        clubPosts: prev.clubPosts.map((p) => {
          if (p.id !== postId) return p;
          const nextLiked = !p.likedByMe;
          return {
            ...p,
            likedByMe: nextLiked,
            likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
          };
        }),
      }));
    },
    [persist]
  );

  const addCommentToPost = useCallback(
    (postId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      persist((prev) => ({
        ...prev,
        clubPosts: prev.clubPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: 'c-' + Date.now(),
                    author: prev.riderProfile.displayName || 'Rider',
                    text: clean,
                    timestamp: 'Just now',
                  },
                ],
              }
            : p
        ),
      }));
    },
    [persist]
  );

  const addBoardThread = useCallback(
    (thread: Omit<BoardThread, 'id' | 'timestamp' | 'replies'>) => {
      const rec: BoardThread = {
        ...thread,
        id: 'th-' + Date.now(),
        timestamp: 'Just now',
        replies: [],
      };
      persist((prev) => ({
        ...prev,
        boardThreads: [rec, ...prev.boardThreads],
      }));
      showToast('Posted topic to the Rider Message Board');
    },
    [persist, showToast]
  );

  const addBoardReply = useCallback(
    (threadId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      persist((prev) => ({
        ...prev,
        boardThreads: prev.boardThreads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                replies: [
                  ...t.replies,
                  {
                    id: 'r-' + Date.now(),
                    author: prev.riderProfile.displayName || 'Rider',
                    text: clean,
                    timestamp: 'Just now',
                  },
                ],
              }
            : t
        ),
      }));
    },
    [persist]
  );

  const eraseLocalData = useCallback(async () => {
    await clearGpsLocalData();
    await AsyncStorage.multiRemove([APP_STORAGE_KEY, ...LEGACY_STORAGE_KEYS]);
    skipNextSaveRef.current = true;
    // A fresh object so the save effect always runs once (and skips this write).
    setState({ ...DEFAULT_PERSISTED });
    cartIdRef.current = null;
    setCart(null);
    setPrefillCustomQuote(null);
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        hydrated,
        skis: state.skis,
        activeSki,
        activePlatform,
        skiPromptSeen: state.skiPromptSeen,
        markSkiPromptSeen,
        filterByActiveSki: state.filterByActiveSki && Boolean(activePlatform),
        setFilterByActiveSki,
        setActiveSkiId,
        addSki,
        removeSki,
        adjustSkiHours,
        markServiceDone,
        gpsRuns: state.gpsRuns,
        saveGpsRun,
        deleteGpsRun,
        cart,
        cartBusy,
        addProductToCart,
        addLinesToCart,
        setCartLineQty,
        removeCartLine,
        refreshCart,
        openShopifyCheckout,
        shopIntent,
        requestShopFilter,
        garageIntent,
        requestGarageSubTab,
        accountIntent,
        requestAccountSection,
        buildList: state.buildList,
        toggleBuildListItem,
        removeBuildListItem,
        clearBuildList,
        addBuildListToCart,
        reflashSubmissions: state.reflashSubmissions,
        saveReflashSpecSheet,
        prefillCustomQuote,
        setPrefillCustomQuote,
        dealerEnabled: state.dealerEnabled,
        dealerShopName: state.dealerShopName,
        dealerEmail: state.dealerEmail,
        dealerPoNumber: state.dealerPoNumber,
        dealerQuickOrder: state.dealerQuickOrder,
        setDealerEnabled,
        updateDealerProfile,
        addDealerQuickItem,
        updateDealerQuickQty,
        clearDealerQuickOrder,
        pushDealerQuickOrderToCart,
        rewardsEmail: state.rewardsEmail,
        pushTopics: state.pushTopics,
        setRewardsEmail,
        togglePushTopic,
        ecuCodes: state.ecuCodes,
        activeEcuCode: state.activeEcuCode,
        setActiveEcuCode,
        saveEcuCode,
        removeEcuCode,
        customRequests: state.customRequests,
        saveCustomPackageRequest,
        markCustomPackageEmailed,
        riderProfile: { ...state.riderProfile, verifiedPeakMph },
        updateRiderProfile,
        clubPosts: state.clubPosts,
        addClubPost,
        toggleLikePost,
        addCommentToPost,
        boardThreads: state.boardThreads,
        addBoardThread,
        addBoardReply,
        hiddenPostIds: state.hiddenPostIds,
        blockedHandles: state.blockedHandles,
        clubRulesAccepted: state.clubRulesAccepted,
        acceptClubRules,
        reportClubPost,
        hideClubPost,
        deleteClubPost,
        blockRider,
        unblockRider,
        eraseLocalData,
        toastMessage,
        toastTone,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used inside AppStateProvider');
  }
  return ctx;
}

export function summarizeDealerOrder(items: DealerQuickItem[]) {
  return items.reduce(
    (acc, item) => {
      const calc = computeDealerNet(item.msrp, item.tags);
      acc.msrpTotal += calc.msrpPrice * item.quantity;
      acc.dealerTotal += calc.dealerPrice * item.quantity;
      acc.savings += calc.savings * item.quantity;
      return acc;
    },
    { msrpTotal: 0, dealerTotal: 0, savings: 0 }
  );
}
