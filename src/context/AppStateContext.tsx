import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import {
  addCartLines,
  CartLineInputPayload,
  createCart,
  fetchCart,
  ProductSummary,
  removeCartLines,
  ShopifyCart,
  updateCartLineQty,
} from '../lib/shopify';
import { PWC_PLATFORMS, PwcPlatformSpec } from '../lib/pwcData';
import { computeDealerNet } from '../lib/pricing';
import {
  BENCH_ECU_DIRECTORY,
  BoardThread,
  ClubPost,
  CustomPackageRequest,
  DEFAULT_RIDER_PROFILE,
  DEFAULT_USER_ECU_FLASHES,
  EcuReflashRecord,
  INITIAL_BOARD_THREADS,
  INITIAL_CLUB_POSTS,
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
  peakMph: number;
  zeroTo60Sec: number | null;
  zeroTo75Sec: number | null;
  zeroTo80Sec?: number | null;
  distanceMiles: number;
  durationSec?: number;
  avgAccuracyM?: number | null;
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

export interface ShopFilterIntent {
  category: string;
  vendor?: string;
  title?: string;
  query: string;
  exactFitOnly?: boolean;
  nonce: number;
}

interface PersistedData {
  skis: GarageSki[];
  activeSkiId: string;
  filterByActiveSki: boolean;
  gpsRuns: GpsRunRecord[];
  cartId: string | null;
  dealerEnabled: boolean;
  dealerShopName: string;
  dealerEmail: string;
  dealerPoNumber: string;
  dealerQuickOrder: DealerQuickItem[];
  rewardsEmail: string;
  pointsBalance: number;
  pushTopics: NotificationTopics;
  ecuFlashes: EcuReflashRecord[];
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

const STORAGE_KEY = 'deanstrong_official_app_v4';

const DEFAULT_PERSISTED: PersistedData = {
  skis: [
    {
      id: 'ski-default-1',
      nickname: 'Shop Race GP1800R SVHO',
      platformId: 'gp1800r-svho',
      year: '2024',
      engineHours: 48,
      ecuStage: 'Level 5 · ECU #4821',
      mods: ['Dean Strong ECU #4821', 'RIVA R4 SC Wheel', 'Power Filter Kit', 'Solas 13/18 Prop'],
      lastServiceHours: { oil: 25, plugs: 25, pump: 0, supercharger: 0 },
    },
    {
      id: 'ski-default-2',
      nickname: 'Weekend RXP-X 325',
      platformId: 'seadoo-325',
      year: '2025',
      engineHours: 23,
      ecuStage: 'Fizzle Cooler + Intake',
      mods: ['Fizzle 325 SuperCooler', 'Ribbon Delete IMUK'],
      lastServiceHours: { oil: 0, plugs: 0, pump: 0, supercharger: 0 },
    },
  ],
  activeSkiId: 'ski-default-1',
  filterByActiveSki: false,
  gpsRuns: [
    {
      id: 'run-seed-1',
      skiId: 'ski-default-1',
      skiName: 'Shop Race GP1800R SVHO',
      timestamp: 'Today · Mirror Glass',
      peakMph: 84.6,
      zeroTo60Sec: 3.1,
      zeroTo75Sec: 5.4,
      zeroTo80Sec: 7.2,
      durationSec: 26,
      distanceMiles: 0.48,
      samples: [0, 22, 46, 63, 74, 80, 83.2, 84.6, 84.1, 79],
      track: [
        { lat: 28.6001, lon: -81.3392, mph: 0, t: 1000 },
        { lat: 28.6005, lon: -81.3390, mph: 22, t: 2000 },
        { lat: 28.6011, lon: -81.3387, mph: 46, t: 3000 },
        { lat: 28.6019, lon: -81.3382, mph: 63, t: 4000 },
        { lat: 28.6028, lon: -81.3375, mph: 74, t: 5000 },
        { lat: 28.6038, lon: -81.3366, mph: 80, t: 6000 },
        { lat: 28.6048, lon: -81.3358, mph: 83.2, t: 7000 },
        { lat: 28.6057, lon: -81.3351, mph: 84.6, t: 8000 },
        { lat: 28.6064, lon: -81.3346, mph: 84.1, t: 9000 },
        { lat: 28.6069, lon: -81.3343, mph: 79, t: 10000 },
      ],
      note: '93 Octane · ECU #4821 · 9,300 RPM Level 5',
    },
  ],
  cartId: null,
  dealerEnabled: false,
  dealerShopName: '',
  dealerEmail: '',
  dealerPoNumber: 'PO-2026-01',
  dealerQuickOrder: [],
  rewardsEmail: '',
  pointsBalance: 2750,
  pushTopics: {
    ecuReturn: true,
    backInStock: true,
    raceContingency: true,
    dealerBulletins: false,
  },
  ecuFlashes: DEFAULT_USER_ECU_FLASHES,
  activeEcuCode: DEFAULT_USER_ECU_FLASHES[0].code,
  customRequests: [],
  buildList: [],
  reflashSubmissions: [],
  riderProfile: DEFAULT_RIDER_PROFILE,
  clubPosts: INITIAL_CLUB_POSTS,
  hiddenPostIds: [],
  blockedHandles: [],
  clubRulesAccepted: false,
  boardThreads: INITIAL_BOARD_THREADS,
};

interface AppStateContextValue {
  hydrated: boolean;
  skis: GarageSki[];
  activeSki: GarageSki;
  activePlatform: PwcPlatformSpec;
  filterByActiveSki: boolean;
  setFilterByActiveSki: (val: boolean) => void;
  setActiveSkiId: (id: string) => void;
  addSki: (input: Omit<GarageSki, 'id' | 'lastServiceHours'>) => void;
  removeSki: (skiId: string) => void;
  adjustSkiHours: (skiId: string, delta: number) => void;
  markServiceDone: (skiId: string, key: keyof GarageSki['lastServiceHours']) => void;
  gpsRuns: GpsRunRecord[];
  saveGpsRun: (run: Omit<GpsRunRecord, 'id'>) => void;
  deleteGpsRun: (runId: string) => void;
  cart: ShopifyCart | null;
  cartBusy: boolean;
  addProductToCart: (
    product: ProductSummary,
    variantId?: string,
    quantity?: number,
    fulfillmentMode?: 'ship' | 'bench'
  ) => Promise<void>;
  addLinesToCart: (lines: CartLineInputPayload[], note?: string) => Promise<void>;
  setCartLineQty: (lineId: string, qty: number) => Promise<void>;
  removeCartLine: (lineId: string) => Promise<void>;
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
  submitReflashSpecForm: (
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
  pushDealerQuickOrderToCart: () => Promise<void>;
  rewardsEmail: string;
  pointsBalance: number;
  pushTopics: NotificationTopics;
  setRewardsEmail: (email: string) => void;
  togglePushTopic: (topic: keyof NotificationTopics) => void;
  awardPoints: (delta: number) => void;
  // 4-Digit ECU Reflash Vault
  ecuFlashes: EcuReflashRecord[];
  activeEcuCode: string;
  setActiveEcuCode: (code: string) => void;
  linkEcuFlashByCode: (code: string) => { ok: boolean; message: string };
  saveBenchEcuFlash: (record: EcuReflashRecord) => void;
  // Custom Package Request
  customRequests: CustomPackageRequest[];
  submitCustomPackage: (
    req: Omit<CustomPackageRequest, 'id' | 'createdAt' | 'status'>
  ) => CustomPackageRequest;
  // Rider Club Social + Message Board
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
  // Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedData>(DEFAULT_PERSISTED);
  const [hydrated, setHydrated] = useState(false);
  const [cart, setCart] = useState<ShopifyCart | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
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

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(null);
  }, []);

  const persist = useCallback((updater: (prev: PersistedData) => PersistedData) => {
    setState((prev) => {
      const next = updater(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && alive) {
          const parsed = JSON.parse(raw);
          setState((prev) => ({
            ...prev,
            ...parsed,
            skis: Array.isArray(parsed.skis) && parsed.skis.length ? parsed.skis : prev.skis,
            ecuFlashes:
              Array.isArray(parsed.ecuFlashes) && parsed.ecuFlashes.length
                ? parsed.ecuFlashes
                : prev.ecuFlashes,
            clubPosts:
              Array.isArray(parsed.clubPosts) && parsed.clubPosts.length
                ? parsed.clubPosts
                : prev.clubPosts,
            boardThreads:
              Array.isArray(parsed.boardThreads) && parsed.boardThreads.length
                ? parsed.boardThreads
                : prev.boardThreads,
            buildList: Array.isArray(parsed.buildList) ? parsed.buildList : prev.buildList,
            reflashSubmissions: Array.isArray(parsed.reflashSubmissions)
              ? parsed.reflashSubmissions
              : prev.reflashSubmissions,
            riderProfile: { ...prev.riderProfile, ...(parsed.riderProfile || {}) },
            pushTopics: { ...prev.pushTopics, ...(parsed.pushTopics || {}) },
          }));
          if (parsed.cartId) {
            const loadedCart = await fetchCart(parsed.cartId);
            if (loadedCart && alive) setCart(loadedCart);
          }
        }
      } catch {
        // Ignore corrupt local state
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const activeSki =
    state.skis.find((s) => s.id === state.activeSkiId) || state.skis[0] || DEFAULT_PERSISTED.skis[0];
  const activePlatform =
    PWC_PLATFORMS.find((p) => p.id === activeSki.platformId) || PWC_PLATFORMS[0];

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
      }));
      showToast(`Added ${newSki.nickname} to Ski Garage`);
    },
    [persist, showToast]
  );

  const removeSki = useCallback(
    (skiId: string) => {
      persist((prev) => {
        if (prev.skis.length <= 1) return prev;
        const nextSkis = prev.skis.filter((s) => s.id !== skiId);
        const nextActive = prev.activeSkiId === skiId ? nextSkis[0].id : prev.activeSkiId;
        return { ...prev, skis: nextSkis, activeSkiId: nextActive };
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
    (run: Omit<GpsRunRecord, 'id'>) => {
      const rec: GpsRunRecord = { ...run, id: 'run-' + Date.now() };
      persist((prev) => ({
        ...prev,
        gpsRuns: [rec, ...prev.gpsRuns].slice(0, 25),
        riderProfile: {
          ...prev.riderProfile,
          verifiedPeakMph: Math.max(prev.riderProfile.verifiedPeakMph, rec.peakMph),
        },
      }));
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

  const addLinesToCart = useCallback(
    async (lines: CartLineInputPayload[], note = '') => {
      if (!lines.length) return;
      setCartBusy(true);
      try {
        let updated: ShopifyCart;
        if (cart?.id) {
          try {
            updated = await addCartLines(cart.id, lines);
          } catch {
            updated = await createCart(lines, note);
          }
        } else {
          updated = await createCart(lines, note);
        }
        setCart(updated);
        persist((prev) => ({ ...prev, cartId: updated.id }));
        const hasBench = lines.some((l) =>
          l.attributes?.some((a) => a.key === 'Fulfillment' && a.value.includes('Winter Park'))
        );
        showToast(
          lines.length > 1
            ? `Added ${lines.length} parts to live cart`
            : hasBench
              ? 'Added to cart · Winter Park Bench'
              : 'Added to live cart'
        );
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      } catch {
        showToast("Couldn't reach the store — check your connection and try again.");
      } finally {
        setCartBusy(false);
      }
    },
    [cart?.id, persist, showToast]
  );

  const addProductToCart = useCallback(
    async (
      product: ProductSummary,
      variantId?: string,
      quantity = 1,
      fulfillmentMode?: 'ship' | 'bench'
    ) => {
      const targetVar = variantId || product.primaryVariantId;
      if (!targetVar) return;
      const attributes = fulfillmentMode
        ? [
            {
              key: 'Fulfillment',
              value:
                fulfillmentMode === 'bench'
                  ? 'Winter Park Bench / Shop Pickup'
                  : 'Ship Direct (Winter Park, FL)',
            },
          ]
        : undefined;
      await addLinesToCart([
        { merchandiseId: targetVar, quantity, ...(attributes ? { attributes } : {}) },
      ]);
    },
    [addLinesToCart]
  );

  const setCartLineQty = useCallback(
    async (lineId: string, qty: number) => {
      if (!cart?.id) return;
      setCartBusy(true);
      try {
        const updated =
          qty <= 0
            ? await removeCartLines(cart.id, [lineId])
            : await updateCartLineQty(cart.id, lineId, qty);
        setCart(updated);
      } finally {
        setCartBusy(false);
      }
    },
    [cart?.id]
  );

  const removeCartLine = useCallback(
    async (lineId: string) => {
      if (!cart?.id) return;
      setCartBusy(true);
      try {
        const updated = await removeCartLines(cart.id, [lineId]);
        setCart(updated);
      } finally {
        setCartBusy(false);
      }
    },
    [cart?.id]
  );

  const openShopifyCheckout = useCallback(async () => {
    const url = cart?.checkoutUrl || 'https://deanstrong.cc/cart';
    await WebBrowser.openBrowserAsync(url);
  }, [cart?.checkoutUrl]);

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
      let added = false;
      persist((prev) => {
        const exists = (prev.buildList || []).some((b) => b.handle === item.handle);
        added = !exists;
        return {
          ...prev,
          buildList: exists
            ? (prev.buildList || []).filter((b) => b.handle !== item.handle)
            : [item, ...(prev.buildList || [])],
        };
      });
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      showToast(added ? 'Saved to My Build List' : 'Removed from My Build List');
    },
    [persist, showToast]
  );

  const removeBuildListItem = useCallback(
    (handle: string) => {
      persist((prev) => ({
        ...prev,
        buildList: (prev.buildList || []).filter((b) => b.handle !== handle),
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
    const items = (state.buildList || []).filter((b) => b.variantId);
    if (!items.length) {
      showToast('Add parts with selected variants to your Build List first.');
      return;
    }
    await addLinesToCart(
      items.map((b) => ({
        merchandiseId: b.variantId,
        quantity: 1,
        attributes: [{ key: 'Source', value: 'Dean Strong Build List' }],
      })),
      `Dean Strong Build List (${items.length} parts)`
    );
  }, [state.buildList, addLinesToCart, showToast]);

  const submitReflashSpecForm = useCallback(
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
        reflashSubmissions: [rec, ...(prev.reflashSubmissions || [])].slice(0, 20),
      }));
      showToast(`ECU Spec Sheet ${rec.id} saved — include with your Winter Park shipment.`);
      return rec;
    },
    [persist, showToast]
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
      if (!vId) return;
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

  const pushDealerQuickOrderToCart = useCallback(async () => {
    if (!state.dealerQuickOrder.length) return;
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
    await addLinesToCart(lines, note);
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

  const awardPoints = useCallback(
    (delta: number) =>
      persist((prev) => ({
        ...prev,
        pointsBalance: Math.max(0, prev.pointsBalance + Math.round(delta)),
      })),
    [persist]
  );

  // 4-Digit ECU Reflash Vault Actions
  const setActiveEcuCode = useCallback(
    (code: string) => persist((prev) => ({ ...prev, activeEcuCode: code })),
    [persist]
  );

  const linkEcuFlashByCode = useCallback(
    (rawCode: string): { ok: boolean; message: string } => {
      const code = rawCode.replace(/\D/g, '').slice(0, 4);
      if (code.length !== 4) {
        return { ok: false, message: 'Enter the exact 4-digit Dean Strong ECU Reflash code.' };
      }
      const existing = state.ecuFlashes.find((f) => f.code === code);
      if (existing) {
        persist((prev) => ({ ...prev, activeEcuCode: code }));
        return { ok: true, message: `Selected ECU #${code} (${existing.label}).` };
      }
      const found = BENCH_ECU_DIRECTORY[code];
      if (!found) {
        return {
          ok: false,
          message: `Code #${code} not found yet. Try sample codes #3190, #5512, or #6040 — or load a new flash via Winter Park Bench Loader.`,
        };
      }
      persist((prev) => ({
        ...prev,
        ecuFlashes: [found, ...prev.ecuFlashes],
        activeEcuCode: found.code,
      }));
      showToast(`Linked ECU Reflash #${found.code} to your profile`);
      return { ok: true, message: `Linked ECU #${found.code} (${found.label}) to your profile.` };
    },
    [persist, showToast, state.ecuFlashes]
  );

  const saveBenchEcuFlash = useCallback(
    (record: EcuReflashRecord) => {
      const cleanCode = record.code.replace(/\D/g, '').padStart(4, '0').slice(0, 4);
      const nextRec: EcuReflashRecord = { ...record, code: cleanCode };
      persist((prev) => {
        const filtered = prev.ecuFlashes.filter((f) => f.code !== cleanCode);
        return {
          ...prev,
          ecuFlashes: [nextRec, ...filtered],
          activeEcuCode: cleanCode,
        };
      });
      showToast(`Saved ECU Reflash #${cleanCode} specs to profile`);
    },
    [persist, showToast]
  );

  // Custom Package Request Action
  const submitCustomPackage = useCallback(
    (req: Omit<CustomPackageRequest, 'id' | 'createdAt' | 'status'>): CustomPackageRequest => {
      const created: CustomPackageRequest = {
        ...req,
        id: 'pkg-' + Date.now(),
        createdAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        status: 'Submitted · Winter Park Reviewing',
      };
      persist((prev) => ({
        ...prev,
        customRequests: [created, ...prev.customRequests],
      }));
      showToast('Custom package request sent to Dean Strong team');
      return created;
    },
    [persist, showToast]
  );

  // Social Community & Message Board Actions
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
        likes: 1,
        likedByMe: true,
        comments: [],
      };
      persist((prev) => ({
        ...prev,
        clubPosts: [nextPost, ...prev.clubPosts],
      }));
      showToast('Published to Dean Strong Rider Club');
    },
    [persist, showToast]
  );

  const acceptClubRules = useCallback(() => {
    persist((prev) => ({ ...prev, clubRulesAccepted: true }));
  }, [persist]);

  const reportClubPost = useCallback(
    (postId: string, reason: string) => {
      persist((prev) => ({
        ...prev,
        hiddenPostIds: prev.hiddenPostIds.includes(postId)
          ? prev.hiddenPostIds
          : [...prev.hiddenPostIds, postId],
      }));
      // Backend hook: POST /moderation/reports { postId, reason } → Dean Strong moderators (24h review).
      showToast(`Reported (${reason}). Hidden for you — our moderators review within 24h.`);
    },
    [persist, showToast]
  );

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
      showToast('Posted topic to Rider Message Board');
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

  return (
    <AppStateContext.Provider
      value={{
        hydrated,
        skis: state.skis,
        activeSki,
        activePlatform,
        filterByActiveSki: state.filterByActiveSki,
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
        openShopifyCheckout,
        shopIntent,
        requestShopFilter,
        garageIntent,
        requestGarageSubTab,
        accountIntent,
        requestAccountSection,
        buildList: state.buildList || [],
        toggleBuildListItem,
        removeBuildListItem,
        clearBuildList,
        addBuildListToCart,
        reflashSubmissions: state.reflashSubmissions || [],
        submitReflashSpecForm,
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
        pointsBalance: state.pointsBalance,
        pushTopics: state.pushTopics,
        setRewardsEmail,
        togglePushTopic,
        awardPoints,
        ecuFlashes: state.ecuFlashes,
        activeEcuCode: state.activeEcuCode,
        setActiveEcuCode,
        linkEcuFlashByCode,
        saveBenchEcuFlash,
        customRequests: state.customRequests,
        submitCustomPackage,
        riderProfile: state.riderProfile,
        updateRiderProfile,
        clubPosts: state.clubPosts,
        addClubPost,
        toggleLikePost,
        addCommentToPost,
        boardThreads: state.boardThreads,
        addBoardThread,
        addBoardReply,
        hiddenPostIds: state.hiddenPostIds || [],
        blockedHandles: state.blockedHandles || [],
        clubRulesAccepted: Boolean(state.clubRulesAccepted),
        acceptClubRules,
        reportClubPost,
        hideClubPost,
        deleteClubPost,
        blockRider,
        unblockRider,
        toastMessage,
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
