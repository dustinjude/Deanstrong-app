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
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import { fetchProductsByHandles, ProductSummary } from '../src/lib/shopify';
import { REFLASH_FORM_MODS, REFLASH_TIERS } from '../src/lib/storeCatalog';
import { computeDealerNet, formatMoney } from '../src/lib/pricing';
import { ReflashSpecSubmission, useAppState } from '../src/context/AppStateContext';
import { emailShop, handOffMessage, HandOffResult } from '../src/lib/sendToShop';

// The same choices the website's Reflash Order Form offers.
const MAKES = ['Yamaha', 'Sea-Doo', 'Kawasaki'];
const FUELS = ['93 Octane Pump Gas', '91 Octane Pump Gas', 'E85 Ethanol', 'VP / Sunoco Race Fuel (100+)'];

function skiLine(rec: Pick<ReflashSpecSubmission, 'skiYear' | 'make' | 'hullModel'>) {
  const model = rec.hullModel.trim();
  const make = rec.make.trim();
  const withMake =
    make && !model.toLowerCase().startsWith(make.toLowerCase()) ? `${make} ${model}` : model;
  return [rec.skiYear.trim(), withMake].filter(Boolean).join(' ');
}

function specSheetText(rec: ReflashSpecSubmission) {
  return [
    `ECU BENCH SPEC SHEET (${rec.id})`,
    `Order #: ${rec.orderNumber || 'Not ordered yet'}`,
    `Name: ${rec.fullName}`,
    `Phone: ${rec.phone || '-'}`,
    `Email: ${rec.email || '-'}`,
    `Watercraft: ${skiLine(rec)}`,
    `Fuel: ${rec.fuelOctane}`,
    `Riding location & water: ${rec.waterConditions || '-'}`,
    `Mods: ${rec.mods.join(', ') || 'Stock / none'}`,
    `Notes: ${rec.notes || '-'}`,
    '',
    'Ship the ECU to:',
    ...SHOP_CONFIG.ecuShipTo,
    `Phone: ${SHOP_CONFIG.phoneDisplay}`,
  ].join('\n');
}

export default function ReflashCenterScreen() {
  const router = useRouter();
  const {
    dealerEnabled,
    activeSki,
    activePlatform,
    addProductToCart,
    reflashSubmissions,
    saveReflashSpecSheet,
    requestAccountSection,
  } = useAppState();

  const [productMap, setProductMap] = useState<Record<string, ProductSummary>>({});
  const [addingHandle, setAddingHandle] = useState<string | null>(null);

  // Mail-in ECU spec sheet (mirrors deanstrong.cc/pages/reflash-order-form)
  const [orderNumber, setOrderNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [skiYear, setSkiYear] = useState(activeSki?.year ?? '');
  const [make, setMake] = useState<string>(activePlatform?.make ?? '');
  const [hullModel, setHullModel] = useState(activePlatform?.shortName ?? '');
  const [fuelOctane, setFuelOctane] = useState('');
  const [waterConditions, setWaterConditions] = useState('');
  const [mods, setMods] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<ReflashSpecSubmission | null>(
    reflashSubmissions[0] || null
  );
  const [handOff, setHandOff] = useState<HandOffResult | null>(null);

  useEffect(() => {
    fetchProductsByHandles(REFLASH_TIERS.map((t) => t.handle))
      .then(setProductMap)
      .catch(() => {});
  }, []);

  const suggestedTierId = useMemo(
    () =>
      activePlatform
        ? (REFLASH_TIERS.find((t) => t.platformIds.includes(activePlatform.id))?.id ?? null)
        : null,
    [activePlatform]
  );

  const orderedTiers = useMemo(
    () =>
      [...REFLASH_TIERS].sort(
        (a, b) => Number(b.id === suggestedTierId) - Number(a.id === suggestedTierId)
      ),
    [suggestedTierId]
  );

  const toggleMod = (mod: string) => {
    setMods((prev) => (prev.includes(mod) ? prev.filter((x) => x !== mod) : [...prev, mod]));
  };

  const handleAddReflash = async (handle: string) => {
    const prod = productMap[handle];
    if (!prod?.primaryVariantId || prod.variants.length > 1 || !prod.availableForSale) {
      router.push(`/product/${encodeURIComponent(handle)}`);
      return;
    }
    setAddingHandle(handle);
    try {
      await addProductToCart(prod, prod.primaryVariantId, 1, 'mail-in');
    } finally {
      setAddingHandle(null);
    }
  };

  const sendSheet = async (rec: ReflashSpecSubmission) => {
    const subject = `ECU Reflash Spec Sheet: ${skiLine(rec)}${
      rec.orderNumber ? ` (Order ${rec.orderNumber})` : ''
    }`;
    const body = `Hi Dean Strong bench team,\n\nHere is the spec sheet for my ECU.\n\n${specSheetText(
      rec
    )}\n\nSent from the Dean Strong app`;
    setHandOff(await emailShop(subject, body));
  };

  const handleSubmitSpec = async () => {
    if (!fullName.trim()) {
      setFormError('Add your name.');
      return;
    }
    if (!phone.trim() && !email.trim()) {
      setFormError('Add a phone number or email so the bench can reach you.');
      return;
    }
    if (!make || !hullModel.trim()) {
      setFormError('Choose your watercraft make and enter the hull model.');
      return;
    }
    if (!fuelOctane) {
      setFormError('Choose the fuel you run. The tune is built for it.');
      return;
    }
    setFormError(null);
    const saved = saveReflashSpecSheet({
      orderNumber: orderNumber.trim(),
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      skiYear: skiYear.trim(),
      make,
      hullModel: hullModel.trim(),
      fuelOctane,
      waterConditions: waterConditions.trim(),
      mods,
      notes: notes.trim(),
    });
    setLastSaved(saved);
    await sendSheet(saved);
  };

  const handleShareSlip = async (rec: ReflashSpecSubmission) => {
    try {
      await Share.share({
        title: 'ECU Bench Box Slip',
        message: `${specSheetText(rec)}\n\nWrite your order number on the outside of the box.`,
      });
    } catch {
      // The share sheet was unavailable; the slip is still on screen.
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader
        showBack
        title="ECU Reflash & Spec Sheet"
        subtitle="Compare Tunes · Mail-In Spec Sheet"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
            <Text style={styles.vaultTitle}>Have a Dean Strong ECU Code?</Text>
            <Text style={styles.vaultSub}>
              Save it in My ECU Codes so it&apos;s handy when you call the shop.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.inkSoft} />
        </Pressable>

        {/* Reflash Comparison Table */}
        <View style={styles.section}>
          <Text style={styles.eyebrow}>DEAN&apos;S TEAM BENCH TUNES</Text>
          <Text style={styles.sectionTitle}>Find Your Reflash Level</Text>
          {orderedTiers.map((tier) => {
            const prod = productMap[tier.handle];
            const msrp = prod?.price ?? tier.fallbackPrice;
            const dealer = computeDealerNet(msrp, tier.dealerEcuEligible ? ['ecu'] : []);
            const showDealer = dealerEnabled && dealer.hasDealerDiscount;
            const suggested = Boolean(activePlatform) && tier.id === suggestedTierId;

            return (
              <View key={tier.id} style={[styles.tierCard, suggested && styles.tierCardActive]}>
                {suggested && activePlatform ? (
                  <View style={styles.matchPill}>
                    <Ionicons name="checkmark-circle" size={12} color={COLORS.green} />
                    <Text style={styles.matchPillTxt}>
                      SUGGESTED FOR YOUR {activePlatform.shortName.toUpperCase()} · CHECK SUPPORTED
                      YEARS
                    </Text>
                  </View>
                ) : null}

                <View style={styles.tierTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tierTitle}>{prod?.title || tier.tierName}</Text>
                    <Text style={styles.tierPrice}>
                      {formatMoney(showDealer ? dealer.dealerPrice : msrp)}
                      {showDealer ? `  (${dealer.badge} preview)` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => router.push(`/product/${encodeURIComponent(tier.handle)}`)}
                    style={styles.tierInspect}
                  >
                    <Text style={styles.tierInspectTxt}>Details</Text>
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
                  <View style={styles.specRow}>
                    <Text style={styles.specKey}>TURNAROUND</Text>
                    <Text style={styles.specVal}>{tier.turnaround}</Text>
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
                      <Text style={styles.tierAddTxt}>
                        {prod && prod.variants.length > 1
                          ? 'Choose Options'
                          : prod && !prod.availableForSale
                            ? 'Sold Out · View Details'
                            : 'Add Bench Flash to Cart'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Mail-In ECU Spec Sheet */}
        <View style={styles.formCard}>
          <Text style={styles.eyebrow}>AFTER YOU ORDER</Text>
          <Text style={styles.sectionTitle}>Mail-In ECU Spec Sheet</Text>
          <Text style={styles.formSub}>
            Every tune is built to your ski, fuel and mods. Fill this in and email it to the shop,
            then ship your stock ECU (the module alone) to the address below.
          </Text>
          <View style={styles.shipToBox}>
            {SHOP_CONFIG.ecuShipTo.map((line) => (
              <Text key={line} style={styles.shipToLine}>
                {line}
              </Text>
            ))}
            <Text style={styles.shipToHint}>
              Write your order number on the outside of the box, pad the ECU in anti-static or
              bubble wrap, and insure it for $1,200+.
            </Text>
          </View>

          <Text style={styles.lbl}>Order Number</Text>
          <TextInput
            value={orderNumber}
            onChangeText={setOrderNumber}
            placeholder="From your order confirmation email"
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
                placeholder="Your phone"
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

          <Text style={styles.lbl}>Watercraft Make *</Text>
          <View style={styles.modsWrap}>
            {MAKES.map((m) => {
              const on = make === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMake(m)}
                  style={[styles.modChip, on && styles.modChipActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.modChipTxt, on && styles.modChipTxtActive]}>{m}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.twoCol}>
            <View style={{ width: 82 }}>
              <Text style={styles.lbl}>Ski Year</Text>
              <TextInput
                value={skiYear}
                onChangeText={(t) => setSkiYear(t.replace(/\D/g, '').slice(0, 4))}
                placeholder="Year"
                placeholderTextColor={COLORS.muted}
                keyboardType="number-pad"
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.lbl}>Hull Model *</Text>
              <TextInput
                value={hullModel}
                onChangeText={setHullModel}
                placeholder="e.g. GP1800R SVHO"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.lbl}>Fuel Octane *</Text>
          <View style={styles.modsWrap}>
            {FUELS.map((f) => {
              const on = fuelOctane === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFuelOctane(f)}
                  style={[styles.modChip, on && styles.modChipActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.modChipTxt, on && styles.modChipTxtActive]}>{f}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.lbl}>Riding Location &amp; Water Conditions</Text>
          <TextInput
            value={waterConditions}
            onChangeText={setWaterConditions}
            placeholder="e.g. Central Florida lakes, freshwater, summer heat"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />

          <Text style={styles.lbl}>Installed Hardware</Text>
          <View style={styles.modsWrap}>
            {REFLASH_FORM_MODS.map((m) => {
              const on = mods.includes(m);
              return (
                <Pressable
                  key={m}
                  onPress={() => toggleMod(m)}
                  style={[styles.modChip, on && styles.modChipActive]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                >
                  <Text style={[styles.modChipTxt, on && styles.modChipTxtActive]}>{m}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.lbl}>Target RPM, Supercharger Wheel Size, or Notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. RIVA R4 wheel, 9,300 RPM target"
            placeholderTextColor={COLORS.muted}
            multiline
            style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
          />

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}

          <Pressable onPress={handleSubmitSpec} style={styles.submitBtn}>
            <Ionicons name="mail-outline" size={16} color={COLORS.white} />
            <Text style={styles.submitBtnTxt}>Save &amp; Email to the Bench</Text>
          </Pressable>
          <Text style={styles.formSub}>
            Opens your email app addressed to {SHOP_CONFIG.supportEmail}. Nothing is sent until
            you press Send.
          </Text>
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(SHOP_CONFIG.reflashFormUrl).catch(() => {})}
            hitSlop={6}
            accessibilityRole="link"
          >
            <Text style={styles.linkTxt}>Prefer the website? Open the Reflash Order Form →</Text>
          </Pressable>
        </View>

        {lastSaved ? (
          <View style={styles.slipCard}>
            <View style={styles.slipHead}>
              <Text style={styles.eyebrow}>SAVED ON THIS PHONE</Text>
              <Text style={styles.slipId}>{lastSaved.id}</Text>
            </View>
            <Text style={styles.slipTitle}>{skiLine(lastSaved)}</Text>
            <Text style={styles.slipMeta}>
              {lastSaved.fullName} · {lastSaved.fuelOctane}
              {lastSaved.orderNumber ? ` · Order ${lastSaved.orderNumber}` : ''}
            </Text>
            <Text style={styles.slipMeta}>
              Mods: {lastSaved.mods.join(', ') || 'Stock / none'}
            </Text>
            {handOff ? <Text style={styles.slipMeta}>{handOffMessage(handOff)}</Text> : null}
            <View style={styles.twoCol}>
              <Pressable
                onPress={() => sendSheet(lastSaved)}
                style={[styles.shareSlipBtn, { flex: 1, backgroundColor: COLORS.navy }]}
              >
                <Ionicons name="mail-outline" size={15} color={COLORS.white} />
                <Text style={styles.shareSlipTxt}>Email to Shop</Text>
              </Pressable>
              <Pressable
                onPress={() => handleShareSlip(lastSaved)}
                style={[styles.shareSlipBtn, { flex: 1 }]}
              >
                <Ionicons name="share-outline" size={15} color={COLORS.white} />
                <Text style={styles.shareSlipTxt}>Share Box Slip</Text>
              </Pressable>
            </View>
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
  shipToBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 1,
  },
  shipToLine: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  shipToHint: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 6,
  },
  formError: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  linkTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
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
