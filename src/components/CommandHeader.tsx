import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme/tokens';
import { BRAND_IMAGES } from '../lib/storeCatalog';
import { useAppState } from '../context/AppStateContext';

interface CommandHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  hideAccountButton?: boolean;
  hideCartButton?: boolean;
  showSearch?: boolean;
  showPromo?: boolean;
  dark?: boolean;
  searchValue?: string;
  onChangeSearch?: (txt: string) => void;
  onSubmitSearch?: (query: string) => void;
}

export function CommandHeader({
  title,
  subtitle,
  showBack = false,
  hideAccountButton = false,
  hideCartButton = false,
  showSearch = false,
  showPromo,
  dark = false,
  searchValue,
  onChangeSearch,
  onSubmitSearch,
}: CommandHeaderProps) {
  const router = useRouter();
  const { cart, buildList, dealerEnabled, requestShopFilter } = useAppState();
  const [localQuery, setLocalQuery] = useState(searchValue ?? '');

  useEffect(() => {
    if (typeof searchValue === 'string') {
      setLocalQuery(searchValue);
    }
  }, [searchValue]);

  const queryVal = typeof searchValue === 'string' ? searchValue : localQuery;
  const cartCount = cart?.totalQuantity ?? 0;
  const buildCount = buildList?.length ?? 0;
  const displayPromo = typeof showPromo === 'boolean' ? showPromo : showSearch;

  const handleQueryChange = (txt: string) => {
    setLocalQuery(txt);
    onChangeSearch?.(txt);
  };

  const handleSearchTrigger = () => {
    const cleaned = queryVal.trim();
    if (onSubmitSearch) {
      onSubmitSearch(cleaned);
    } else {
      requestShopFilter({ query: cleaned, category: 'all' });
      router.push('/(tabs)/shop');
    }
  };

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const hasRightBoth = !hideAccountButton && !hideCartButton;
  const hasRightAny = !hideAccountButton || !hideCartButton;
  const iconColor = dark ? COLORS.white : COLORS.ink;

  return (
    <View style={[styles.outerWrap, dark && styles.outerWrapDark]}>
      {displayPromo ? (
        <View style={styles.promoBar}>
          <Text style={styles.promoText} numberOfLines={1}>
            10% OFF SELECT PARTS
          </Text>
          <View style={styles.voltPill}>
            <Text style={styles.voltText}>STRONG10</Text>
          </View>
          <Text style={styles.promoText} numberOfLines={1}>
            · FREE US SHIPPING $100+
          </Text>
        </View>
      ) : null}

      <View style={[styles.headerBand, dark && styles.headerBandDark, showSearch && styles.headerBandSearch]}>
        <View style={styles.topBarRow}>
          {showBack ? (
            <View style={styles.leftSlot}>
              <Pressable
                onPress={handleGoBack}
                hitSlop={4}
                style={({ pressed }) => [styles.edgeBtn, dark && styles.edgeBtnDark, pressed && styles.pressed]}
                accessibilityLabel="Go back"
                accessibilityRole="button"
              >
                <Ionicons name="chevron-back" size={20} color={iconColor} />
              </Pressable>
            </View>
          ) : null}

          {!title ? (
            <Pressable
              onPress={() => router.push('/(tabs)')}
              style={styles.logoWrap}
              accessibilityLabel="Dean Strong Watercraft Performance Home"
            >
              <Image
                source={dark ? BRAND_IMAGES.logoDark : BRAND_IMAGES.logoLight}
                style={styles.logoImg}
                resizeMode="contain"
                accessibilityLabel="Dean Strong Watercraft Performance"
              />
            </Pressable>
          ) : (
            <View style={styles.centerCluster}>
              <Text style={[styles.centerTitle, dark && styles.centerTitleDark]} numberOfLines={1}>
                {title.toUpperCase()}
              </Text>
              {subtitle ? (
                <Text style={[styles.centerSub, dark && styles.centerSubDark]} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          )}

          <View style={[styles.rightCluster, showBack && !hasRightAny && styles.rightSpacer]}>
            {dealerEnabled ? (
              <Pressable
                onPress={() => router.push('/(tabs)/account')}
                style={styles.dealerTag}
                accessibilityLabel="Authorized dealer pricing active"
              >
                <Text style={styles.dealerTagTxt}>DLR</Text>
              </Pressable>
            ) : null}

            {!hideAccountButton ? (
              <Pressable
                onPress={() => router.push('/build-list')}
                hitSlop={4}
                style={({ pressed }) => [styles.edgeBtn, dark && styles.edgeBtnDark, pressed && styles.pressed]}
                accessibilityLabel="Open My Build List"
                accessibilityRole="button"
              >
                <Ionicons name="bookmark-outline" size={19} color={iconColor} />
                {buildCount > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[styles.countBadge, { backgroundColor: COLORS.navy }, dark && styles.countBadgeDark]}
                  >
                    <Text style={styles.countBadgeText}>
                      {buildCount > 99 ? '99+' : buildCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}

            {!hideCartButton ? (
              <Pressable
                onPress={() => router.push('/cart')}
                hitSlop={4}
                style={({ pressed }) => [styles.edgeBtn, dark && styles.edgeBtnDark, pressed && styles.pressed]}
                accessibilityLabel="Open live cart"
                accessibilityRole="button"
              >
                <Ionicons name="cart-outline" size={20} color={iconColor} />
                {cartCount > 0 ? (
                  <View
                    pointerEvents="none"
                    style={[styles.countBadge, { backgroundColor: COLORS.red }, dark && styles.countBadgeDark]}
                  >
                    <Text style={styles.countBadgeText}>
                      {cartCount > 99 ? '99+' : cartCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </View>

        {showSearch ? (
          <View style={styles.searchWrap}>
            <View style={[styles.searchBox, dark && styles.searchBoxDark]}>
              <Pressable
                onPress={handleSearchTrigger}
                style={styles.searchIconBtn}
                accessibilityLabel="Submit part search"
              >
                <Ionicons name="search" size={17} color={dark ? '#94A3B8' : COLORS.muted} />
              </Pressable>
              <TextInput
                value={queryVal}
                onChangeText={handleQueryChange}
                onSubmitEditing={handleSearchTrigger}
                returnKeyType="search"
                placeholder="Search parts, SKU, brand, or ski..."
                placeholderTextColor={dark ? '#94A3B8' : COLORS.muted}
                style={[styles.searchInput, dark && styles.searchInputDark]}
              />
              {queryVal.length > 0 ? (
                <Pressable
                  onPress={() => {
                    handleQueryChange('');
                    onSubmitSearch?.('');
                  }}
                  style={styles.clearBtn}
                  accessibilityLabel="Clear search text"
                >
                  <Ionicons name="close-circle" size={17} color={COLORS.muted} />
                </Pressable>
              ) : null}
              <View style={[styles.divider, dark && styles.dividerDark]} />
              <Pressable
                onPress={() => router.push('/scanner')}
                hitSlop={4}
                style={({ pressed }) => [styles.scanInlineBtn, pressed && styles.pressed]}
                accessibilityLabel="Barcode and SKU scanner"
                accessibilityRole="button"
              >
                <Ionicons name="barcode-outline" size={19} color={dark ? COLORS.white : COLORS.inkSoft} />
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    backgroundColor: COLORS.surface,
    zIndex: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  outerWrapDark: {
    backgroundColor: '#0D1016',
    borderBottomColor: '#262F3F',
  },
  promoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.carbon,
    paddingHorizontal: 12,
    paddingVertical: 5,
    gap: 6,
  },
  promoText: {
    color: '#E2E8F0',
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  voltPill: {
    backgroundColor: COLORS.voltBg,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  voltText: {
    color: COLORS.voltInk,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  headerBand: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 9,
  },
  headerBandDark: {
    backgroundColor: '#11161F',
  },
  headerBandSearch: {
    paddingBottom: 10,
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
  },
  leftSlot: {
    width: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flexShrink: 0,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    flexShrink: 0,
    zIndex: 2,
  },
  rightSpacer: {
    width: 44,
    height: 44,
  },
  edgeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  edgeBtnDark: {
    backgroundColor: '#1A212D',
    borderColor: '#2B3548',
  },
  dealerTag: {
    height: 26,
    paddingHorizontal: 7,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealerTagTxt: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  countBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    zIndex: 5,
    minWidth: 17,
    height: 17,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  countBadgeDark: {
    borderColor: '#11161F',
  },
  countBadgeText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  logoWrap: {
    flex: 1,
    minWidth: 0,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingRight: 8,
  },
  logoImg: {
    width: 172,
    height: 28,
  },
  centerCluster: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
  },
  centerTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    lineHeight: 21,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  centerTitleDark: {
    color: COLORS.white,
  },
  centerSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    fontWeight: '500',
  },
  centerSubDark: {
    color: '#94A3B8',
  },
  searchWrap: {
    marginTop: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.sm,
    height: 44,
    paddingLeft: 10,
    paddingRight: 4,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  searchBoxDark: {
    backgroundColor: '#1A212D',
    borderColor: '#2B3548',
  },
  searchIconBtn: {
    width: 34,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    fontWeight: '500',
  },
  searchInputDark: {
    color: COLORS.white,
  },
  clearBtn: {
    width: 36,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.borderStrong,
    marginHorizontal: 4,
  },
  dividerDark: {
    backgroundColor: '#2B3548',
  },
  scanInlineBtn: {
    width: 42,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.xs,
  },
  pressed: {
    opacity: 0.78,
  },
});
