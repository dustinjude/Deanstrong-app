import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { SkiFitmentModal } from '../../src/components/SkiFitmentModal';
import { PartCard } from '../../src/components/PartCard';
import { skiLabel, useAppState } from '../../src/context/AppStateContext';
import { fetchCollectionProducts, ProductSummary } from '../../src/lib/shopify';
import {
  AUTHORIZED_BRANDS,
  BRAND_IMAGES,
  REFLASH_TIERS,
  RIDER_TESTIMONIALS,
  SHOP_BY_SKI_PLATFORMS,
  STORE_DEPARTMENTS,
  WINNERS_CIRCLE_CARDS,
} from '../../src/lib/storeCatalog';
import { computeDealerNet, formatMoney } from '../../src/lib/pricing';

function isWinterParkOpenNow(): { open: boolean; label: string } {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(now);
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const isWeekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(weekday);
    const mins = hour * 60 + minute;
    // Hours as listed on deanstrong.cc: Mon–Fri, 9am–6pm Eastern.
    const open = isWeekday && mins >= 9 * 60 && mins < 18 * 60;
    return open
      ? { open: true, label: 'Open Now' }
      : { open: false, label: 'Mon–Fri 9am–6pm ET' };
  } catch {
    return { open: false, label: 'Mon–Fri 9am–6pm ET' };
  }
}

const DEPT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  deanstrong: 'flash-outline',
  packages: 'rocket-outline',
  ecu: 'hardware-chip-outline',
  boost: 'snow-outline',
  intake: 'speedometer-outline',
  engine: 'cog-outline',
  pump: 'water-outline',
  oem: 'shield-checkmark-outline',
};

export default function HomeScreen() {
  const router = useRouter();
  const {
    hydrated,
    skis,
    skiPromptSeen,
    markSkiPromptSeen,
    activeSki,
    activePlatform,
    dealerEnabled,
    buildList,
    requestShopFilter,
    requestAccountSection,
  } = useAppState();

  const [fitmentModalOpen, setFitmentModalOpen] = useState(false);
  const [firstRunPrompt, setFirstRunPrompt] = useState(false);

  // First launch: offer (not force) the ski picker once. The sheet opens while rendering so it
  // shows on the first paint; the effect records that it was offered.
  if (hydrated && !skiPromptSeen && skis.length === 0 && !firstRunPrompt) {
    setFirstRunPrompt(true);
    setFitmentModalOpen(true);
  }
  useEffect(() => {
    if (firstRunPrompt && !skiPromptSeen) markSkiPromptSeen();
  }, [firstRunPrompt, skiPromptSeen, markSkiPromptSeen]);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [featuredParts, setFeaturedParts] = useState<ProductSummary[]>([]);
  const [newArrivals, setNewArrivals] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHomeCatalog = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [dsParts, arrivals] = await Promise.all([
        fetchCollectionProducts('dean-strong-parts', 10),
        fetchCollectionProducts('best-selling-products', 8),
      ]);
      setFeaturedParts(dsParts);
      setNewArrivals(arrivals);
    } catch {
      // keep rendered sections intact offline
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHomeCatalog(false);
  }, [loadHomeCatalog]);

  const openCollectionInShop = (handle: string, title?: string) => {
    requestShopFilter({ category: handle, vendor: undefined, title, query: '' });
    router.push('/(tabs)/shop');
  };

  const openBrandInShop = (vendorQuery?: string, collectionHandle?: string, title?: string) => {
    if (vendorQuery) {
      requestShopFilter({ category: 'all', vendor: vendorQuery, title, query: '' });
    } else {
      requestShopFilter({
        category: collectionHandle || 'all',
        vendor: undefined,
        title,
        query: '',
      });
    }
    router.push('/(tabs)/shop');
  };

  const shopHours = isWinterParkOpenNow();

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader showSearch />

      <ScrollView
        style={styles.canvas}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHomeCatalog(true)}
            tintColor={COLORS.red}
          />
        }
      >
        {/* Compact Dark Carbon Active Ski Bar (Mirrors deanstrong.cc fitment chrome) */}
        <Pressable
          onPress={() => setFitmentModalOpen(true)}
          style={({ pressed }) => [styles.mySkiBar, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Select or change active watercraft"
        >
          <View style={styles.mySkiBadge}>
            <Text style={styles.mySkiBadgeTxt}>MY SKI</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.mySkiTitle} numberOfLines={1}>
              {activeSki ? skiLabel(activeSki) : 'Add your ski'}
            </Text>
            <Text style={styles.mySkiSub} numberOfLines={2}>
              {activePlatform
                ? [activePlatform.name, activeSki?.ecuStage].filter(Boolean).join(' · ')
                : 'Flag parts made for other models and save GPS runs to your ski'}
            </Text>
          </View>
          <View style={styles.mySkiChangePill}>
            <Text style={styles.mySkiChangeTxt}>{activeSki ? 'Change' : 'Add'}</Text>
            <Ionicons name="chevron-down" size={13} color={COLORS.white} />
          </View>
        </Pressable>

        {/* Championship Hero Sheet (deanstrong.cc Light OEM+ Polarity) */}
        <View style={[styles.heroCard, CARD_SHADOW]}>
          <View style={styles.heroMediaWrap}>
            <Image
              source={BRAND_IMAGES.raceFlag114}
              style={styles.heroImg}
              resizeMode="cover"
            />
            <View style={styles.heroCaptionStrip}>
              <Text style={styles.heroCaptionTxt} numberOfLines={1}>
                2025 AQUAX CHECKERED FLAG · #114 LOFTIN SVHO
              </Text>
            </View>
          </View>

          <View style={styles.heroBodyBand}>
            <View style={styles.heroRuleRow}>
              <View style={styles.heroRuleRed} />
              <Text style={styles.heroEyebrow}>DEAN STRONG · WINTER PARK, FL</Text>
            </View>
            <Text style={styles.heroTitle}>
              CHAMPIONSHIP ECU REFLASHES &amp; OEM+ PWC HARDWARE
            </Text>
            <Text style={styles.heroBody}>
              Eight Pro Stock World Championships built out of one Winter Park shop. Authorized
              distributor for RIVA, Worx, Solas, Fizzle, Molnar &amp; OEM factory hardware.
            </Text>

            <View style={styles.heroCtaRow}>
              <Pressable
                onPress={() => router.push('/reflash')}
                style={({ pressed }) => [styles.heroPrimaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Ionicons name="flash" size={16} color={COLORS.white} />
                <Text style={styles.heroPrimaryTxt}>Shop ECU Reflashes</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/packages')}
                style={({ pressed }) => [styles.heroSecondaryBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={styles.heroSecondaryTxt}>Performance Kits</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.kpiStrip}>
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>8× TITLES</Text>
              <Text style={styles.kpiLbl} numberOfLines={1}>Pro Stock</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={[styles.kpiVal, { color: COLORS.red }]}>90.2 MPH</Text>
              <Text style={styles.kpiLbl} numberOfLines={1}>GP1800R Lvl 5</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>SAME-DAY</Text>
              <Text style={styles.kpiLbl} numberOfLines={1}>ECU Flash</Text>
            </View>
            <View style={styles.kpiDivider} />
            <View style={styles.kpiCell}>
              <Text style={styles.kpiVal}>$100+ FREE</Text>
              <Text style={styles.kpiLbl} numberOfLines={1}>US Shipping</Text>
            </View>
          </View>
        </View>

        {/* Custom Package Dark Carbon Concierge Strip */}
        <Pressable
          onPress={() => router.push('/custom-package')}
          style={({ pressed }) => [styles.customBanner, CARD_SHADOW, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <View style={styles.customAccent} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.customEyebrow}>CUSTOM BUILD CONCIERGE · WINTER PARK</Text>
            <Text style={styles.customTitle}>Let us build a custom package for you</Text>
            <Text style={styles.customSub}>
              Tell us your current setup and goal and our team will get you the best deal to get
              there.
            </Text>
          </View>
          <View style={styles.customArrow}>
            <Text style={styles.customArrowTxt}>Quote →</Text>
          </View>
        </Pressable>

        {/* Store Tools & Motorsport Superpowers */}
        <View style={styles.sectionPad}>
          <View style={styles.toolsGrid}>
            <Pressable
              onPress={() => router.push('/(tabs)/gps')}
              style={({ pressed }) => [styles.toolCard, pressed && styles.pressed]}
            >
              <View style={[styles.toolIconBox, { backgroundColor: COLORS.carbon }]}>
                <Ionicons name="speedometer" size={18} color={COLORS.voltBg} />
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>GPS Speed Cockpit</Text>
              <Text style={styles.toolSub} numberOfLines={2}>Lock-screen logger &amp; cards</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/estimator')}
              style={({ pressed }) => [styles.toolCard, pressed && styles.pressed]}
            >
              <View style={[styles.toolIconBox, { backgroundColor: COLORS.blueSoft }]}>
                <Ionicons name="analytics" size={18} color={COLORS.navy} />
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>Speed Estimator</Text>
              <Text style={styles.toolSub} numberOfLines={2}>Dial in MPH &amp; RPM gains</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                requestAccountSection('ecu');
                router.push('/(tabs)/account');
              }}
              style={({ pressed }) => [styles.toolCard, pressed && styles.pressed]}
            >
              <View style={[styles.toolIconBox, { backgroundColor: COLORS.redSoft }]}>
                <Ionicons name="hardware-chip" size={18} color={COLORS.red} />
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>My ECU Codes</Text>
              <Text style={styles.toolSub} numberOfLines={2}>Save your code &amp; mail-in sheet</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                requestAccountSection(dealerEnabled ? 'dealer' : 'rewards');
                router.push('/(tabs)/account');
              }}
              style={({ pressed }) => [styles.toolCard, pressed && styles.pressed]}
            >
              <View style={[styles.toolIconBox, { backgroundColor: COLORS.greenSoft }]}>
                <Ionicons
                  name={dealerEnabled ? 'briefcase' : 'trophy'}
                  size={18}
                  color={COLORS.green}
                />
              </View>
              <Text style={styles.toolTitle} numberOfLines={1}>
                {dealerEnabled ? 'Dealer Workbench' : 'Strong Points'}
              </Text>
              <Text style={styles.toolSub} numberOfLines={2}>
                {dealerEnabled ? 'PO quick-order & net pricing' : '5 pts per $1 · rewards on deanstrong.cc'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Shop by Ski Platform */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>FITMENT DIRECTORIES</Text>
              <Text style={styles.sectionTitle}>Shop by Your Watercraft</Text>
            </View>
            <Pressable onPress={() => router.push('/packages')} hitSlop={6}>
              <Text style={styles.sectionLink}>Stage Kits →</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hScrollPad}
          >
            {SHOP_BY_SKI_PLATFORMS.map((plat) => (
              <Pressable
                key={plat.id}
                onPress={() => openCollectionInShop(plat.collectionHandle, plat.label)}
                style={({ pressed }) => [styles.skiPlatCard, CARD_SHADOW, pressed && styles.pressed]}
              >
                <Text style={styles.skiPlatLabel} numberOfLines={1}>{plat.label}</Text>
                <Text style={styles.skiPlatSpec} numberOfLines={2}>{plat.spec}</Text>
                <Text style={styles.skiPlatLink}>Shop Platform →</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Shop by Department (Icons + Zero Truncation) */}
        <View style={styles.sectionPad}>
          <View style={styles.sectionHeadInline}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>LIVE DEANSTRONG.CC CATALOG</Text>
              <Text style={styles.sectionTitle}>Shop by Department</Text>
            </View>
            <Pressable onPress={() => openCollectionInShop('all', 'All Store Parts')} hitSlop={6} style={{ flexShrink: 0 }}>
              <Text style={styles.sectionLink}>Full Catalog →</Text>
            </Pressable>
          </View>

          <View style={styles.deptGrid}>
            {STORE_DEPARTMENTS.slice(0, 8).map((dept) => (
              <Pressable
                key={dept.id}
                onPress={() => openCollectionInShop(dept.leadHandle, dept.title)}
                style={({ pressed }) => [styles.deptCard, CARD_SHADOW, pressed && styles.pressed]}
              >
                <View style={styles.deptHeadRow}>
                  <View style={styles.deptIconBadge}>
                    <Ionicons
                      name={DEPT_ICONS[dept.id] || 'cube-outline'}
                      size={15}
                      color={COLORS.navy}
                    />
                  </View>
                  <Text style={styles.deptCountPill}>{dept.items.length} cats</Text>
                </View>
                <Text style={styles.deptTitle} numberOfLines={2}>{dept.title}</Text>
                <Text style={styles.deptSub} numberOfLines={2}>{dept.subtitle}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Authorized Brands */}
        <View style={styles.sectionPad}>
          <View style={styles.sectionHeadInline}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>FACTORY AUTHORIZED</Text>
              <Text style={styles.sectionTitle}>Trusted PWC Brands</Text>
            </View>
            <Pressable onPress={() => router.push('/(tabs)/shop')} hitSlop={6} style={{ flexShrink: 0 }}>
              <Text style={styles.sectionLink}>All 17 Brands →</Text>
            </Pressable>
          </View>

          <View style={styles.brandsGrid}>
            {AUTHORIZED_BRANDS.slice(0, 8).map((brand) => (
              <Pressable
                key={brand.id}
                onPress={() => openBrandInShop(brand.vendorQuery, brand.collectionHandle, brand.name)}
                style={({ pressed }) => [styles.brandTile, pressed && styles.pressed]}
              >
                <Text style={styles.brandName} numberOfLines={1}>{brand.name.toUpperCase()}</Text>
                <Text style={styles.brandCount}>{brand.count}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Live Featured Dean Strong & Best Selling Catalog */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>WINTER PARK BENCH &amp; STOCK</Text>
              <Text style={styles.sectionTitle}>Dean Strong Tunes &amp; Hardware</Text>
            </View>
            <Pressable onPress={() => openCollectionInShop('dean-strong-parts', 'Dean Strong Parts')} hitSlop={6} style={{ flexShrink: 0 }}>
              <Text style={styles.sectionLink}>See All →</Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={COLORS.red} />
              <Text style={styles.loadingText}>Syncing live deanstrong.cc catalog...</Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hScrollPad}
            >
              {featuredParts.map((prod) => (
                <PartCard key={prod.id} product={prod} variant="carousel" />
              ))}
            </ScrollView>
          )}
        </View>

        {/* ECU Reflash Comparison Card */}
        <View style={styles.sectionPad}>
          <View style={[styles.reflashPanel, CARD_SHADOW]}>
            <View style={styles.reflashHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionEyebrow}>WORLD-CHAMPION BENCH CALIBRATION</Text>
                <Text style={styles.sectionTitle}>Find Your Reflash Level</Text>
              </View>
              <Pressable onPress={() => router.push('/reflash')} style={styles.reflashActionBtn}>
                <Text style={styles.reflashActionTxt}>Spec Form →</Text>
              </Pressable>
            </View>

            {REFLASH_TIERS.map((tier) => {
              const dealer = computeDealerNet(
                tier.fallbackPrice,
                tier.dealerEcuEligible ? ['ecu'] : []
              );
              return (
                <Pressable
                  key={tier.id}
                  onPress={() => router.push(`/product/${encodeURIComponent(tier.handle)}`)}
                  style={({ pressed }) => [styles.reflashRow, pressed && styles.pressed]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.reflashName}>{tier.tierName}</Text>
                    <Text style={styles.reflashBuilt}>{tier.builtFor}</Text>
                    <Text style={styles.reflashFuel}>{tier.fuel}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.reflashPrice}>
                      {formatMoney(tier.fallbackPrice)}
                    </Text>
                    <Text style={styles.reflashLink}>
                      {dealerEnabled && dealer.hasDealerDiscount
                        ? `Est. net ${formatMoney(dealer.dealerPrice)} →`
                        : 'Inspect →'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Best Sellers Live Carousel */}
        {newArrivals.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.sectionEyebrow}>IN STOCK · SHIPS SAME DAY</Text>
                <Text style={styles.sectionTitle}>Top-Selling Watercraft Parts</Text>
              </View>
              <Pressable
                onPress={() => openCollectionInShop('best-selling-products', 'Best Sellers')}
                hitSlop={6}
                style={{ flexShrink: 0 }}
              >
                <Text style={styles.sectionLink}>See All →</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hScrollPad}
            >
              {newArrivals.map((prod) => (
                <PartCard key={prod.id} product={prod} variant="carousel" />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Proven on the Race Course / Winner's Circle */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>PRO STOCK DYNASTY · SWIPE FOR MORE</Text>
              <Text style={styles.sectionTitle}>Proven on the Race Course</Text>
            </View>
            <Pressable onPress={() => router.push('/winners-circle')} hitSlop={6} style={{ flexShrink: 0 }}>
              <Text style={styles.sectionLink}>Winner&apos;s Circle →</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hScrollPad}
          >
            {WINNERS_CIRCLE_CARDS.map((card, idx) => (
              <Pressable
                key={card.id}
                onPress={() => router.push(card.route as any)}
                style={({ pressed }) => [styles.proofCard, CARD_SHADOW, pressed && styles.pressed]}
              >
                <Image source={card.image} style={styles.proofImg} resizeMode="cover" />
                <View style={styles.proofBody}>
                  <View style={styles.proofTopRow}>
                    <Text
                      style={[
                        styles.proofKpi,
                        card.accent && { color: COLORS.red },
                      ]}
                    >
                      {card.kpi}
                    </Text>
                    <Text style={styles.proofIdx}>
                      {idx + 1}/{WINNERS_CIRCLE_CARDS.length}
                    </Text>
                  </View>
                  <Text style={styles.proofTitle}>{card.title}</Text>
                  <Text style={styles.proofDesc} numberOfLines={3}>{card.desc}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Real Rider Testimonials (Unclipped Full Quotes + 5-Star Verified) */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sectionEyebrow}>VERIFIED CUSTOMERS</Text>
              <Text style={styles.sectionTitle}>Rider Reviews</Text>
            </View>
            {buildList.length > 0 ? (
              <Pressable onPress={() => router.push('/build-list')} hitSlop={6}>
                <Text style={styles.sectionLink}>Build List ({buildList.length}) →</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hScrollPad}
          >
            {RIDER_TESTIMONIALS.map((rev) => (
              <View key={rev.id} style={[styles.reviewCard, CARD_SHADOW]}>
                <View style={styles.reviewHeadRow}>
                  <Text style={styles.reviewBadge}>{rev.badge.toUpperCase()}</Text>
                  <View style={styles.starsRow}>
                    {[0, 1, 2, 3, 4].map((star) => (
                      <Ionicons key={star} name="star" size={11} color="#D97706" />
                    ))}
                  </View>
                </View>
                <Text style={styles.reviewQuote}>
                  &ldquo;{rev.quote}&rdquo;
                </Text>
                <View style={styles.reviewFootRow}>
                  <Ionicons name="checkmark-circle" size={13} color={COLORS.green} />
                  <Text style={styles.reviewAuthor}>
                    {rev.author} · {rev.location}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Winter Park Shop & Tech Line Dark Carbon Footer Card */}
        <View style={styles.sectionPad}>
          <Pressable
            onPress={() => setShopModalOpen(true)}
            style={({ pressed }) => [styles.shopFooterCard, CARD_SHADOW, pressed && styles.pressed]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.shopStatusRow}>
                <View
                  style={[
                    styles.openBadge,
                    { backgroundColor: shopHours.open ? '#14532D' : '#1E293B' },
                  ]}
                >
                  <View
                    style={[
                      styles.openDot,
                      { backgroundColor: shopHours.open ? '#22C55E' : '#F59E0B' },
                    ]}
                  />
                  <Text style={styles.openTxt}>{shopHours.label}</Text>
                </View>
                <Text style={styles.shopHoursSub}>Winter Park Bench</Text>
              </View>
              <Text style={styles.shopAddr}>{SHOP_CONFIG.shopAddress}</Text>
              <Text style={styles.shopPhone}>Tech Line: {SHOP_CONFIG.phoneDisplay}</Text>
            </View>
            <View style={styles.shopFooterCta}>
              <Ionicons name="information-circle-outline" size={18} color={COLORS.white} />
              <Text style={styles.shopFooterCtaTxt}>Info</Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>

      <SkiFitmentModal
        visible={fitmentModalOpen}
        firstRun={firstRunPrompt}
        onClose={() => {
          setFitmentModalOpen(false);
          setFirstRunPrompt(false);
        }}
      />

      {/* Winter Park Shop Info Modal */}
      <Modal
        visible={shopModalOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setShopModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.shopModalCard}>
            <View style={styles.shopModalHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.shopModalEyebrow}>WINTER PARK HEADQUARTERS</Text>
                <Text style={styles.shopModalTitle}>{SHOP_CONFIG.storeName}</Text>
              </View>
              <Pressable
                onPress={() => setShopModalOpen(false)}
                hitSlop={10}
                style={styles.modalCloseBtn}
                accessibilityRole="button"
                accessibilityLabel="Close shop info"
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <View style={styles.shopInfoBox}>
              <View style={styles.shopInfoRow}>
                <Ionicons name="location-outline" size={16} color={COLORS.red} />
                <Text style={styles.shopInfoLine}>{SHOP_CONFIG.shopAddress}</Text>
              </View>
              <View style={styles.shopInfoRow}>
                <Ionicons name="time-outline" size={16} color={COLORS.navy} />
                <Text style={styles.shopInfoLine}>
                  Mon–Fri 9:00 AM – 6:00 PM ET · {shopHours.open ? 'Open now' : 'Closed now'}
                </Text>
              </View>
              <View style={styles.shopInfoRow}>
                <Ionicons name="call-outline" size={16} color={COLORS.green} />
                <Text style={styles.shopInfoLine}>Tech Line: {SHOP_CONFIG.phoneDisplay}</Text>
              </View>
              <View style={styles.shopInfoRow}>
                <Ionicons name="mail-outline" size={16} color={COLORS.inkSoft} />
                <Text style={styles.shopInfoLine}>{SHOP_CONFIG.supportEmail}</Text>
              </View>
            </View>

            <View style={styles.shopModalActions}>
              <Pressable
                onPress={() => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
                style={styles.shopCallBtn}
              >
                <Ionicons name="call" size={16} color={COLORS.white} />
                <Text style={styles.shopCallBtnTxt}>Call {SHOP_CONFIG.phoneDisplay}</Text>
              </Pressable>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      `https://maps.google.com/?q=${encodeURIComponent(SHOP_CONFIG.shopAddress)}`
                    ).catch(() => {})
                  }
                  style={[styles.shopSecBtn, { flex: 1 }]}
                >
                  <Ionicons name="navigate" size={15} color={COLORS.ink} />
                  <Text style={styles.shopSecBtnTxt}>Directions</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Linking.openURL(`mailto:${SHOP_CONFIG.supportEmail}`).catch(() => {})
                  }
                  style={[styles.shopSecBtn, { flex: 1 }]}
                >
                  <Ionicons name="mail" size={15} color={COLORS.ink} />
                  <Text style={styles.shopSecBtnTxt}>Email</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => {
                  setShopModalOpen(false);
                  requestAccountSection('ecu');
                  router.push('/(tabs)/account');
                }}
                style={styles.shopSecBtn}
              >
                <Ionicons name="flash" size={15} color={COLORS.red} />
                <Text style={styles.shopSecBtnTxt}>ECU Mail-In &amp; 4-Digit Vault</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  canvas: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingTop: 10,
    paddingBottom: 42,
    gap: 16,
  },
  pressed: { opacity: 0.84 },
  mySkiBar: {
    marginHorizontal: 14,
    backgroundColor: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
  },
  mySkiBadge: {
    backgroundColor: COLORS.voltBg,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexShrink: 0,
  },
  mySkiBadgeTxt: {
    color: COLORS.voltInk,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  mySkiTitle: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  mySkiSub: {
    color: '#CBD5E1',
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 1,
  },
  mySkiChangePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 38,
    flexShrink: 0,
  },
  mySkiChangeTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroCard: {
    marginHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  heroMediaWrap: {
    position: 'relative',
  },
  heroImg: {
    width: '100%',
    height: 196,
  },
  heroCaptionStrip: {
    backgroundColor: COLORS.carbon,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroCaptionTxt: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  heroBodyBand: {
    padding: 15,
    gap: 8,
    backgroundColor: COLORS.surface,
  },
  heroRuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroRuleRed: {
    width: 18,
    height: 2,
    backgroundColor: COLORS.red,
  },
  heroEyebrow: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  heroTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 30,
    letterSpacing: 0.3,
  },
  heroBody: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  heroCtaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  heroPrimaryBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  heroPrimaryTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  heroSecondaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    borderRadius: RADIUS.sm,
    minHeight: 46,
    paddingHorizontal: 10,
  },
  heroSecondaryTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  kpiStrip: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
  },
  kpiDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },
  kpiVal: {
    color: COLORS.navy,
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    lineHeight: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  kpiLbl: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    marginTop: 1,
  },
  customBanner: {
    marginHorizontal: 14,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  customAccent: {
    width: 3,
    alignSelf: 'stretch',
    backgroundColor: COLORS.red,
  },
  customEyebrow: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  customTitle: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  customSub: {
    color: '#CBD5E1',
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16.5,
    marginTop: 2,
  },
  customArrow: {
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  customArrowTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  sectionPad: {
    paddingHorizontal: 14,
    gap: 10,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHead: {
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionHeadInline: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionEyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    marginTop: 1,
  },
  sectionLink: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toolCard: {
    width: '48.7%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 5,
    minHeight: 102,
  },
  toolIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  toolTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  toolSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15,
  },
  hScrollPad: {
    paddingHorizontal: 14,
    paddingRight: 24,
    gap: 10,
  },
  skiPlatCard: {
    width: 184,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopWidth: 2,
    borderTopColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 4,
  },
  skiPlatLabel: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  skiPlatSpec: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15.5,
  },
  skiPlatLink: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 4,
  },
  deptGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  deptCard: {
    width: '48.7%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 11,
    gap: 5,
  },
  deptHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  deptIconBadge: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deptCountPill: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  deptTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  deptSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15.5,
  },
  brandsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  brandTile: {
    width: '48.7%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    minHeight: 44,
    gap: 6,
  },
  brandName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
    flexShrink: 1,
  },
  brandCount: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  loadingText: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
  reflashPanel: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 9,
  },
  reflashHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reflashActionBtn: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    minHeight: 38,
    justifyContent: 'center',
  },
  reflashActionTxt: {
    color: COLORS.redDark,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  reflashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 11,
  },
  reflashName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  reflashBuilt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 2,
  },
  reflashFuel: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 11,
    marginTop: 2,
  },
  reflashPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  reflashLink: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 3,
  },
  proofCard: {
    width: 248,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  proofImg: {
    width: '100%',
    height: 128,
  },
  proofBody: {
    padding: 12,
    gap: 3,
  },
  proofTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  proofKpi: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  proofIdx: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
  },
  proofTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  proofDesc: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16.5,
  },
  reviewCard: {
    width: 266,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    justifyContent: 'space-between',
    gap: 8,
  },
  reviewHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  reviewBadge: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 1.5,
  },
  reviewQuote: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  reviewFootRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reviewAuthor: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  shopFooterCard: {
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  shopStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  openBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: RADIUS.xs,
  },
  openDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  openTxt: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  shopHoursSub: {
    color: '#94A3B8',
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  shopAddr: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  shopPhone: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    marginTop: 3,
  },
  shopFooterCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.carbonCard,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  shopFooterCtaTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  shopModalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    padding: 16,
    gap: 12,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  shopModalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopModalEyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  shopModalTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  shopInfoBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 8,
  },
  shopInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shopInfoLine: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    flex: 1,
  },
  shopModalActions: {
    gap: 8,
  },
  shopCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 46,
  },
  shopCallBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  shopSecBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    minHeight: 44,
  },
  shopSecBtnTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
