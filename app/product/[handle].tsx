import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { fetchProductByHandle, ProductSummary } from '../../src/lib/shopify';
import {
  computeDealerNet,
  computeStrongPointsForAmount,
  formatMoney,
} from '../../src/lib/pricing';
import { evaluateFitment, fitmentTone, getFulfillmentTag } from '../../src/lib/fitment';
import { BRAND_IMAGES } from '../../src/lib/storeCatalog';
import { EcuHandOff, useAppState } from '../../src/context/AppStateContext';

function formatSpecDescription(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\s+(For use with:|Fits:|Fitment:|Includes:|Features:|Notes:|Application:)/gi, '\n\n$1')
    .replace(/([^\n])((?:Yamaha|Sea-Doo|Kawasaki)\s+20\d{2})/g, '$1\n• $2')
    .replace(/([^\n])(20\d{2}\s+(?:Yamaha|Sea-Doo|Kawasaki))/g, '$1\n• $2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function ProductDetailScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    activeSki,
    activePlatform,
    dealerEnabled,
    addProductToCart,
    addDealerQuickItem,
    buildList,
    toggleBuildListItem,
    showToast,
    cartBusy,
  } = useAppState();

  const [product, setProduct] = useState<ProductSummary | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [ecuHandOff, setEcuHandOff] = useState<EcuHandOff>('mail-in');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedBanner, setAddedBanner] = useState(false);
  const [qty, setQty] = useState(1);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [descExpanded, setDescExpanded] = useState(false);
  const galleryRef = useRef<ScrollViewInstance | null>(null);

  useEffect(() => {
    let alive = true;
    if (!handle) return;
    setLoading(true);
    setLoadError(false);
    fetchProductByHandle(decodeURIComponent(handle))
      .then((res) => {
        if (!alive) return;
        setProduct(res);
        setSelectedVariantId(res?.primaryVariantId || res?.variants[0]?.id || '');
      })
      .catch(() => {
        // Offline or the store didn't answer: say so instead of "not found".
        if (alive) {
          setProduct(null);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [handle, reloadKey]);

  const activeVariant =
    product?.variants.find((v) => v.id === selectedVariantId) || product?.variants[0];
  const basePrice = activeVariant ? Number(activeVariant.price.amount) : product?.price ?? 0;
  const variantCompareAt = activeVariant?.compareAtPrice
    ? Number(activeVariant.compareAtPrice.amount)
    : product?.compareAtPrice ?? null;
  const compareAt = variantCompareAt && variantCompareAt > basePrice ? variantCompareAt : null;
  const dealer = computeDealerNet(basePrice, product?.tags || []);
  const isDealerDiscounted = dealerEnabled && dealer.hasDealerDiscount;
  const displayPrice = isDealerDiscounted ? dealer.dealerPrice : basePrice;
  const pts = isDealerDiscounted ? 0 : computeStrongPointsForAmount(displayPrice * qty);
  const inStock = Boolean(activeVariant?.availableForSale);
  const allSameVariantPrice =
    !product || new Set(product.variants.map((v) => Number(v.price.amount).toFixed(2))).size <= 1;

  const fitment = product ? evaluateFitment(product, activePlatform, activeSki?.year) : null;
  const fitTone = fitment ? fitmentTone(fitment.status) : 'neutral';
  const fulfillment = product ? getFulfillmentTag(product) : null;

  const gallery = useMemo(() => {
    if (!product) return [] as string[];
    const list = (product.imageUrls && product.imageUrls.length
      ? product.imageUrls
      : product.featuredImageUrl
        ? [product.featuredImageUrl]
        : []
    ).filter((u) => !failedImages[u]);
    return list;
  }, [product, failedImages]);
  const galleryWidth = Math.max(280, Math.min(width, 640) - 28);

  const jumpToImage = (idx: number) => {
    setGalleryIndex(idx);
    galleryRef.current?.scrollTo({ x: idx * galleryWidth, animated: true });
  };

  const handleAdd = async () => {
    if (!product || !activeVariant || !activeVariant.availableForSale) return;
    const ok = await addProductToCart(
      product,
      activeVariant.id,
      qty,
      fulfillment?.kind === 'bench' ? ecuHandOff : undefined
    );
    if (ok) setAddedBanner(true);
  };

  const handleDealerQuickAdd = () => {
    if (!product) return;
    addDealerQuickItem(
      { ...product, primaryVariantId: activeVariant?.id || product.primaryVariantId },
      qty
    );
    showToast(`Added ${qty} × ${activeVariant?.sku || product.primarySku || 'part'} to Dealer Quick Order`);
  };

  const savedToBuildList = Boolean(
    product && buildList.some((item) => item.handle === product.handle)
  );

  const handleToggleBuildList = () => {
    if (!product) return;
    toggleBuildListItem({
      handle: product.handle,
      title: product.title,
      vendor: product.vendor || 'Dean Strong',
      price: basePrice,
      variantId: activeVariant?.id || product.primaryVariantId,
      sku: activeVariant?.sku || product.primarySku || '',
      imageUrl: product.featuredImageUrl,
      tags: product.tags || [],
    });
  };

  const handleShare = async () => {
    if (!product) return;
    const url = `https://deanstrong.cc/products/${product.handle}`;
    try {
      await Share.share({
        title: product.title,
        message: `${product.title} — ${formatMoney(basePrice)} at Dean Strong Watercraft Performance\n${url}`,
        url,
      });
    } catch {
      showToast('Product link: ' + url);
    }
  };

  const formattedDescription = useMemo(
    () => (product?.description ? formatSpecDescription(product.description) : ''),
    [product?.description]
  );
  const longDescription = formattedDescription.length > 420;

  return (
    <SafeAreaView style={styles.safeTop} edges={['top', 'bottom']}>
      <CommandHeader
        showBack
        title="Part Details"
        subtitle={product?.vendor || 'Dean Strong Watercraft'}
      />

      <View style={styles.canvas}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.red} />
            <Text style={styles.loadingText}>Loading live deanstrong.cc part…</Text>
          </View>
        ) : !product && loadError ? (
          <View style={styles.center}>
            <Ionicons name="cloud-offline-outline" size={34} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>Couldn&apos;t load this part</Text>
            <Text style={styles.loadingText}>Check your connection and try again.</Text>
            <Pressable onPress={() => setReloadKey((k) => k + 1)} style={styles.backBtn}>
              <Text style={styles.backText}>Try Again</Text>
            </Pressable>
          </View>
        ) : !product ? (
          <View style={styles.center}>
            <Ionicons name="search-outline" size={34} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>Part not found</Text>
            <Text style={styles.loadingText}>It may have sold out or moved. Our tech line can help.</Text>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/shop'))}
              style={styles.backBtn}
            >
              <Text style={styles.backText}>Return to Shop</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.content}>
              {/* Swipeable Studio Plinth Media Gallery */}
              <View style={styles.mediaCard}>
                {gallery.length ? (
                  <ScrollView
                    ref={galleryRef}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={(e) =>
                      setGalleryIndex(
                        Math.max(
                          0,
                          Math.min(
                            gallery.length - 1,
                            Math.round(e.nativeEvent.contentOffset.x / galleryWidth)
                          )
                        )
                      )
                    }
                  >
                    {gallery.map((url) => (
                      <Image
                        key={url}
                        source={{ uri: url }}
                        style={[styles.heroImg, { width: galleryWidth }]}
                        resizeMode="contain"
                        accessibilityLabel={product.title}
                        onError={() => setFailedImages((prev) => ({ ...prev, [url]: true }))}
                      />
                    ))}
                  </ScrollView>
                ) : (
                  <View style={styles.specFallback}>
                    <Image
                      source={BRAND_IMAGES.logoLight}
                      style={styles.specLogo}
                      resizeMode="contain"
                    />
                    <Text style={styles.specEyebrow}>GENUINE HARDWARE SPEC</Text>
                    <Text style={styles.specTitle}>
                      {activeVariant?.sku || product.handle.toUpperCase()}
                    </Text>
                    <Text style={styles.specSub}>{product.vendor}</Text>
                  </View>
                )}
                <Pressable
                  onPress={handleShare}
                  style={styles.shareFab}
                  hitSlop={4}
                  accessibilityRole="button"
                  accessibilityLabel="Share this part"
                >
                  <Ionicons name="share-outline" size={18} color={COLORS.ink} />
                </Pressable>
                {gallery.length > 1 ? (
                  <View style={styles.galleryCount}>
                    <Text style={styles.galleryCountText}>
                      {galleryIndex + 1} / {gallery.length}
                    </Text>
                  </View>
                ) : null}
              </View>

              {gallery.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbRow}
                >
                  {gallery.map((url, idx) => (
                    <Pressable
                      key={url}
                      onPress={() => jumpToImage(idx)}
                      style={[styles.thumb, idx === galleryIndex && styles.thumbActive]}
                      accessibilityLabel={`Photo ${idx + 1}`}
                    >
                      <Image source={{ uri: url }} style={styles.thumbImg} resizeMode="contain" />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              {/* Primary Info & Fitment Card */}
              <View style={styles.infoCard}>
                <View style={styles.vendorRow}>
                  <Text style={styles.vendor}>{product.vendor}</Text>
                  <Text style={styles.skuChip} selectable>
                    SKU: {activeVariant?.sku || product.primarySku || product.handle}
                  </Text>
                </View>

                <Text style={styles.title}>{product.title}</Text>

                {fitment ? (
                  <View
                    style={[
                      styles.fitBanner,
                      fitTone === 'good' ? styles.fitExact : fitTone === 'neutral' ? styles.fitUni : styles.fitCheck,
                    ]}
                  >
                    <Ionicons
                      name={
                        fitTone === 'good'
                          ? 'checkmark-circle'
                          : fitTone === 'neutral'
                            ? 'help-circle-outline'
                            : 'information-circle'
                      }
                      size={18}
                      color={fitTone === 'good' ? COLORS.green : fitTone === 'neutral' ? COLORS.navy : COLORS.amber}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.fitTitle,
                          fitTone === 'neutral' && { color: COLORS.navy },
                          fitTone === 'warn' && { color: COLORS.amberDark },
                        ]}
                      >
                        {fitment.label}
                      </Text>
                      <Text style={styles.fitNote}>{fitment.note}</Text>
                    </View>
                  </View>
                ) : null}

                <View style={styles.priceSection}>
                  {isDealerDiscounted ? (
                    <View style={styles.dealerPair}>
                      <Text style={styles.dealerPrice}>{formatMoney(dealer.dealerPrice)}</Text>
                      <Text style={styles.msrpStrike}>{formatMoney(dealer.msrpPrice)}</Text>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{dealer.badge}</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.dealerPair}>
                      <Text style={styles.price}>{formatMoney(basePrice)}</Text>
                      {compareAt ? (
                        <>
                          <Text style={styles.msrpStrike}>{formatMoney(compareAt)}</Text>
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>
                              Save {formatMoney(compareAt - basePrice)}
                            </Text>
                          </View>
                        </>
                      ) : null}
                    </View>
                  )}
                  <Text style={styles.ptsBadge}>
                    {isDealerDiscounted
                      ? 'Dealer price preview · checkout charges retail; the shop confirms dealer pricing on your invoice'
                      : `Earns about +${pts.toLocaleString('en-US')} Strong Points on your deanstrong.cc account`}
                  </Text>
                  <View style={styles.stockRow}>
                    <View style={[styles.stockDot, !inStock && { backgroundColor: COLORS.red }]} />
                    <Text style={styles.stockText}>
                      {inStock
                        ? `Available · ${fulfillment?.label ?? 'Usually ships in 3–5 business days'}`
                        : 'Sold out online · call the shop for an ETA'}
                    </Text>
                  </View>
                </View>

                {fulfillment?.kind === 'bench' ? (
                  <>
                    <View style={styles.fulfillChoiceRow}>
                      {(
                        [
                          { mode: 'mail-in', title: 'MAIL IN MY ECU', sub: 'Ship it to the Winter Park bench' },
                          { mode: 'drop-off', title: 'DROP IT OFF', sub: 'At the Winter Park shop' },
                        ] as const
                      ).map((opt) => {
                        const active = ecuHandOff === opt.mode;
                        return (
                          <Pressable
                            key={opt.mode}
                            onPress={() => setEcuHandOff(opt.mode)}
                            style={[styles.fulfillChoiceBtn, active && styles.fulfillChoiceBtnActive]}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                          >
                            <Text
                              style={[styles.fulfillChoiceTitle, active && styles.fulfillChoiceTitleActive]}
                            >
                              {opt.title}
                            </Text>
                            <Text style={styles.fulfillChoiceSub}>{opt.sub}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Text style={styles.fitNote}>
                      Your choice is added to the order as a note for the bench. Shipping your ECU
                      to us: {SHOP_CONFIG.shopAddress}, with your order number on the box. Drop-offs:
                      call {SHOP_CONFIG.phoneDisplay} first.
                    </Text>
                  </>
                ) : null}

                {product.variants.length > 1 ? (
                  <View style={styles.variantSection}>
                    <Text style={styles.variantLabel}>Select Option:</Text>
                    <View style={styles.variantGrid}>
                      {product.variants.map((v) => {
                        const active = v.id === activeVariant?.id;
                        const vPrice = Number(v.price.amount);
                        const vShown = isDealerDiscounted
                          ? computeDealerNet(vPrice, product.tags).dealerPrice
                          : vPrice;
                        return (
                          <Pressable
                            key={v.id}
                            onPress={() => setSelectedVariantId(v.id)}
                            style={[
                              styles.variantPill,
                              active && styles.variantPillActive,
                              !v.availableForSale && styles.variantPillSoldOut,
                            ]}
                          >
                            <Text
                              style={[styles.variantPillText, active && styles.variantPillTextActive]}
                            >
                              {v.title}
                              {allSameVariantPrice && !isDealerDiscounted
                                ? ''
                                : ` · ${formatMoney(vShown)}`}
                              {v.availableForSale ? '' : ' · Sold Out'}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* Quantity */}
                <View style={styles.qtyRow}>
                  <Text style={styles.variantLabel}>Quantity</Text>
                  <View style={styles.qtyStepper}>
                    <Pressable
                      onPress={() => setQty((q) => Math.max(1, q - 1))}
                      style={styles.qtyBtn}
                      hitSlop={4}
                      accessibilityLabel="Decrease quantity"
                    >
                      <Ionicons name="remove" size={18} color={COLORS.ink} />
                    </Pressable>
                    <Text style={styles.qtyVal}>{qty}</Text>
                    <Pressable
                      onPress={() => setQty((q) => Math.min(25, q + 1))}
                      style={styles.qtyBtn}
                      hitSlop={4}
                      accessibilityLabel="Increase quantity"
                    >
                      <Ionicons name="add" size={18} color={COLORS.ink} />
                    </Pressable>
                  </View>
                </View>

                <Pressable
                  onPress={handleToggleBuildList}
                  style={[styles.buildSaveBtn, savedToBuildList && styles.buildSaveBtnActive]}
                  accessibilityRole="button"
                  accessibilityLabel={savedToBuildList ? 'Saved in Build List' : 'Save to Build List'}
                >
                  <Ionicons
                    name={savedToBuildList ? 'bookmark' : 'bookmark-outline'}
                    size={16}
                    color={savedToBuildList ? COLORS.navy : COLORS.inkSoft}
                  />
                  <Text
                    style={[
                      styles.buildSaveBtnText,
                      savedToBuildList && styles.buildSaveBtnTextActive,
                    ]}
                  >
                    {savedToBuildList ? 'Saved in Build List' : 'Save to Build List'}
                  </Text>
                </Pressable>

                {dealerEnabled ? (
                  <Pressable onPress={handleDealerQuickAdd} style={styles.dealerQuickBtn}>
                    <Ionicons name="briefcase-outline" size={16} color={COLORS.greenDark} />
                    <Text style={styles.dealerQuickBtnText}>Add to Dealer Quick Order (PO / Invoice)</Text>
                  </Pressable>
                ) : null}

                {addedBanner ? (
                  <Pressable onPress={() => router.push('/cart')} style={styles.cartNotice}>
                    <Ionicons name="checkmark-circle" size={17} color={COLORS.green} />
                    <Text style={styles.cartNoticeText}>Added to cart · View cart &amp; checkout →</Text>
                  </Pressable>
                ) : null}

                {formattedDescription ? (
                  <View style={styles.descBox}>
                    <Text style={styles.descLabel}>Performance &amp; Fitment Specifications</Text>
                    <Text style={styles.descBody} numberOfLines={descExpanded || !longDescription ? undefined : 9}>
                      {formattedDescription}
                    </Text>
                    {longDescription ? (
                      <Pressable onPress={() => setDescExpanded((v) => !v)} hitSlop={6}>
                        <Text style={styles.readMore}>{descExpanded ? 'Show less' : 'Read full specs'}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {/* Expert help — routes into the Custom Package flow */}
              <Pressable onPress={() => router.push('/custom-package')} style={styles.helpCard}>
                <View style={styles.helpIcon}>
                  <Ionicons name="construct-outline" size={18} color={COLORS.red} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.helpTitle}>Building more than one part?</Text>
                  <Text style={styles.helpSub}>
                    Tell us your current setup and goal — our team will put together the best package deal to get there.
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
              </Pressable>
            </ScrollView>

            {/* Sticky purchase bar */}
            <View style={styles.stickyBar}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.stickyPrice}>{formatMoney(displayPrice * qty)}</Text>
                <Text style={styles.stickySub} numberOfLines={1}>
                  {qty > 1 ? `${qty} × ${formatMoney(displayPrice)}` : isDealerDiscounted ? 'Dealer net' : `+${pts.toLocaleString('en-US')} pts`}
                </Text>
              </View>
              <Pressable
                onPress={inStock ? handleAdd : () => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
                disabled={cartBusy}
                style={({ pressed }) => [
                  styles.addBtn,
                  !inStock && styles.oosBtn,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                {cartBusy ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name={inStock ? 'cart-outline' : 'call-outline'} size={18} color={COLORS.white} />
                )}
                <Text style={styles.addBtnText}>{inStock ? 'Add to Cart' : 'Call for ETA'}</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  emptyTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 16,
    fontWeight: '700',
  },
  backBtn: {
    backgroundColor: COLORS.red,
    paddingHorizontal: 14,
    minHeight: 42,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  backText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 24,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  mediaCard: {
    height: 248,
    backgroundColor: COLORS.photoStage,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroImg: {
    height: '100%',
  },
  shareFab: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryCount: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  galleryCountText: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '800',
  },
  thumbRow: {
    gap: 8,
    paddingVertical: 2,
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  thumbActive: {
    borderColor: COLORS.navy,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  stockDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  stockText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  qtyBtn: {
    width: 44,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
  },
  qtyVal: {
    minWidth: 40,
    textAlign: 'center',
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  buildSaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  buildSaveBtnActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.navy,
  },
  buildSaveBtnText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  buildSaveBtnTextActive: {
    color: COLORS.navy,
  },
  dealerQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  dealerQuickBtnText: {
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  variantPillSoldOut: {
    opacity: 0.5,
  },
  readMore: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
  },
  helpIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F3B8AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  helpSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  stickyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  stickyPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stickySub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    fontWeight: '600',
  },
  oosBtn: {
    backgroundColor: COLORS.navy,
  },
  specFallback: {
    flex: 1,
    backgroundColor: COLORS.photoStage,
    padding: 20,
    justifyContent: 'space-between',
  },
  specLogo: {
    width: 140,
    height: 22,
    opacity: 0.72,
  },
  specEyebrow: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  specTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 28,
    fontWeight: '700',
  },
  specSub: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 11,
  },
  vendorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  vendor: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  skuChip: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 24,
  },
  fitBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  fitExact: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
  },
  fitUni: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
  },
  fitCheck: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: '#F3D28B',
  },
  fitTitle: {
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '800',
  },
  fitNote: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  priceSection: {
    paddingTop: 2,
  },
  dealerPair: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  dealerPrice: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  msrpStrike: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 14,
    textDecorationLine: 'line-through',
  },
  badge: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  badgeText: {
    color: COLORS.greenDark,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
  },
  price: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 25,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  ptsBadge: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 3,
  },
  fulfillChoiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fulfillChoiceBtn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 48,
    justifyContent: 'center',
  },
  fulfillChoiceBtnActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.navy,
  },
  fulfillChoiceTitle: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  fulfillChoiceTitleActive: {
    color: COLORS.navy,
  },
  fulfillChoiceSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  variantSection: {
    gap: 6,
  },
  variantLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  variantGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  variantPill: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  variantPillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  variantPillText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  variantPillTextActive: {
    color: COLORS.white,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.red,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: RADIUS.sm,
    minWidth: 164,
  },
  addBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '800',
  },
  cartNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    minHeight: 42,
    paddingHorizontal: 10,
  },
  cartNoticeText: {
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  descBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    gap: 6,
  },
  descLabel: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '800',
  },
  descBody: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.8,
  },
});
