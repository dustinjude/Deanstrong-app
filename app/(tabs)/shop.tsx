import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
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
import { COLORS, FONTS, RADIUS } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { SkiFitmentModal } from '../../src/components/SkiFitmentModal';
import { PartCard } from '../../src/components/PartCard';
import {
  CatalogSortKey,
  fetchCollectionProductsPage,
  fetchProductsByVendorPage,
  ProductSummary,
  searchProductsPage,
} from '../../src/lib/shopify';
import { AUTHORIZED_BRANDS, STORE_DEPARTMENTS } from '../../src/lib/storeCatalog';
import { evaluateFitment, passesSkiFilter } from '../../src/lib/fitment';
import { useAppState } from '../../src/context/AppStateContext';

const QUICK_CATEGORIES = [
  { key: 'all', label: 'All Parts' },
  { key: 'dean-strong-parts', label: 'Dean Strong' },
  { key: 'performance-packages', label: 'Stage Kits' },
  { key: 'ecu-reflash', label: 'ECU Reflash' },
  { key: 'intercoolers', label: 'Boost & Cooling' },
  { key: 'air-intake', label: 'Intake & Fuel' },
  { key: 'exhaust', label: 'Exhaust' },
  { key: 'engine-upgrade', label: 'Engine' },
  { key: 'pump-handling', label: 'Pump & Props' },
  { key: 'oem', label: 'Factory OEM' },
];

type SortOption = 'best' | 'newest' | 'price-asc' | 'price-desc';

function toApiSort(s: SortOption): CatalogSortKey {
  if (s === 'newest') return 'NEWEST';
  if (s === 'price-asc') return 'PRICE_ASC';
  if (s === 'price-desc') return 'PRICE_DESC';
  return 'BEST_SELLING';
}

export default function ShopScreen() {
  const router = useRouter();
  const {
    activeSki,
    activePlatform,
    filterByActiveSki,
    setFilterByActiveSki,
    shopIntent,
  } = useAppState();

  const [fitmentModalOpen, setFitmentModalOpen] = useState(false);
  const [deptsOpen, setDeptsOpen] = useState(false);
  const [brandsOpen, setBrandsOpen] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedVendor, setSelectedVendor] = useState<string | undefined>(undefined);
  const [filterTitle, setFilterTitle] = useState<string | undefined>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('best');
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('list');

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [endCursor, setEndCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Each new filter or search bumps this, so a slow reply for an older one is ignored
  // instead of replacing what the customer is looking at now.
  const requestSeq = useRef(0);

  useEffect(() => {
    if (shopIntent.nonce > 0) {
      setSelectedCategory(shopIntent.category || 'all');
      setSelectedVendor(shopIntent.vendor);
      setFilterTitle(shopIntent.title);
      setSearchInput(shopIntent.query || '');
      setActiveSearch(shopIntent.query || '');
    }
  }, [shopIntent]);

  const loadProducts = useCallback(
    async (
      categoryKey: string,
      vendor: string | undefined,
      query: string,
      sort: SortOption,
      isRefresh = false
    ) => {
      const seq = ++requestSeq.current;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const cleaned = query.trim();
        const apiSort = toApiSort(sort);
        const page = cleaned
          ? await searchProductsPage(cleaned, 30, null)
          : vendor
            ? await fetchProductsByVendorPage(vendor, 30, null, apiSort)
            : await fetchCollectionProductsPage(categoryKey, 30, null, apiSort);
        if (seq !== requestSeq.current) return;
        setProducts(page.items);
        setHasNextPage(page.hasNextPage);
        setEndCursor(page.endCursor);
      } catch (e: any) {
        if (seq !== requestSeq.current) return;
        setError(e?.message || 'Unable to load live deanstrong.cc catalog.');
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasNextPage || !endCursor) return;
    const seq = requestSeq.current;
    setLoadingMore(true);
    try {
      const cleaned = activeSearch.trim();
      const apiSort = toApiSort(sortBy);
      const page = cleaned
        ? await searchProductsPage(cleaned, 30, endCursor)
        : selectedVendor
          ? await fetchProductsByVendorPage(selectedVendor, 30, endCursor, apiSort)
          : await fetchCollectionProductsPage(selectedCategory, 30, endCursor, apiSort);
      // The filter changed while this page loaded: it belongs to the old list.
      if (seq !== requestSeq.current) return;
      setProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const next = page.items.filter((p) => !seen.has(p.id));
        return [...prev, ...next];
      });
      setHasNextPage(page.hasNextPage);
      setEndCursor(page.endCursor);
    } catch {
      // keep existing catalog items
    } finally {
      setLoadingMore(false);
    }
  }, [activeSearch, endCursor, hasNextPage, loadingMore, selectedCategory, selectedVendor, sortBy]);

  useEffect(() => {
    loadProducts(selectedCategory, selectedVendor, activeSearch, sortBy);
  }, [selectedCategory, selectedVendor, activeSearch, sortBy, loadProducts]);

  const displayedProducts = useMemo(() => {
    let list = [...products];
    if (filterByActiveSki && activePlatform) {
      // Hides parts whose names point to other models. It can't prove a part fits.
      list = list.filter((p) => passesSkiFilter(evaluateFitment(p, activePlatform, activeSki?.year).status));
    }
    if (activeSearch.trim()) {
      if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
      else if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, filterByActiveSki, activePlatform, activeSki?.year, activeSearch, sortBy]);

  const cycleSort = () => {
    setSortBy((prev) =>
      prev === 'best'
        ? 'newest'
        : prev === 'newest'
          ? 'price-asc'
          : prev === 'price-asc'
            ? 'price-desc'
            : 'best'
    );
  };

  const sortLabel =
    sortBy === 'best'
      ? 'Best Selling'
      : sortBy === 'newest'
        ? 'Newest'
        : sortBy === 'price-asc'
          ? 'Price Low–High'
          : 'Price High–Low';

  const hasCustomFilter =
    Boolean(activeSearch) || Boolean(selectedVendor) || selectedCategory !== 'all' || filterByActiveSki;

  const activeHeading = activeSearch
    ? `"${activeSearch}"`
    : selectedVendor
      ? `Brand: ${filterTitle || selectedVendor}`
      : filterTitle || QUICK_CATEGORIES.find((c) => c.key === selectedCategory)?.label || selectedCategory;

  const clearAllFilters = () => {
    setActiveSearch('');
    setSearchInput('');
    setSelectedVendor(undefined);
    setSelectedCategory('all');
    setFilterTitle(undefined);
    if (filterByActiveSki) setFilterByActiveSki(false);
  };

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader
        showSearch
        searchValue={searchInput}
        onChangeSearch={setSearchInput}
        onSubmitSearch={(q) => {
          setSelectedVendor(undefined);
          setFilterTitle(undefined);
          setActiveSearch(q.trim());
        }}
      />

      <View style={styles.canvas}>
        {/* Single Compact Fitment + Filter + Directory Strip (Dark Carbon Chrome) */}
        <View style={styles.topStrip}>
          <Pressable onPress={() => setFitmentModalOpen(true)} style={styles.fitBar}>
            <Ionicons name="water" size={14} color={COLORS.voltBg} />
            <Text style={styles.fitBarText} numberOfLines={1}>
              {activePlatform
                ? `${activeSki?.year ? `${activeSki.year.slice(-2)} ` : ''}${activePlatform.shortName}`
                : 'Add Your Ski'}
            </Text>
            <Ionicons name="chevron-down" size={13} color="#94A3B8" />
          </Pressable>

          <Pressable
            onPress={() =>
              activePlatform ? setFilterByActiveSki(!filterByActiveSki) : setFitmentModalOpen(true)
            }
            style={[styles.exactMiniChip, filterByActiveSki && styles.exactMiniChipActive]}
            accessibilityLabel="Hide parts made for other models"
          >
            <Ionicons
              name={filterByActiveSki ? 'checkmark-circle' : 'checkmark-circle-outline'}
              size={14}
              color={filterByActiveSki ? COLORS.white : COLORS.voltBg}
            />
            <Text style={[styles.exactMiniTxt, filterByActiveSki && styles.exactMiniTxtActive]}>
              My Ski
            </Text>
          </Pressable>

          <Pressable onPress={() => setDeptsOpen(true)} style={styles.dirBtn}>
            <Text style={styles.dirBtnTxt}>Depts</Text>
          </Pressable>

          <Pressable onPress={() => setBrandsOpen(true)} style={styles.dirBtn}>
            <Text style={styles.dirBtnTxt}>Brands</Text>
          </Pressable>
        </View>

        {/* Horizontal Quick Category Strip (Royal Blue Active) */}
        <View style={styles.filtersBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {QUICK_CATEGORIES.map((cat) => {
              const active = !activeSearch && !selectedVendor && selectedCategory === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    setActiveSearch('');
                    setSearchInput('');
                    setSelectedVendor(undefined);
                    setFilterTitle(undefined);
                    setSelectedCategory(cat.key);
                  }}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Compact Toolbar */}
        <View style={styles.toolbar}>
          <View style={styles.resultCluster}>
            <Text style={styles.resultCount} numberOfLines={1}>
              {displayedProducts.length} Parts Loaded · {activeHeading}
            </Text>
            {hasCustomFilter ? (
              <Pressable
                onPress={clearAllFilters}
                hitSlop={8}
                accessibilityLabel="Clear filters"
                style={styles.clearFilterBtn}
              >
                <Ionicons name="close" size={12} color={COLORS.ink} />
                <Text style={styles.clearFilterTxt}>Clear</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.toolbarActions}>
            <Pressable onPress={cycleSort} style={styles.toolBtn}>
              <Ionicons name="swap-vertical" size={14} color={COLORS.navy} />
              <Text style={styles.toolBtnText}>{sortLabel}</Text>
            </Pressable>
            <Pressable
              onPress={() => setLayoutMode((m) => (m === 'list' ? 'grid' : 'list'))}
              style={styles.toolBtn}
              accessibilityLabel="Toggle list or grid view"
            >
              <Ionicons
                name={layoutMode === 'list' ? 'grid-outline' : 'list-outline'}
                size={15}
                color={COLORS.navy}
              />
              <Text style={styles.toolBtnText}>{layoutMode === 'list' ? 'Grid' : 'List'}</Text>
            </Pressable>
          </View>
        </View>

        {loading && products.length === 0 ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.red} />
            <Text style={styles.centerMuted}>Loading live deanstrong.cc inventory...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerBox}>
            <Ionicons name="cloud-offline-outline" size={34} color={COLORS.red} />
            <Text style={styles.errorTitle}>{error}</Text>
            <Pressable
              onPress={() => loadProducts(selectedCategory, selectedVendor, activeSearch, sortBy)}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry Storefront</Text>
            </Pressable>
          </View>
        ) : displayedProducts.length === 0 ? (
          <View style={styles.centerBox}>
            <Ionicons name="search-outline" size={32} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No parts matched this filter</Text>
            <Text style={styles.emptySub}>
              {filterByActiveSki
                ? 'Try turning off "My Ski" or clearing your search.'
                : 'Can’t find it? Dustin can source any Yamaha, Sea-Doo or Kawasaki OEM & race part.'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {hasCustomFilter ? (
                <Pressable onPress={clearAllFilters} style={styles.retryBtn}>
                  <Text style={styles.retryBtnText}>Reset Filter</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => router.push('/custom-package')}
                style={[styles.retryBtn, { backgroundColor: COLORS.navy }]}
              >
                <Text style={styles.retryBtnText}>Request Source Quote →</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <FlatList
            key={layoutMode}
            data={displayedProducts}
            numColumns={layoutMode === 'grid' ? 2 : 1}
            keyExtractor={(item) => item.id}
            columnWrapperStyle={layoutMode === 'grid' ? { gap: 10 } : undefined}
            contentContainerStyle={styles.listContent}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.45}
            ListFooterComponent={
              <View style={{ gap: 10 }}>
                <Pressable
                  onPress={() => router.push('/custom-package')}
                  style={styles.shopBanner}
                >
                  <View style={styles.shopBannerAccent} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.shopBannerTitle}>
                      Let us build a custom package for you
                    </Text>
                    <Text style={styles.shopBannerSub}>
                      Tell us your setup &amp; goal for our best Winter Park bundle deal.
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.white} />
                </Pressable>
                {loadingMore ? (
                  <View style={styles.footerLoader}>
                    <ActivityIndicator size="small" color={COLORS.red} />
                    <Text style={styles.footerLoaderText}>Loading more parts...</Text>
                  </View>
                ) : hasNextPage ? (
                  <Pressable onPress={handleLoadMore} style={styles.loadMoreBtn}>
                    <Text style={styles.loadMoreBtnText}>Load More Live Parts →</Text>
                  </Pressable>
                ) : null}
              </View>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() =>
                  loadProducts(selectedCategory, selectedVendor, activeSearch, sortBy, true)
                }
                tintColor={COLORS.red}
              />
            }
            renderItem={({ item }) =>
              layoutMode === 'grid' ? (
                <PartCard product={item} variant="grid" />
              ) : (
                <PartCard product={item} variant="list" />
              )
            }
          />
        )}
      </View>

      <SkiFitmentModal
        visible={fitmentModalOpen}
        onClose={() => setFitmentModalOpen(false)}
      />

      {/* Full Department & Collection Directory Modal */}
      <Modal
        visible={deptsOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'slide'}
        onRequestClose={() => setDeptsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHead}>
              <View>
                <Text style={styles.sheetEyebrow}>FULL DEANSTRONG.CC DIRECTORY</Text>
                <Text style={styles.sheetTitle}>All Departments &amp; Collections</Text>
              </View>
              <Pressable onPress={() => setDeptsOpen(false)} style={styles.modalCloseBtn} hitSlop={6}>
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {STORE_DEPARTMENTS.map((dept) => (
                <View key={dept.id} style={styles.deptSection}>
                  <View style={styles.deptSectionHead}>
                    <Text style={styles.deptSectionTitle}>{dept.title}</Text>
                    <Text style={styles.deptSectionSub}>{dept.subtitle}</Text>
                  </View>
                  <View style={styles.deptItemsWrap}>
                    {dept.items.map((it) => (
                      <Pressable
                        key={it.handle}
                        onPress={() => {
                          setDeptsOpen(false);
                          setActiveSearch('');
                          setSearchInput('');
                          setSelectedVendor(undefined);
                          setFilterTitle(it.label);
                          setSelectedCategory(it.handle);
                        }}
                        style={styles.deptPill}
                      >
                        <Text style={styles.deptPillTxt}>{it.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* All 17 Authorized Brands Modal */}
      <Modal
        visible={brandsOpen}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'slide'}
        onRequestClose={() => setBrandsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHead}>
              <View>
                <Text style={styles.sheetEyebrow}>AUTHORIZED DISTRIBUTOR</Text>
                <Text style={styles.sheetTitle}>Browse by Brand</Text>
              </View>
              <Pressable onPress={() => setBrandsOpen(false)} style={styles.modalCloseBtn} hitSlop={6}>
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
              {AUTHORIZED_BRANDS.map((brand) => (
                <Pressable
                  key={brand.id}
                  onPress={() => {
                    setBrandsOpen(false);
                    setActiveSearch('');
                    setSearchInput('');
                    if (brand.vendorQuery) {
                      setSelectedVendor(brand.vendorQuery);
                      setSelectedCategory('all');
                      setFilterTitle(brand.name);
                    } else {
                      setSelectedVendor(undefined);
                      setSelectedCategory(brand.collectionHandle || 'all');
                      setFilterTitle(brand.name);
                    }
                  }}
                  style={styles.brandRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.brandRowName}>{brand.name}</Text>
                    <Text style={styles.brandRowSub}>{brand.tagline}</Text>
                  </View>
                  <View style={styles.brandRowRight}>
                    <Text style={styles.brandRowCount}>{brand.count} parts</Text>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
                  </View>
                </Pressable>
              ))}
            </ScrollView>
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
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: COLORS.charcoal,
  },
  fitBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.carbonCard,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    minHeight: 38,
    minWidth: 0,
  },
  fitBarText: {
    flex: 1,
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  exactMiniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    backgroundColor: COLORS.carbonCard,
    paddingHorizontal: 8,
    minHeight: 38,
    flexShrink: 0,
  },
  exactMiniChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  exactMiniTxt: {
    color: COLORS.voltBg,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  exactMiniTxtActive: {
    color: COLORS.white,
  },
  dirBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.carbonCard,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 9,
    minHeight: 38,
    flexShrink: 0,
  },
  dirBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  filtersBar: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 7,
  },
  filterScroll: {
    paddingHorizontal: 12,
    paddingRight: 22,
    gap: 6,
    alignItems: 'center',
  },
  catChip: {
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: 'center',
  },
  catChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  catChipText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  catChipTextActive: {
    color: COLORS.white,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  resultCluster: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultCount: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    minHeight: 32,
  },
  clearFilterTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  toolbarActions: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 0,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  toolBtnText: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 28,
  },
  shopBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderRadius: RADIUS.sm,
    padding: 13,
    marginTop: 4,
  },
  shopBannerAccent: {
    width: 3,
    alignSelf: 'stretch',
    backgroundColor: COLORS.red,
  },
  shopBannerTitle: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '800',
  },
  shopBannerSub: {
    color: '#CBD5E1',
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  footerLoaderText: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  loadMoreBtn: {
    marginVertical: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadMoreBtnText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 8,
  },
  centerMuted: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  errorTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    minHeight: 42,
    justifyContent: 'center',
  },
  retryBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    maxHeight: '84%',
    padding: 16,
    gap: 12,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: 10,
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
  sheetEyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sheetTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  deptSection: {
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  deptSectionHead: {
    gap: 2,
  },
  deptSectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '800',
  },
  deptSectionSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
  },
  deptItemsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  deptPill: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 38,
    justifyContent: 'center',
  },
  deptPillTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
    minHeight: 54,
  },
  brandRowName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '800',
  },
  brandRowSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 1,
  },
  brandRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandRowCount: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    fontWeight: '700',
  },
});
