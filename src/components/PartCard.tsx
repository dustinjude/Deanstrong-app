import React, { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, COLORS, FONTS, RADIUS } from '../theme/tokens';
import { ProductSummary } from '../lib/shopify';
import {
  computeDealerNet,
  computeStrongPointsForAmount,
  formatMoney,
} from '../lib/pricing';
import { evaluateFitment, fitmentTone, formatGainLabel, getFulfillmentTag } from '../lib/fitment';
import { BRAND_IMAGES } from '../lib/storeCatalog';
import { useAppState } from '../context/AppStateContext';

interface PartCardProps {
  product: ProductSummary;
  variant?: 'list' | 'carousel' | 'grid';
  highlightGain?: string;
}

export function PartCard({
  product,
  variant = 'list',
  highlightGain,
}: PartCardProps) {
  const router = useRouter();
  const {
    activeSki,
    activePlatform,
    dealerEnabled,
    addProductToCart,
    buildList,
    toggleBuildListItem,
  } = useAppState();
  const [imgFailed, setImgFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const dealer = computeDealerNet(product.price, product.tags);
  const isDealerDiscounted = dealerEnabled && dealer.hasDealerDiscount;
  const displayPrice = isDealerDiscounted ? dealer.dealerPrice : product.price;
  const pts = isDealerDiscounted ? 0 : computeStrongPointsForAmount(displayPrice);
  const fitment = evaluateFitment(product, activePlatform, activeSki?.year);
  const tone = fitmentTone(fitment.status);
  const fulfillment = getFulfillmentTag(product);
  const hasPhoto = Boolean(product.featuredImageUrl) && !imgFailed;
  const inBuildList = buildList.some((b) => b.handle === product.handle);
  // Products with several options (size, color, pitch…) are chosen on the product page.
  const needsOptions = product.variants.length > 1;
  const gainText = highlightGain ? formatGainLabel(highlightGain) : '';

  const handleToggleBuild = () => {
    toggleBuildListItem({
      handle: product.handle,
      // Leave the variant blank when the shopper still has to pick an option.
      variantId: needsOptions ? '' : product.primaryVariantId,
      title: product.title,
      vendor: product.vendor || 'Dean Strong',
      sku: product.primarySku || '',
      price: product.price,
      imageUrl: product.featuredImageUrl,
      tags: product.tags,
      addedFrom: variant,
    });
  };

  const goDetail = () => {
    router.push(`/product/${encodeURIComponent(product.handle)}`);
  };

  const handleQuickAdd = async () => {
    if (needsOptions) {
      goDetail();
      return;
    }
    if (adding || !product.availableForSale || !product.primaryVariantId) return;
    setAdding(true);
    try {
      const ok = await addProductToCart(product, product.primaryVariantId, 1);
      if (ok) {
        setJustAdded(true);
        setTimeout(() => setJustAdded(false), 1600);
      }
    } finally {
      setAdding(false);
    }
  };

  const ctaLabel = !product.availableForSale
    ? 'Sold Out'
    : justAdded
      ? 'Added ✓'
      : needsOptions
        ? 'Choose Options'
        : 'Add to Cart';

  if (variant === 'list') {
    return (
      <View style={[styles.listCard, CARD_SHADOW]}>
        <Pressable
          onPress={goDetail}
          style={({ pressed }) => [styles.listUpperPress, pressed && styles.pressed]}
        >
          <View style={styles.listTopRow}>
            <View style={styles.listThumbBox}>
              {hasPhoto ? (
                <Image
                  source={{ uri: product.featuredImageUrl! }}
                  style={styles.thumbImg}
                  resizeMode="contain"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <View style={styles.specBox}>
                  <Image
                    source={BRAND_IMAGES.logoLight}
                    style={styles.specLogo}
                    resizeMode="contain"
                  />
                  <View style={styles.specSkuPill}>
                    <Text style={styles.specTiny} numberOfLines={1}>
                      {product.primarySku || 'OEM SPEC'}
                    </Text>
                  </View>
                </View>
              )}
              {gainText ? (
                <View style={styles.gainBadgeAbs}>
                  <Text style={styles.gainBadgeText}>{gainText}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.listMetaCol}>
              <View style={styles.vendorRow}>
                <Text style={styles.vendorEyebrow} numberOfLines={1}>
                  {(product.vendor || 'DEAN STRONG').toUpperCase()}
                </Text>
                <Text style={styles.skuChip} numberOfLines={1}>
                  #{product.primarySku || product.handle.slice(0, 14).toUpperCase()}
                </Text>
              </View>

              <Text style={styles.listTitle} numberOfLines={3}>
                {product.title}
              </Text>

              <View style={styles.specMetaRow}>
                <View
                  style={[
                    styles.stockDot,
                    { backgroundColor: product.availableForSale ? COLORS.green : COLORS.muted },
                  ]}
                />
                <Text style={styles.specMetaText} numberOfLines={1}>
                  {product.availableForSale ? 'Available' : 'Sold out online'} · {fulfillment.label}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.fitStrip,
              tone === 'good' ? styles.fitExact : tone === 'neutral' ? styles.fitUni : styles.fitCheck,
            ]}
          >
            <Ionicons
              name={
                tone === 'good'
                  ? 'checkmark-circle'
                  : tone === 'neutral'
                    ? 'help-circle-outline'
                    : 'information-circle'
              }
              size={14}
              color={tone === 'good' ? COLORS.green : tone === 'neutral' ? COLORS.navy : COLORS.amber}
            />
            <Text
              style={[
                styles.fitStripText,
                tone === 'good'
                  ? styles.fitExactText
                  : tone === 'neutral'
                    ? styles.fitUniText
                    : styles.fitCheckText,
              ]}
              numberOfLines={1}
            >
              {fitment.label}
            </Text>
          </View>
        </Pressable>

        <View style={styles.listFooter}>
          <View style={styles.priceBlock}>
            {isDealerDiscounted ? (
              <>
                <View style={styles.dealerPriceRow}>
                  <Text style={styles.dealerPrice}>{formatMoney(dealer.dealerPrice)}</Text>
                  <Text style={styles.msrpStrike}>{formatMoney(dealer.msrpPrice)}</Text>
                </View>
                <View style={styles.dealerMetaLine}>
                  <View style={styles.dealerPill}>
                    <Text style={styles.dealerPillText}>{dealer.badge}</Text>
                  </View>
                  <Text style={styles.dealerNetSub}>Wholesale Net</Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.msrpRow}>
                  <Text style={styles.priceVal}>{formatMoney(product.price)}</Text>
                  {product.compareAtPrice ? (
                    <Text style={styles.msrpStrike}>{formatMoney(product.compareAtPrice)}</Text>
                  ) : null}
                </View>
                <Text style={styles.ptsEarnText}>+{pts.toLocaleString('en-US')} Strong Pts</Text>
              </>
            )}
          </View>

          <View style={styles.actionCluster}>
            <Pressable
              onPress={handleToggleBuild}
              hitSlop={4}
              style={({ pressed }) => [
                styles.bookmarkBtn,
                inBuildList && styles.bookmarkBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityLabel={inBuildList ? 'Remove from Build List' : 'Save to Build List'}
              accessibilityRole="button"
            >
              <Ionicons
                name={inBuildList ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={inBuildList ? COLORS.navy : COLORS.inkSoft}
              />
            </Pressable>

            <Pressable
              onPress={handleQuickAdd}
              disabled={!product.availableForSale || adding}
              style={({ pressed }) => [
                styles.ctaBtn,
                justAdded && styles.ctaBtnAdded,
                !product.availableForSale && styles.ctaBtnDisabled,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              {adding ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Ionicons
                    name={justAdded ? 'checkmark' : 'cart-outline'}
                    size={16}
                    color={COLORS.white}
                  />
                  <Text style={styles.ctaText}>{ctaLabel}</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // Compact Grid or Horizontal Carousel card (with preserved Fitment badge, compareAtPrice, and non-overlapping actions)
  const isGrid = variant === 'grid';
  return (
    <View style={[isGrid ? styles.gridCard : styles.carouselCard, CARD_SHADOW]}>
      <Pressable onPress={goDetail} style={({ pressed }) => [pressed && styles.pressed]}>
        <View style={styles.compactImgBox}>
          {hasPhoto ? (
            <Image
              source={{ uri: product.featuredImageUrl! }}
              style={styles.thumbImg}
              resizeMode="contain"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <View style={styles.specBox}>
              <Image
                source={BRAND_IMAGES.logoLight}
                style={styles.specLogoSmall}
                resizeMode="contain"
              />
              <View style={styles.specSkuPill}>
                <Text style={styles.specTiny} numberOfLines={1}>
                  {product.primarySku || 'OEM SPEC'}
                </Text>
              </View>
            </View>
          )}
          {gainText ? (
            <View style={styles.compactGainPill}>
              <Text style={styles.compactGainText}>{gainText}</Text>
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.compactFitPill,
            tone === 'good' ? styles.fitExact : tone === 'neutral' ? styles.fitUni : styles.fitCheck,
          ]}
        >
          <Text
            style={[
              styles.compactFitText,
              tone === 'good'
                ? styles.fitExactText
                : tone === 'neutral'
                  ? styles.fitUniText
                  : styles.fitCheckText,
            ]}
            numberOfLines={1}
          >
            {fitment.shortLabel}
          </Text>
        </View>

        <Text style={styles.compactVendor} numberOfLines={1}>
          {(product.vendor || 'DEAN STRONG').toUpperCase()}
        </Text>
        <Text style={styles.compactTitle} numberOfLines={2}>
          {product.title}
        </Text>
      </Pressable>

      <View style={styles.compactBottom}>
        <View style={styles.compactPriceWrap}>
          {isDealerDiscounted ? (
            <View style={styles.compactPriceLine}>
              <View style={styles.compactPriceRow}>
                <Text style={styles.compactDealerPrice}>{formatMoney(dealer.dealerPrice)}</Text>
                <Text style={styles.compactStrike}>{formatMoney(dealer.msrpPrice)}</Text>
              </View>
              <View style={styles.dealerPill}>
                <Text style={styles.dealerPillText}>{dealer.badge}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.compactPriceLine}>
              <View style={styles.compactPriceRow}>
                <Text style={styles.compactPrice}>{formatMoney(product.price)}</Text>
                {product.compareAtPrice ? (
                  <Text style={styles.compactStrike}>{formatMoney(product.compareAtPrice)}</Text>
                ) : null}
              </View>
              <Text style={styles.compactPts}>+{pts.toLocaleString('en-US')} pts</Text>
            </View>
          )}
        </View>

        <View style={styles.compactBtnsRow}>
          <Pressable
            onPress={handleToggleBuild}
            hitSlop={4}
            style={({ pressed }) => [
              styles.compactBookmarkBtn,
              inBuildList && styles.compactBookmarkBtnActive,
              pressed && styles.pressed,
            ]}
            accessibilityLabel={inBuildList ? 'Remove from Build List' : 'Save to Build List'}
            accessibilityRole="button"
          >
            <Ionicons
              name={inBuildList ? 'bookmark' : 'bookmark-outline'}
              size={15}
              color={inBuildList ? COLORS.white : COLORS.navy}
            />
          </Pressable>

          <Pressable
            onPress={handleQuickAdd}
            hitSlop={4}
            disabled={!product.availableForSale || adding}
            style={({ pressed }) => [
              styles.compactAddBtn,
              justAdded && styles.ctaBtnAdded,
              !product.availableForSale && styles.ctaBtnDisabled,
              pressed && styles.pressed,
            ]}
            accessibilityLabel={
              needsOptions ? `Choose options for ${product.title}` : `Add ${product.title} to cart`
            }
            accessibilityRole="button"
          >
            {adding ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons
                name={justAdded ? 'checkmark' : needsOptions ? 'options-outline' : 'add'}
                size={18}
                color={COLORS.white}
              />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  listUpperPress: {
    gap: 9,
  },
  listTopRow: {
    flexDirection: 'row',
    gap: 12,
  },
  listThumbBox: {
    width: 88,
    height: 88,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  specBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    paddingHorizontal: 4,
  },
  specLogo: {
    width: 68,
    height: 14,
    opacity: 0.72,
  },
  specLogoSmall: {
    width: 78,
    height: 16,
    opacity: 0.72,
  },
  specSkuPill: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: RADIUS.xs,
    paddingHorizontal: 5,
    paddingVertical: 2,
    maxWidth: '100%',
  },
  specTiny: {
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.navy,
  },
  gainBadgeAbs: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    right: 4,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.xs,
    paddingVertical: 2,
    alignItems: 'center',
  },
  gainBadgeText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  listMetaCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  vendorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  vendorEyebrow: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    flexShrink: 0,
  },
  skuChip: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
  },
  listTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  specMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  stockDot: {
    width: 7,
    height: 7,
    borderRadius: RADIUS.xs,
  },
  specMetaText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    fontWeight: '500',
    flex: 1,
  },
  fitStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
  },
  fitExact: {
    backgroundColor: COLORS.greenSoft,
    borderColor: '#A7DFC5',
  },
  fitUni: {
    backgroundColor: COLORS.blueSoft,
    borderColor: '#C5D5F3',
  },
  fitCheck: {
    backgroundColor: COLORS.goldSoft,
    borderColor: '#F3D28B',
  },
  fitStripText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  fitExactText: { color: COLORS.greenDark },
  fitUniText: { color: COLORS.navy },
  fitCheckText: { color: COLORS.amberDark },
  listFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  priceBlock: {
    flex: 1,
    minWidth: 0,
  },
  msrpRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  priceVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 17.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  msrpStrike: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  ptsEarnText: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },
  dealerPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  dealerPrice: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 17.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dealerMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  dealerPill: {
    backgroundColor: COLORS.greenSoft,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: COLORS.green,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    alignSelf: 'flex-start',
  },
  dealerPillText: {
    color: COLORS.greenDark,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  dealerNetSub: {
    color: COLORS.muted,
    fontFamily: FONTS.semi,
    fontSize: 10.5,
    fontWeight: '600',
  },
  actionCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bookmarkBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkBtnActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.navy,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    minWidth: 122,
    height: 44,
  },
  ctaBtnAdded: {
    backgroundColor: COLORS.green,
  },
  ctaBtnDisabled: {
    backgroundColor: COLORS.muted,
  },
  ctaText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  carouselCard: {
    width: 178,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    justifyContent: 'space-between',
    gap: 8,
  },
  gridCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  compactImgBox: {
    height: 110,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 6,
  },
  compactGainPill: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  compactGainText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  compactFitPill: {
    alignSelf: 'flex-start',
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 4,
    maxWidth: '100%',
  },
  compactFitText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  compactVendor: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  compactTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 16.5,
    marginTop: 2,
    minHeight: 33,
  },
  compactBottom: {
    flexDirection: 'column',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  compactPriceWrap: {
    width: '100%',
  },
  compactPriceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  compactPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    flexWrap: 'wrap',
  },
  compactPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  compactStrike: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    textDecorationLine: 'line-through',
  },
  compactDealerPrice: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  compactPts: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  compactBtnsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  compactBookmarkBtn: {
    width: 38,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBookmarkBtnActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  compactAddBtn: {
    flex: 1,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
