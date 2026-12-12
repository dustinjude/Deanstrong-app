import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import { fetchProductsByHandles, ProductSummary } from '../src/lib/shopify';
import { REFLASH_FORM_MODS, REFLASH_TIERS } from '../src/lib/storeCatalog';
import { computeDealerNet, formatMoney } from '../src/lib/pricing';
import { ReflashSpecSubmission, useAppState } from '../src/context/AppStateContext';

export default function ReflashCenterScreen() {
  const router = useRouter();
  const {
    dealerEnabled,
    activeSki,
    activePlatform,
    addProductToCart,
    reflashSubmissions,
    submitReflashSpecForm,
    requestAccountSection,
    showToast,
  } = useAppState();

  const [productMap, setProductMap] = useState<Record<string, ProductSummary>>({});
  const [addingHandle, setAddingHandle] = useState<string | null>(null);

  // Mail-In ECU Spec Form state
  const [orderNumber, setOrderNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [skiYear, setSkiYear] = useState(activeSki.year || '2024');
  const [make, setMake] = useState(
    activePlatform.make === 'Sea-Doo'
      ? 'Sea-Doo'
      : activePlatform.make === 'Kawasaki'
      ? 'Kawasaki'
      : 'Yamaha'
  );
  const [hullModel, setHullModel] = useState(activePlatform.name);
  const [fuelOctane, setFuelOctane] = useState('93 Pump Gas');
  const [waterConditions, setWaterConditions] = useState('Freshwater Lake · 85°F');
  const [mods, setMods] = useState<string[]>(['Cold Air Intake']);
  const [notes, setNotes] = useState('');
  const [lastSaved, setLastSaved] = useState<ReflashSpecSubmission | null>(
    reflashSubmissions[0] || null
  );

  useEffect(() => {
    fetchProductsByHandles(REFLASH_TIERS.map((t) => t.handle))
      .then(setProductMap)
      .catch(() => {});
  }, []);

  const orderedTiers = useMemo(() => {
    const score = (id: string, name: string) => {
      const m = activePlatform.make;
      const pName = activePlatform.name.toLowerCase();
      if (m === 'Sea-Doo' && (id.includes('seadoo') || name.includes('Sea-Doo'))) return 0;
      if (m === 'Yamaha') {
        if (pName.includes('svho') && id === 'svho') return 0;
        if (!pName.includes('svho') && id === 'ho-sho') return 0;
        if (name.includes('Yamaha')) return 1;
      }
      return 2;
    };
    return [...REFLASH_TIERS].sort(
      (a, b) => score(a.id, a.tierName) - score(b.id, b.tierName)
    );
  }, [activePlatform]);

  const toggleMod = (mod: string) => {
    setMods((prev) => (prev.includes(mod) ? prev.filter((x) => x !== mod) : [...prev, mod]));
  };

  const handleAddReflash = async (handle: string) => {
    const prod = productMap[handle];
    if (!prod?.primaryVariantId) {
      router.push(`/product/${encodeURIComponent(handle)}`);
      return;
    }
    setAddingHandle(handle);
    try {
      await addProductToCart(prod, prod.primaryVariantId, 1, 'bench');
    } finally {
      setAddingHandle(null);
    }
  };

  const handleSubmitSpec = () => {
    if (!fullName.trim() || !hullModel.trim()) {
      showToast('Enter your name and hull model so our bench team can match your map.');
      return;
    }
    const saved = submitReflashSpecForm({
      orderNumber: orderNumber.trim() || 'PENDING-ORDER',
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      skiYear: skiYear.trim(),
      make: make.trim(),
      hullModel: hullModel.trim(),
      fuelOctane: fuelOctane.trim(),
      waterConditions: waterConditions.trim(),
      mods,
      notes: notes.trim(),
    });
    setLastSaved(saved);
  };

  const handleShareSlip = async (rec: ReflashSpecSubmission) => {
    await Share.share({
      message: `DEAN STRONG ECU MAIL-IN SPEC SHEET (${rec.id})\nShip ECU to: ${SHOP_CONFIG.shopAddress}\nOrder #: ${rec.orderNumber}\nRider: ${rec.fullName} (${rec.phone || rec.email})\nSki: ${rec.skiYear} ${rec.make} ${rec.hullModel}\nFuel: ${rec.fuelOctane}\nMods: ${rec.mods.join(', ') || 'Stock'}\nNotes: ${rec.notes || 'None'}`,
    }).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="ECU Reflash & Spec Sheet"
        subtitle="Compare Tunes · Mail-In Winter Park Form"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 4-Digit Vault Quick Jump */}
        <Pressable
          onPress={() => {
            requestAccountSection('ecu');
            router.push('/(tabs)/account');
          }}
          style={styles.vaultBanner}
        >
          <View style={styles.vaultIcon}>
            <Ionicons name="hardware-chip" size={18} color={COLORS.navy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.vaultTitle}>Already Have a 4-Digit ECU Code?</Text>
            <Text style={styles.vaultSub}>
              Open your 4-Digit ECU Reflash Vault in Account to inspect saved maps &amp; RPM limits.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.inkSoft} />
        </Pressable>

        {/* Reflash Comparison Table */}
        <View style={styles.section}>
          <Text style={styles.eyebrow}>WORLD-CHAMPION BENCH TUNES</Text>
          <Text style={styles.sectionTitle}>Find Your Reflash Level</Text>
          {orderedTiers.map((tier, idx) => {
            const prod = productMap[tier.handle];
            const msrp = prod?.price ?? tier.fallbackPrice;
            const dealer = computeDealerNet(msrp, tier.dealerEcuEligible ? ['ecu'] : []);
            const showDealer = dealerEnabled && dealer.hasDealerDiscount;
            const isActiveMatch =
              idx === 0 &&
              ((activePlatform.make === 'Sea-Doo' && tier.id.includes('seadoo')) ||
                (activePlatform.make === 'Yamaha' && tier.tierName.includes('Yamaha')));

            return (
              <View
                key={tier.id}
                style={[styles.tierCard, isActiveMatch && styles.tierCardActive]}
              >
                {isActiveMatch ? (
                  <View style={styles.matchPill}>
                    <Ionicons name="checkmark-circle" size={12} color={COLORS.green} />
                    <Text style={styles.matchPillTxt}>
                      MATCHES YOUR ACTIVE SKI ({activePlatform.shortName.toUpperCase()})
                    </Text>
                  </View>
                ) : null}

                <View style={styles.tierTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tierTitle}>{prod?.title || tier.tierName}</Text>
                    <Text style={styles.tierPrice}>
                      {formatMoney(showDealer ? dealer.dealerPrice : msrp)}
                      {showDealer ? `  (${dealer.badge})` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => router.push(`/product/${encodeURIComponent(tier.handle)}`)}
                    style={styles.tierInspect}
                  >
                    <Text style={styles.tierInspectTxt}>Inspect</Text>
                  </Pressable>
                </View>

                <View style={styles.specRows}>
                  <View style={styles.specRow}>
                    <Text style={styles.specKey}>BUILT FOR</Text>
                    <Text style={styles.specVal}>{tier.builtFor}</Text>
                  </View>
                  <View style={styles.specRow}>
                    <Text style={styles.specKey}>FUEL</Text>
                    <Text style={styles.specVal}>{tier.fuel}</Text>
                  </View>
                  <View style={styles.specRow}>
                    <Text style={styles.specKey}>PARTS NEEDED</Text>
                    <Text style={styles.specVal}>{tier.partsNeeded}</Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => handleAddReflash(tier.handle)}
                  disabled={addingHandle === tier.handle}
                  style={styles.tierAddBtn}
                >
                  {addingHandle === tier.handle ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <>
                      <Ionicons name="flash" size={15} color={COLORS.white} />
                      <Text style={styles.tierAddTxt}>Add Bench Flash to Cart</Text>
                    </>
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Mail-In ECU Spec Form */}
        <View style={styles.formCard}>
          <Text style={styles.eyebrow}>SHIP TO WINTER PARK BENCH</Text>
          <Text style={styles.sectionTitle}>Mail-In ECU Spec Sheet</Text>
          <Text style={styles.formSub}>
            Mail your ECU to {SHOP_CONFIG.shopAddress}. Complete your hardware sheet below and
            print or slip the Spec ID inside your box for same-day turnaround.
          </Text>

          <Text style={styles.lbl}>Order Number</Text>
          <TextInput
            value={orderNumber}
            onChangeText={setOrderNumber}
            placeholder="#DS-10482 (optional before checkout)"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />

          <Text style={styles.lbl}>Full Name *</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder="Rider or shop name"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Phone Number</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="(407) 555-0192"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@email.com"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{ width: 82 }}>
              <Text style={styles.lbl}>Ski Year</Text>
              <TextInput
                value={skiYear}
                onChangeText={setSkiYear}
                placeholder="2024"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Watercraft Make &amp; Model *</Text>
              <TextInput
                value={hullModel}
                onChangeText={setHullModel}
                placeholder="Yamaha GP1800R SVHO"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Fuel Octane</Text>
              <TextInput
                value={fuelOctane}
                onChangeText={setFuelOctane}
                placeholder="93 Octane"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Water &amp; Climate</Text>
              <TextInput
                value={waterConditions}
                onChangeText={setWaterConditions}
                placeholder="FL Freshwater / 88°F"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.lbl}>Installed Hardware</Text>
          <View style={styles.modsWrap}>
            {REFLASH_FORM_MODS.map((m) => {
              const on = mods.includes(m);
              return (
                <Pressable
                  key={m}
                  onPress={() => toggleMod(m)}
                  style={[styles.modChip, on && styles.modChipActive]}
                >
                  <Text style={[styles.modChipTxt, on && styles.modChipTxtActive]}>{m}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.lbl}>Target RPM, SC Wheel Size, or Notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. RIVA R4 wheel, 9,300 RPM target, TiAL 50mm BOV"
            placeholderTextColor={COLORS.muted}
            multiline
            style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
          />

          <Pressable onPress={handleSubmitSpec} style={styles.submitBtn}>
            <Ionicons name="document-text" size={16} color={COLORS.white} />
            <Text style={styles.submitBtnTxt}>Generate Winter Park Spec Sheet</Text>
          </Pressable>
        </View>

        {lastSaved ? (
          <View style={styles.slipCard}>
            <View style={styles.slipHead}>
              <Text style={styles.eyebrow}>PACKING SLIP READY</Text>
              <Text style={styles.slipId}>{lastSaved.id}</Text>
            </View>
            <Text style={styles.slipTitle}>
              {lastSaved.skiYear} {lastSaved.make} {lastSaved.hullModel}
            </Text>
            <Text style={styles.slipMeta}>
              Rider: {lastSaved.fullName} · Fuel: {lastSaved.fuelOctane}
            </Text>
            <Text style={styles.slipMeta}>
              Mods: {lastSaved.mods.join(', ') || 'Stock hardware'}
            </Text>
            <Pressable onPress={() => handleShareSlip(lastSaved)} style={styles.shareSlipBtn}>
              <Ionicons name="share-outline" size={15} color={COLORS.white} />
              <Text style={styles.shareSlipTxt}>Print / Share ECU Packing Slip</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 38, gap: 14 },
  vaultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  vaultIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  vaultSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  section: { gap: 10 },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  tierCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 10,
  },
  tierCardActive: {
    borderColor: COLORS.navy,
  },
  matchPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  matchPillTxt: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  tierTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  tierTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  tierPrice: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  tierInspect: {
    minHeight: 38,
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
  },
  tierInspectTxt: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  specRows: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  specRow: {
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  specKey: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  specVal: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  tierAddBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
  },
  tierAddTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 8,
  },
  formSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  lbl: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 42,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  modsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  modChip: {
    width: '48.7%',
    minHeight: 40,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  modChipTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  modChipTxtActive: { color: COLORS.white },
  submitBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    marginTop: 6,
  },
  submitBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  slipCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.green,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 6,
  },
  slipHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slipId: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  slipTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '700',
  },
  slipMeta: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  shareSlipBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.green,
    borderRadius: RADIUS.sm,
    marginTop: 4,
  },
  shareSlipTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
