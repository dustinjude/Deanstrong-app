import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { ESTIMATOR_HULLS, ESTIMATOR_MODS } from '../src/lib/storeCatalog';
import { computeDealerNet, computeStrongPointsForAmount, formatMoney } from '../src/lib/pricing';
import { getFulfillmentTag } from '../src/lib/fitment';
import { useAppState } from '../src/context/AppStateContext';

export default function BuildEstimatorScreen() {
  const router = useRouter();
  const {
    dealerEnabled,
    addLinesToCart,
    toggleBuildListItem,
    buildList,
    setPrefillCustomQuote,
    showToast,
  } = useAppState();

  const [hullId, setHullId] = useState<typeof ESTIMATOR_HULLS[number]['id']>('gp1800r-svho');
  const [selectedMods, setSelectedMods] = useState<Record<string, boolean>>({
    ecu: true,
    intake: true,
  });
  const [productMap, setProductMap] = useState<Record<string, ProductSummary>>({});
  const [busy, setBusy] = useState(false);

  const hull = useMemo(
    () => ESTIMATOR_HULLS.find((h) => h.id === hullId) || ESTIMATOR_HULLS[0],
    [hullId]
  );

  // A mod with per-hull parts only fits the hulls it lists, so a Sea-Doo build never
  // picks up a part made for another engine.
  const compatibleMods = useMemo(
    () =>
      ESTIMATOR_MODS.filter(
        (m) => m.makes.includes(hull.make) && (!m.hullHandles || Boolean(m.hullHandles[hull.id]))
      ),
    [hull.make, hull.id]
  );

  useEffect(() => {
    let alive = true;
    const handles: string[] = [];
    ESTIMATOR_HULLS.forEach((h) => handles.push(h.ecuHandle));
    ESTIMATOR_MODS.forEach((m) => {
      if (m.handle) handles.push(m.handle);
      if (m.hullHandles) {
        Object.values(m.hullHandles).forEach((v) => handles.push(v.handle));
      }
    });
    const unique = Array.from(new Set(handles));
    const chunks: string[][] = [];
    for (let i = 0; i < unique.length; i += 14) chunks.push(unique.slice(i, i + 14));
    Promise.all(chunks.map((c) => fetchProductsByHandles(c)))
      .then((res) => {
        if (!alive) return;
        const merged: Record<string, ProductSummary> = {};
        res.forEach((r) => Object.assign(merged, r));
        setProductMap(merged);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const resolvedSelected = useMemo(() => {
    return compatibleMods
      .filter((m) => selectedMods[m.id])
      .map((m) => {
        const override = m.hullHandles?.[hull.id];
        const handle = m.id === 'ecu' ? hull.ecuHandle : override?.handle || m.handle || '';
        const prod = productMap[handle];
        const msrp = prod?.price ?? (m.id === 'ecu' ? hull.ecuPrice : override?.price ?? m.fallbackPrice);
        const title = prod?.title ?? (m.id === 'ecu' ? hull.ecuTitle : override?.title ?? m.label);
        const tags = prod?.tags?.length ? prod.tags : m.id === 'ecu' && hull.make === 'Yamaha' ? ['ecu'] : [];
        const dealer = computeDealerNet(msrp, tags);
        // Dealer net is a preview only: checkout always charges the retail price.
        const estNet = dealer.hasDealerDiscount ? dealer.dealerPrice : msrp;
        const needsOptions = (prod?.variants.length ?? 0) > 1;
        const isBenchEcu = getFulfillmentTag({ title, productType: prod?.productType ?? '', handle }).kind === 'bench';
        return { mod: m, handle, prod, title, msrp, estNet, tags, needsOptions, isBenchEcu };
      });
  }, [compatibleMods, selectedMods, hull, productMap]);

  const mphGain = resolvedSelected.reduce((acc, x) => acc + x.mod.mph, 0);
  const rpmGain = resolvedSelected.reduce((acc, x) => acc + x.mod.rpm, 0);
  const projectedMph = Number((hull.stockMph + mphGain).toFixed(1));
  const projectedRpm = hull.stockRpm + rpmGain;
  const totalPrice = resolvedSelected.reduce((acc, x) => acc + x.msrp, 0);
  const estDealerTotal = resolvedSelected.reduce((acc, x) => acc + x.estNet, 0);
  const earnedPoints = dealerEnabled ? 0 : computeStrongPointsForAmount(totalPrice);
  const benchEcuSelected = resolvedSelected.some((x) => x.isBenchEcu);

  const toggleMod = (id: string) => {
    setSelectedMods((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddBuildToCart = async () => {
    const unavailable = resolvedSelected.filter(
      (x) => !x.prod || !x.prod.availableForSale || !x.prod.primaryVariantId
    );
    const needChoice = resolvedSelected.filter((x) => !unavailable.includes(x) && x.needsOptions);
    const addable = resolvedSelected.filter((x) => !unavailable.includes(x) && !x.needsOptions);

    const notes: string[] = [];
    if (needChoice.length) {
      notes.push(
        `${needChoice.length} need${needChoice.length === 1 ? 's' : ''} an option chosen on the part page`
      );
    }
    if (unavailable.length) {
      notes.push(
        `${unavailable.length} ${unavailable.length === 1 ? "isn't" : "aren't"} available to order right now`
      );
    }

    if (!addable.length) {
      showToast(
        resolvedSelected.length
          ? `Nothing added: ${notes.join('; ')}. Save the build to your Build List to finish it there.`
          : 'Select at least one part first.',
        'info'
      );
      return;
    }

    const lines = addable.map((x) => ({
      merchandiseId: x.prod!.primaryVariantId,
      quantity: 1,
      attributes: [
        { key: 'Build Hull', value: hull.name },
        ...(x.isBenchEcu
          ? [{ key: 'ECU Service', value: 'Mailing my ECU to the Winter Park bench' }]
          : []),
      ],
    }));
    setBusy(true);
    try {
      const ok = await addLinesToCart(lines, `Build Estimator · ${hull.name}`);
      if (ok && notes.length) {
        showToast(
          `Added ${addable.length} part${addable.length === 1 ? '' : 's'}. ${notes.join('; ')}.`,
          'info'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBuildToList = () => {
    let addedCount = 0;
    resolvedSelected.forEach((x) => {
      if (!buildList.some((b) => b.handle === x.handle)) {
        toggleBuildListItem({
          handle: x.handle,
          variantId: x.needsOptions ? '' : x.prod?.primaryVariantId || '',
          title: x.title,
          vendor: x.prod?.vendor || 'Dean Strong',
          sku: x.prod?.primarySku || '',
          price: x.msrp,
          imageUrl: x.prod?.featuredImageUrl ?? null,
          tags: x.tags,
          addedFrom: 'estimator',
        });
        addedCount += 1;
      }
    });
    if (addedCount === 0) {
      showToast('All selected build parts are already in My Build List.');
    }
  };

  const handleSendCustomQuote = () => {
    const summary = `Estimator Build (${hull.name}, est. ${projectedMph} MPH @ ${projectedRpm.toLocaleString()} RPM): ${resolvedSelected
      .map((x) => x.title)
      .join(', ')}`;
    setPrefillCustomQuote(summary);
    router.push('/custom-package');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="Speed Estimator"
        subtitle="Configure Mods · Est. MPH & RPM"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Hull Selector */}
        <View style={styles.card}>
          <Text style={styles.eyebrow}>STEP 1 · PICK YOUR WATERCRAFT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hullRow}>
            {ESTIMATOR_HULLS.map((h) => {
              const active = h.id === hull.id;
              return (
                <Pressable
                  key={h.id}
                  onPress={() => setHullId(h.id)}
                  style={[styles.hullChip, active && styles.hullChipActive]}
                >
                  <Text style={[styles.hullMake, active && { color: '#DBEAFE' }]}>
                    {h.make.toUpperCase()}
                  </Text>
                  <Text style={[styles.hullName, active && { color: COLORS.white }]} numberOfLines={2}>
                    {h.name}
                  </Text>
                  <Text style={[styles.hullStock, active && { color: '#DBEAFE' }]}>
                    Stock {h.stockMph} MPH · {h.stockRpm} RPM
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Live Telemetry Readout */}
        <View style={styles.telemetryCard}>
          <View style={styles.telemetryGrid}>
            <View style={styles.telCell}>
              <Text style={styles.telLbl}>STOCK BASE</Text>
              <Text style={styles.telVal}>{hull.stockMph.toFixed(1)} MPH</Text>
            </View>
            <View style={[styles.telCell, { borderRightWidth: 0 }]}>
              <Text style={styles.telLbl}>EST. TOP SPEED</Text>
              <Text style={[styles.telVal, { color: COLORS.navy }]}>
                {projectedMph.toFixed(1)} MPH
              </Text>
            </View>
            <View style={[styles.telCell, { borderBottomWidth: 0 }]}>
              <Text style={styles.telLbl}>EST. GAIN</Text>
              <Text style={[styles.telVal, { color: COLORS.green }]}>
                +{mphGain.toFixed(1)} MPH
              </Text>
            </View>
            <View style={[styles.telCell, { borderRightWidth: 0, borderBottomWidth: 0 }]}>
              <Text style={styles.telLbl}>EST. PEAK RPM</Text>
              <Text style={styles.telVal}>{projectedRpm.toLocaleString()}</Text>
            </View>
          </View>
          <View style={styles.telFoot}>
            <Text style={styles.telSubtotal}>
              Build Total: {formatMoney(totalPrice)}
              {dealerEnabled
                ? ` · Est. dealer net ${formatMoney(estDealerTotal)}`
                : ` · Earns ~${earnedPoints.toLocaleString('en-US')} Strong Pts`}
            </Text>
            <Text style={styles.telNote}>
              Speeds are estimates, not guarantees. Real results depend on your ski&apos;s
              condition, the water, rider weight and fuel.
              {dealerEnabled
                ? ' Checkout charges retail; the shop confirms dealer pricing on your invoice.'
                : ''}
              {benchEcuSelected
                ? ' The ECU tune is a mail-in service: after checkout you send your ECU to the Winter Park bench.'
                : ''}
            </Text>
          </View>
        </View>

        {/* Toggleable Mods — flattened direct-on-canvas rows */}
        <View style={styles.modSection}>
          <Text style={styles.eyebrow}>
            STEP 2 · SELECT MODIFICATIONS ({compatibleMods.length})
          </Text>
          {compatibleMods.map((m) => {
            const on = Boolean(selectedMods[m.id]);
            const override = m.hullHandles?.[hull.id];
            const handle = m.id === 'ecu' ? hull.ecuHandle : override?.handle || m.handle || '';
            const prod = productMap[handle];
            const msrp =
              prod?.price ?? (m.id === 'ecu' ? hull.ecuPrice : override?.price ?? m.fallbackPrice);
            return (
              <Pressable
                key={m.id}
                onPress={() => toggleMod(m.id)}
                style={[styles.modRow, on && styles.modRowActive]}
              >
                <View style={[styles.checkbox, on && styles.checkboxActive]}>
                  {on ? <Ionicons name="checkmark" size={14} color={COLORS.white} /> : null}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.modTitle}>{m.label}</Text>
                  <Text style={styles.modGain}>
                    +{m.mph} MPH {m.rpm > 0 ? `· +${m.rpm} RPM` : '· Hookup'} · {formatMoney(msrp)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Pinned Sticky Compact Checkout Footer */}
      <View style={styles.stickyFooter}>
        <View style={styles.stickyTopRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.stickySummary}>
              {projectedMph.toFixed(1)} MPH Est. · {formatMoney(totalPrice)}
            </Text>
            <Text style={styles.stickySub} numberOfLines={1}>
              {resolvedSelected.length} part{resolvedSelected.length === 1 ? '' : 's'} selected
              {dealerEnabled
                ? ` · est. net ${formatMoney(estDealerTotal)}`
                : ` · earns ~${earnedPoints.toLocaleString('en-US')} pts`}
            </Text>
          </View>
          <Pressable
            onPress={handleAddBuildToCart}
            disabled={busy || resolvedSelected.length === 0}
            style={[
              styles.primaryBtn,
              (busy || resolvedSelected.length === 0) && { opacity: 0.55 },
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Ionicons name="cart" size={16} color={COLORS.white} />
                <Text style={styles.primaryBtnTxt}>Add Build to Cart</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.secRow}>
          <Pressable onPress={handleSaveBuildToList} style={styles.secBtn}>
            <Ionicons name="bookmark-outline" size={15} color={COLORS.ink} />
            <Text style={styles.secBtnTxt}>Save to Build List</Text>
          </Pressable>
          <Pressable
            onPress={handleSendCustomQuote}
            style={[styles.secBtn, { borderColor: COLORS.navy }]}
          >
            <Ionicons name="construct-outline" size={15} color={COLORS.navy} />
            <Text style={[styles.secBtnTxt, { color: COLORS.navy }]}>Request Bundle Deal →</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 24, gap: 13 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 10,
  },
  modSection: {
    gap: 8,
  },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  hullRow: { gap: 8, paddingRight: 24 },
  hullChip: {
    width: 172,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  hullChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  hullMake: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  hullName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  hullStock: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.mono,
    fontSize: 10.5,
    marginTop: 2,
  },
  telemetryCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  telemetryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  telCell: {
    width: '50%',
    padding: 12,
    borderBottomWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  telLbl: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  telVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  telFoot: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: COLORS.photoStage,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  telSubtotal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    fontWeight: '700',
  },
  telNote: {
    marginTop: 5,
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  modRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    minHeight: 52,
  },
  modRowActive: {
    borderColor: COLORS.navy,
    backgroundColor: COLORS.blueSoft,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.xs,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  modTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  modGain: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.mono,
    fontSize: 11.5,
    marginTop: 2,
  },
  stickyFooter: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  stickyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stickySummary: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stickySub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  primaryBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
  },
  primaryBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  secRow: { flexDirection: 'row', gap: 8 },
  secBtn: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
  },
  secBtnTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
});
