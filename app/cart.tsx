import React, { useEffect, useState } from 'react';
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
import { PartCard } from '../src/components/PartCard';
import { useAppState } from '../src/context/AppStateContext';
import { fetchProductsByHandles, ProductSummary } from '../src/lib/shopify';
import {
  computeDealerNet,
  computeStrongPointsForAmount,
  formatMoney,
} from '../src/lib/pricing';
import { BRAND_IMAGES } from '../src/lib/storeCatalog';

const CROSS_SELL_HANDLES = [
  'worx-yamaha-1-8l-oil-catch-can',
  'riva-power-filter-4',
  'solas-yamaha-concord-13-18-impeller-svho-prop',
  'ngk-92038-spark-plug',
];

export default function CartStackScreen() {
  const router = useRouter();
  const {
    cart,
    cartBusy,
    dealerEnabled,
    setCartLineQty,
    removeCartLine,
    openShopifyCheckout,
    pointsBalance,
    requestAccountSection,
  } = useAppState();

  const [crossSell, setCrossSell] = useState<ProductSummary[]>([]);

  useEffect(() => {
    let alive = true;
    fetchProductsByHandles(CROSS_SELL_HANDLES)
      .then((res) => {
        if (alive) setCrossSell(Object.values(res));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const lines = cart?.lines ?? [];
  const inCartHandles = new Set(lines.map((l) => l.productHandle));
  const crossSellVisible = crossSell
    .filter((p) => !inCartHandles.has(p.handle))
    .sort((a, b) => Number(Boolean(b.featuredImageUrl)) - Number(Boolean(a.featuredImageUrl)));
  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart?.subtotal ?? 0;
  const estPoints = dealerEnabled ? 0 : computeStrongPointsForAmount(subtotal);

  const estimatedDealerTotal = lines.reduce((sum, line) => {
    const net = computeDealerNet(line.unitPrice, line.tags);
    const price = net.hasDealerDiscount ? net.dealerPrice : line.unitPrice;
    return sum + price * line.quantity;
  }, 0);

  return (
    <SafeAreaView style={styles.safeTop} edges={['top', 'bottom']}>
      <CommandHeader
        showBack
        hideCartButton
        title="Cart"
        subtitle={
          lines.length === 0
            ? 'Your bag is empty · Free US shipping $100+'
            : 'Apple Pay · Shop Pay · Encrypted Checkout'
        }
      />

      <View style={styles.canvas}>
        {lines.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="cart-outline" size={34} color={COLORS.navy} />
            </View>
            <Text style={styles.emptyTitle}>Your Dean Strong Cart is empty</Text>
            <Text style={styles.emptySub}>
              Browse Stage Kits, ECUs, Fizzle intercoolers, or 1-tap Garage maintenance parts.
            </Text>
            <View style={styles.emptyActions}>
              <Pressable
                onPress={() => router.push('/(tabs)/shop')}
                style={({ pressed }) => [styles.shopBtn, pressed && styles.pressed]}
              >
                <Text style={styles.shopBtnText}>Browse Performance Parts</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/custom-package')}
                style={({ pressed }) => [styles.customBtn, pressed && styles.pressed]}
              >
                <Ionicons name="construct-outline" size={16} color={COLORS.navy} />
                <Text style={styles.customBtnText}>Request a Custom Package</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.linesList}>
              {lines.map((line) => {
                const net = computeDealerNet(line.unitPrice, line.tags);
                const fulfillAttr = line.attributes.find((a) => a.key === 'Fulfillment');
                return (
                  <View key={line.id} style={styles.lineCard}>
                    <View style={styles.thumbBox}>
                      {line.imageUrl ? (
                        <Image
                          source={{ uri: line.imageUrl }}
                          style={styles.thumb}
                          resizeMode="contain"
                        />
                      ) : (
                        <Image
                          source={BRAND_IMAGES.logoLight}
                          style={styles.thumbFallbackLogo}
                          resizeMode="contain"
                        />
                      )}
                    </View>

                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Pressable
                        onPress={() => router.push(`/product/${encodeURIComponent(line.productHandle)}`)}
                        accessibilityRole="link"
                      >
                        <Text style={styles.lineTitle} numberOfLines={2}>
                          {line.productTitle}
                        </Text>
                      </Pressable>
                      {line.variantTitle ? (
                        <Text style={styles.lineVariant}>{line.variantTitle}</Text>
                      ) : null}
                      <Text style={styles.lineSku}>
                        {line.sku || line.vendor} · {formatMoney(line.unitPrice)} ea
                      </Text>
                      {fulfillAttr ? (
                        <Text style={styles.fulfillAttrBadge} numberOfLines={1}>
                          Fulfillment: {fulfillAttr.value}
                        </Text>
                      ) : null}

                      {dealerEnabled && net.hasDealerDiscount ? (
                        <Text style={styles.dealerHint}>
                          Dealer Est: {formatMoney(net.dealerPrice * line.quantity)} ({net.badge})
                        </Text>
                      ) : null}

                      <View style={styles.controlsRow}>
                        <View style={styles.qtyWrap}>
                          <Pressable
                            onPress={() => setCartLineQty(line.id, line.quantity - 1)}
                            disabled={cartBusy}
                            style={styles.qtyBtn}
                            hitSlop={4}
                            accessibilityLabel={line.quantity <= 1 ? 'Remove item' : 'Decrease quantity'}
                          >
                            <Text style={styles.qtyBtnText}>−</Text>
                          </Pressable>
                          <Text style={styles.qtyNum}>{line.quantity}</Text>
                          <Pressable
                            onPress={() => setCartLineQty(line.id, line.quantity + 1)}
                            disabled={cartBusy}
                            style={styles.qtyBtn}
                            hitSlop={4}
                            accessibilityLabel="Increase quantity"
                          >
                            <Text style={styles.qtyBtnText}>+</Text>
                          </Pressable>
                        </View>

                        <View style={styles.rightPrice}>
                          <Text style={styles.lineTotal}>{formatMoney(line.lineTotal)}</Text>
                          <Pressable
                            onPress={() => removeCartLine(line.id)}
                            disabled={cartBusy}
                            hitSlop={6}
                            style={styles.removeBtn}
                          >
                            <Text style={styles.removeText}>Remove</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Riders Also Added Cross-Sell Strip */}
            {crossSellVisible.length > 0 ? (
              <View style={styles.crossSellSection}>
                <Text style={styles.crossSellTitle}>Riders Also Added</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.crossSellRow}
                >
                  {crossSellVisible.map((prod) => (
                    <PartCard key={prod.id} product={prod} variant="carousel" />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Totals & Payment Summary Card */}
            <View style={styles.summaryCard}>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Order Subtotal</Text>
                <Text style={styles.sumVal}>{formatMoney(subtotal)}</Text>
              </View>

              {dealerEnabled ? (
                <View style={styles.dealerNoteBox}>
                  <Text style={styles.dealerNoteTitle}>
                    Estimated Dealer Net: {formatMoney(estimatedDealerTotal)}
                  </Text>
                  <Text style={styles.dealerNoteSub}>
                    Automatic Dealer Segment discounts apply live at checkout once signed in with your approved dealer email. Wholesale orders do not accrue retail Strong Points.
                  </Text>
                </View>
              ) : (
                <View style={styles.pointsRow}>
                  <Ionicons name="trophy" size={16} color={COLORS.navy} />
                  <Text style={styles.pointsMsg}>
                    You earn +{estPoints.toLocaleString('en-US')} Strong Points on this order
                  </Text>
                </View>
              )}

              {!dealerEnabled && pointsBalance >= 1000 ? (
                <Pressable
                  onPress={() => {
                    requestAccountSection('rewards');
                    router.push('/(tabs)/account');
                  }}
                  style={styles.redeemHint}
                >
                  <Ionicons name="gift-outline" size={16} color={COLORS.navy} />
                  <Text style={styles.redeemHintText}>
                    You have {pointsBalance.toLocaleString('en-US')} pts — redeem a store credit code before checkout →
                  </Text>
                </Pressable>
              ) : null}

              <Text style={styles.payStrip}>
                Apple Pay · Shop Pay · Visa · Mastercard · Amex · Encrypted Checkout
              </Text>
            </View>
          </ScrollView>
        )}
        {lines.length > 0 ? (
          <View style={styles.stickyBar}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.stickyTotal}>{formatMoney(subtotal)}</Text>
              <Text style={styles.stickySub} numberOfLines={1}>
                {itemCount} item{itemCount === 1 ? '' : 's'}
                {dealerEnabled ? ` · Dealer est. ${formatMoney(estimatedDealerTotal)}` : ` · +${estPoints.toLocaleString('en-US')} pts`}
              </Text>
            </View>
            <Pressable
              onPress={openShopifyCheckout}
              disabled={cartBusy}
              style={({ pressed }) => [styles.stickyCheckout, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              {cartBusy ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="lock-closed" size={16} color={COLORS.white} />
              )}
              <Text style={styles.checkoutText}>Checkout Now</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  stickyTotal: {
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
  stickyCheckout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 48,
    paddingHorizontal: 24,
    minWidth: 164,
  },
  redeemHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    borderRadius: RADIUS.sm,
    padding: 11,
  },
  redeemHintText: {
    flex: 1,
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  safeTop: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  canvas: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  emptyBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    gap: 10,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    fontWeight: '700',
  },
  emptySub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyActions: {
    gap: 8,
    marginTop: 6,
    width: '100%',
    maxWidth: 260,
  },
  shopBtn: {
    backgroundColor: COLORS.red,
    paddingHorizontal: 18,
    minHeight: 46,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  shopBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontWeight: '800',
  },
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: RADIUS.sm,
  },
  customBtnText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontWeight: '800',
    fontSize: 13,
  },
  content: {
    padding: 14,
    gap: 14,
    paddingBottom: 32,
  },
  linesList: {
    gap: 10,
  },
  lineCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  thumbBox: {
    width: 74,
    height: 74,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  thumbFallbackLogo: {
    width: 58,
    height: 14,
    opacity: 0.72,
  },
  lineTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  lineVariant: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  lineSku: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  fulfillAttrBadge: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  dealerHint: {
    color: COLORS.greenDark,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '800',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  qtyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 16,
    fontWeight: '800',
  },
  qtyNum: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 13.5,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rightPrice: {
    alignItems: 'flex-end',
    gap: 2,
  },
  lineTotal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  removeBtn: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  removeText: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  crossSellSection: {
    gap: 8,
  },
  crossSellTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    fontWeight: '700',
  },
  crossSellRow: {
    gap: 10,
    paddingRight: 16,
    alignItems: 'flex-start',
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 15,
    gap: 12,
  },
  sumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sumLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  sumVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dealerNoteBox: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 3,
  },
  dealerNoteTitle: {
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  dealerNoteSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  pointsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.voltBg,
    borderWidth: 1,
    borderColor: '#D6DA94',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  pointsMsg: {
    color: COLORS.voltInk,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  checkoutText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  payStrip: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
