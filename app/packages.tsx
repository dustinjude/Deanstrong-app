import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import { fetchProductsByHandles, ProductSummary } from '../src/lib/shopify';
import { HubKit, PACKAGE_PLATFORMS, STAGE_LADDER } from '../src/lib/storeCatalog';
import { computeDealerNet, formatMoney } from '../src/lib/pricing';
import { useAppState } from '../src/context/AppStateContext';

export default function PackagesHubScreen() {
  const router = useRouter();
  const { dealerEnabled, addProductToCart, buildList, toggleBuildListItem } = useAppState();

  const [brandFilter, setBrandFilter] = useState<'all' | 'yamaha' | 'seadoo' | 'kawasaki'>('all');
  const [stageFilter, setStageFilter] = useState<'all' | '1' | '2' | '3' | '4'>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [productMap, setProductMap] = useState<Record<string, ProductSummary>>({});
  const [loading, setLoading] = useState(true);
  const [addingHandle, setAddingHandle] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const handles = Array.from(
      new Set(PACKAGE_PLATFORMS.flatMap((p) => p.kits.map((k) => k.handle)))
    );
    const chunks: string[][] = [];
    for (let i = 0; i < handles.length; i += 14) {
      chunks.push(handles.slice(i, i + 14));
    }
    Promise.all(chunks.map((c) => fetchProductsByHandles(c)))
      .then((results) => {
        if (!alive) return;
        const merged: Record<string, ProductSummary> = {};
        results.forEach((r) => Object.assign(merged, r));
        setProductMap(merged);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const visiblePlatforms = useMemo(() => {
    return PACKAGE_PLATFORMS.map((plat) => {
      if (brandFilter !== 'all' && plat.brand !== brandFilter) return null;
      if (modelFilter !== 'all' && plat.id !== modelFilter) return null;
      const kits = plat.kits.filter((k) => stageFilter === 'all' || k.stage === stageFilter);
      if (!kits.length) return null;
      return { ...plat, kits };
    }).filter(Boolean) as Array<typeof PACKAGE_PLATFORMS[number]>;
  }, [brandFilter, modelFilter, stageFilter]);

  const handleAddKit = async (kit: HubKit) => {
    const prod = productMap[kit.handle];
    // Kits with options (or that can't be bought right now) open the part page instead of
    // quietly adding the first option.
    if (!prod || !prod.primaryVariantId || prod.variants.length > 1 || !prod.availableForSale) {
      router.push(`/product/${encodeURIComponent(kit.handle)}`);
      return;
    }
    setAddingHandle(kit.handle);
    try {
      await addProductToCart(prod, prod.primaryVariantId, 1);
    } finally {
      setAddingHandle(null);
    }
  };

  const handleBookmarkKit = (kit: HubKit) => {
    const prod = productMap[kit.handle];
    toggleBuildListItem({
      handle: kit.handle,
      variantId: prod && prod.variants.length <= 1 ? prod.primaryVariantId : '',
      title: prod?.title || kit.fallbackTitle,
      vendor: prod?.vendor || "Dean's Team",
      sku: prod?.primarySku || '',
      price: prod?.price ?? kit.fallbackPrice,
      imageUrl: prod?.featuredImageUrl ?? null,
      tags: prod?.tags || ['Performance Package'],
      addedFrom: 'packages',
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="Performance Kits"
        subtitle="Stage 1 to Level 6+ Progression"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Stage 1 -> Level 6+ Matrix */}
        <View style={styles.ladderCard}>
          <Text style={styles.eyebrow}>WINTER PARK PROVEN LADDER</Text>
          <Text style={styles.ladderTitle}>Stage 1 to Level 6+ Speed Progression</Text>
          <Text style={styles.ladderNote}>
            Speeds are the shop&apos;s estimates for each kit, not guarantees. Real results depend
            on your ski, the water, rider weight and fuel.
          </Text>
          <View style={styles.ladderGrid}>
            {STAGE_LADDER.map((col) => {
              const active = stageFilter === col.stage;
              return (
                <Pressable
                  key={col.stage}
                  onPress={() => setStageFilter(active ? 'all' : col.stage)}
                  style={[
                    styles.ladderCell,
                    col.accent && styles.ladderCellFlagship,
                    active && styles.ladderCellActive,
                  ]}
                >
                  <Text style={[styles.ladderEyebrow, col.accent && { color: COLORS.red }]}>
                    {col.eyebrow}
                  </Text>
                  <Text style={[styles.ladderSpeed, col.accent && { color: COLORS.red }]}>
                    {col.speed}
                  </Text>
                  <Text style={styles.ladderSum} numberOfLines={3}>
                    {col.summary}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Brand & Stage Filters */}
        <View style={styles.filterBlock}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {(
              [
                ['all', 'All Makes'],
                ['yamaha', 'Yamaha'],
                ['seadoo', 'Sea-Doo'],
                ['kawasaki', 'Kawasaki'],
              ] as const
            ).map(([k, label]) => (
              <Pressable
                key={k}
                onPress={() => {
                  setBrandFilter(k);
                  setModelFilter('all');
                }}
                style={[styles.pill, brandFilter === k && styles.pillNavy]}
              >
                <Text style={[styles.pillTxt, brandFilter === k && styles.pillTxtActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {(
              [
                ['all', 'All Stages'],
                ['1', 'Stage 1'],
                ['2', 'Stage 2'],
                ['3', 'Stage 3 / Level 5'],
                ['4', 'Stage 4 / Level 6+'],
              ] as const
            ).map(([s, label]) => (
              <Pressable
                key={s}
                onPress={() => setStageFilter(s)}
                style={[styles.pill, stageFilter === s && styles.pillNavy]}
              >
                <Text style={[styles.pillTxt, stageFilter === s && styles.pillTxtActive]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            <Pressable
              onPress={() => setModelFilter('all')}
              style={[styles.pill, modelFilter === 'all' && styles.pillNavy]}
            >
              <Text style={[styles.pillTxt, modelFilter === 'all' && styles.pillTxtActive]}>
                All Models
              </Text>
            </Pressable>
            {PACKAGE_PLATFORMS.filter((p) => brandFilter === 'all' || p.brand === brandFilter).map(
              (p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setModelFilter(p.id)}
                  style={[styles.pill, modelFilter === p.id && styles.pillNavy]}
                >
                  <Text style={[styles.pillTxt, modelFilter === p.id && styles.pillTxtActive]}>
                    {p.title.split(' / ')[0]}
                  </Text>
                </Pressable>
              )
            )}
          </ScrollView>
        </View>

        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={COLORS.red} />
            <Text style={styles.loadingTxt}>Syncing live Shopify kit inventory &amp; prices...</Text>
          </View>
        ) : null}

        {visiblePlatforms.map((plat) => (
          <View key={plat.id} style={styles.platSection}>
            <View style={styles.platHead}>
              <Text style={styles.platTitle}>{plat.title}</Text>
              <Text style={styles.platMeta}>{plat.meta}</Text>
            </View>

            {plat.kits.map((kit, idx) => {
              const prod = productMap[kit.handle];
              const price = prod?.price ?? kit.fallbackPrice;
              const tags = prod?.tags?.length ? prod.tags : ['Performance Package'];
              const dealer = computeDealerNet(price, tags);
              const showDealer = dealerEnabled && dealer.hasDealerDiscount;
              const inList = buildList.some((b) => b.handle === kit.handle);

              return (
                <View
                  key={`${plat.id}-${kit.handle}-${idx}`}
                  style={[styles.kitCard, kit.flagship && styles.kitCardFlagship]}
                >
                  <Pressable
                    onPress={() => router.push(`/product/${encodeURIComponent(kit.handle)}`)}
                    style={styles.kitTop}
                  >
                    <View style={[styles.kitPhoto, !prod?.featuredImageUrl && styles.kitPhotoFallback]}>
                      {prod?.featuredImageUrl ? (
                        <Image
                          source={{ uri: prod.featuredImageUrl }}
                          style={styles.kitImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <View style={{ alignItems: 'center', gap: 2 }}>
                          <Ionicons name="speedometer-outline" size={22} color={COLORS.navy} />
                          <Text style={styles.kitFallbackTxt}>STAGE {kit.stage}</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                      <View style={styles.kitBadges}>
                        <View style={[styles.badge, kit.flagship && styles.badgeFlagship]}>
                          <Text style={styles.badgeTxt}>{kit.badge}</Text>
                        </View>
                        <View style={styles.speedPill}>
                          <Text style={styles.speedPillTxt}>{kit.speedLabel}</Text>
                        </View>
                      </View>
                      <Text style={styles.kitTitle} numberOfLines={2}>
                        {prod?.title || kit.fallbackTitle}
                      </Text>
                      <Text style={styles.kitPrice}>
                        {formatMoney(price)}
                        {showDealer ? ` · est. dealer ${formatMoney(dealer.dealerPrice)}` : ''}
                      </Text>
                    </View>
                  </Pressable>

                  <View style={styles.bulletList}>
                    {kit.bullets.map((b) => (
                      <View key={b} style={styles.bulletRow}>
                        <Ionicons name="checkmark" size={14} color={COLORS.green} />
                        <Text style={styles.bulletTxt}>{b}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.kitActions}>
                    <Pressable
                      onPress={() => handleBookmarkKit(kit)}
                      hitSlop={4}
                      accessibilityLabel={inList ? 'Saved in Build List' : 'Save Kit to Build List'}
                      style={[styles.kitSaveIconBtn, inList && styles.kitSecBtnActive]}
                    >
                      <Ionicons
                        name={inList ? 'bookmark' : 'bookmark-outline'}
                        size={18}
                        color={inList ? COLORS.navy : COLORS.inkSoft}
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => router.push(`/product/${encodeURIComponent(kit.handle)}`)}
                      style={styles.kitSecBtn}
                    >
                      <Text style={styles.kitSecTxt}>Details</Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleAddKit(kit)}
                      disabled={addingHandle === kit.handle}
                      style={styles.kitAddBtn}
                    >
                      {addingHandle === kit.handle ? (
                        <ActivityIndicator size="small" color={COLORS.white} />
                      ) : (
                        <>
                          <Ionicons name="cart-outline" size={16} color={COLORS.white} />
                          <Text style={styles.kitAddTxt}>
                            {prod && prod.variants.length > 1
                              ? 'Choose'
                              : prod && !prod.availableForSale
                                ? 'Sold Out'
                                : 'Add Kit'}
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ))}

        {/* Bottom Custom Package Concierge Card */}
        <Pressable onPress={() => router.push('/custom-package')} style={styles.bottomCta}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bottomEyebrow}>NEED A CUSTOM COMBINATION?</Text>
            <Text style={styles.bottomCtaTitle}>Let us build a custom package for you</Text>
            <Text style={styles.bottomCtaSub}>
              Tell us your current setup and goal and our team will get you the best deal to get
              there.
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 36, gap: 14 },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  ladderCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 10,
  },
  ladderTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    letterSpacing: 0.4,
    fontWeight: '700',
  },
  ladderNote: {
    marginTop: 4,
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  ladderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ladderCell: {
    width: '48.7%',
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 3,
  },
  ladderCellFlagship: {
    borderColor: COLORS.red,
    backgroundColor: '#FFF8F7',
  },
  ladderCellActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.navy,
  },
  ladderEyebrow: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  ladderSpeed: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
  },
  ladderSum: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15.5,
  },
  filterBlock: { gap: 8 },
  pillRow: { gap: 6, paddingRight: 16 },
  pill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillNavy: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  pillTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  pillTxtActive: { color: COLORS.white },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingTxt: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  platSection: { gap: 10 },
  platHead: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.navy,
    paddingLeft: 10,
  },
  platTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  platMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 1,
  },
  kitCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 10,
  },
  kitCardFlagship: {
    borderColor: COLORS.red,
  },
  kitTop: {
    flexDirection: 'row',
    gap: 11,
    alignItems: 'center',
  },
  kitPhoto: {
    width: 74,
    height: 74,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kitPhotoFallback: {
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kitFallbackTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  kitImg: { width: '100%', height: '100%' },
  kitBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  badgeFlagship: {
    backgroundColor: COLORS.red,
  },
  badgeTxt: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  speedPill: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.xs,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  speedPillTxt: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  kitTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  kitPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  bulletList: { gap: 4 },
  bulletRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bulletTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },
  kitActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  kitSaveIconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
  },
  kitSecBtn: {
    height: 44,
    minWidth: 78,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
  },
  kitSecBtnActive: {
    borderColor: COLORS.navy,
    backgroundColor: COLORS.blueSoft,
  },
  kitSecTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  kitAddBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
  },
  kitAddTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  bottomCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    padding: 15,
  },
  bottomEyebrow: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    letterSpacing: 0.9,
  },
  bottomCtaTitle: {
    color: COLORS.white,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
    marginTop: 3,
  },
  bottomCtaSub: {
    color: '#CBD5E1',
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
});
