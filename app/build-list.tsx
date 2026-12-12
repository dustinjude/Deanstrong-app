import React, { useMemo, useState } from 'react';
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
import { computeDealerNet, formatMoney } from '../src/lib/pricing';
import { skiLabel, useAppState } from '../src/context/AppStateContext';

export default function BuildListScreen() {
  const router = useRouter();
  const {
    buildList,
    dealerEnabled,
    removeBuildListItem,
    clearBuildList,
    addBuildListToCart,
    setPrefillCustomQuote,
    activeSki,
  } = useAppState();
  const addableCount = buildList.filter((b) => b.variantId).length;
  const needsOptionCount = buildList.length - addableCount;
  const [busy, setBusy] = useState(false);

  // Checkout always charges retail, so the total and the button use retail prices.
  // Dealer preview only adds an estimated net line underneath.
  const subtotal = useMemo(() => buildList.reduce((acc, item) => acc + item.price, 0), [buildList]);
  const estDealerTotal = useMemo(
    () =>
      buildList.reduce((acc, item) => {
        const d = computeDealerNet(item.price, item.tags);
        return acc + (d.hasDealerDiscount ? d.dealerPrice : item.price);
      }, 0),
    [buildList]
  );
  const showDealerTotal = dealerEnabled && estDealerTotal < subtotal;

  const handleAddAll = async () => {
    setBusy(true);
    try {
      await addBuildListToCart();
    } finally {
      setBusy(false);
    }
  };

  const handleRequestQuote = () => {
    const names = buildList.map((b) => `${b.title}${b.sku ? ` (#${b.sku})` : ''}`).join(', ');
    setPrefillCustomQuote(
      `My Build List${activeSki ? ` for ${skiLabel(activeSki)}` : ''}: ${names}`
    );
    router.push('/custom-package');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="My Build List"
        subtitle={`${buildList.length} Saved Part${buildList.length === 1 ? '' : 's'}${
          activeSki ? ` · ${skiLabel(activeSki)}` : ''
        }`}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {buildList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="bookmark-outline" size={34} color={COLORS.navy} />
            <Text style={styles.emptyTitle}>Your Build List is empty</Text>
            <Text style={styles.emptySub}>
              Tap the bookmark icon on any part in Shop, Stage Kits, or the Speed Estimator to save
              parts for your build, then add them to your cart or ask the shop for package pricing.
            </Text>
            <View style={styles.emptyBtns}>
              <Pressable onPress={() => router.push('/(tabs)/shop')} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnTxt}>Browse Store</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/estimator')}
                style={[styles.primaryBtn, { backgroundColor: COLORS.navy }]}
              >
                <Text style={styles.primaryBtnTxt}>Speed Estimator</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.summaryBar}>
              <View>
                <Text style={styles.eyebrow}>ESTIMATED BUILD TOTAL</Text>
                <Text style={styles.sumPrice}>{formatMoney(subtotal)}</Text>
                {showDealerTotal ? (
                  <Text style={styles.sumNote}>
                    Est. dealer net {formatMoney(estDealerTotal)} · confirmed on your invoice
                  </Text>
                ) : null}
              </View>
              <Pressable onPress={clearBuildList} style={styles.clearBtn}>
                <Text style={styles.clearBtnTxt}>Clear All</Text>
              </Pressable>
            </View>

            {buildList.map((item) => {
              const d = computeDealerNet(item.price, item.tags);
              const showNet = dealerEnabled && d.hasDealerDiscount;
              return (
                <View key={item.handle} style={styles.rowCard}>
                  <Pressable
                    onPress={() => router.push(`/product/${encodeURIComponent(item.handle)}`)}
                    style={styles.rowMain}
                  >
                    <View style={styles.thumb}>
                      {item.imageUrl ? (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={styles.thumbImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <Ionicons name="hardware-chip-outline" size={20} color={COLORS.navy} />
                      )}
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text style={styles.vendor}>
                        {item.vendor.toUpperCase()} {item.sku ? `· #${item.sku}` : ''}
                      </Text>
                      <Text style={styles.title} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <Text style={styles.price}>
                        {formatMoney(item.price)}
                        {showNet ? ` · est. net ${formatMoney(d.dealerPrice)}` : ''}
                      </Text>
                      {!item.variantId ? (
                        <Text style={styles.vendor}>Choose an option on the part page to add it</Text>
                      ) : null}
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => removeBuildListItem(item.handle)}
                    hitSlop={4}
                    style={styles.delBtn}
                    accessibilityLabel={`Remove ${item.title}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.muted} />
                  </Pressable>
                </View>
              );
            })}

            <Pressable onPress={handleAddAll} disabled={busy} style={styles.primaryBtn}>
              {busy ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Ionicons name="cart" size={16} color={COLORS.white} />
                  <Text style={styles.primaryBtnTxt}>
                    {needsOptionCount > 0
                      ? `Add ${addableCount} Part${addableCount === 1 ? '' : 's'} to Cart`
                      : `Add All to Cart (${formatMoney(subtotal)})`}
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable onPress={handleRequestQuote} style={styles.quoteBtn}>
              <Ionicons name="construct-outline" size={16} color={COLORS.white} />
              <Text style={styles.quoteBtnTxt}>
                Request Custom Package Deal on This List →
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 36, gap: 12 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    fontWeight: '700',
  },
  emptySub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyBtns: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 4 },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
  },
  eyebrow: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  sumPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sumNote: {
    marginTop: 2,
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  clearBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    minHeight: 38,
    justifyContent: 'center',
  },
  clearBtnTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 11,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  vendor: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  title: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  price: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  delBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  primaryBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '800',
  },
  quoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    minHeight: 46,
  },
  quoteBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
});
