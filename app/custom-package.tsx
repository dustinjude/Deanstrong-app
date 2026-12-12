import React, { useEffect, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../src/theme/tokens';
import { CommandHeader } from '../src/components/CommandHeader';
import { useAppState } from '../src/context/AppStateContext';
import { PWC_PLATFORMS } from '../src/lib/pwcData';
import type { CustomPackageRequest } from '../src/lib/communityData';
import { emailShop, handOffMessage, HandOffResult } from '../src/lib/sendToShop';

function packageEmail(req: CustomPackageRequest) {
  const subject = `Custom Package Request: ${[req.year, req.watercraft].filter(Boolean).join(' ')}`;
  const body = [
    'Hi Dean Strong team,',
    '',
    'Please put together a custom performance package for my ski:',
    '',
    `Watercraft: ${[req.year, req.watercraft].filter(Boolean).join(' ')}`,
    `Current setup: ${req.currentSetup}`,
    `Goal: ${req.goal} (${req.targetMph})`,
    `Fuel: ${req.fuelType}`,
    `Budget: ${req.budget}`,
    ...(req.riderName ? [`Name: ${req.riderName}`] : []),
    `Best contact: ${req.contact}`,
    '',
    'Sent from the Dean Strong app',
  ].join('\n');
  return { subject, body };
}

const CURRENT_MOD_CHIPS = [
  'Stock OEM',
  'Power Filter / Intake',
  'ECU Reflash',
  'Intercooler Upgrade',
  'Blow-Off Valve',
  'Rear Exhaust',
  'Solas Impeller',
  'R4 Supercharger Wheel',
  'Oil Catch Can',
  'Fuel / Injectors',
];

const GOAL_CHIPS = [
  { label: '75–80 MPH Reliable Rec', mph: '75–80 MPH' },
  { label: '80–85 MPH Pump Gas', mph: '80–85 MPH' },
  { label: '85–90+ MPH Race Build', mph: '90+ MPH' },
  { label: 'Harder Holeshot / Buoy', mph: 'Max Accel' },
  { label: 'Cooler Intake / Endurance', mph: 'Zero Heat Soak' },
];

const FUEL_OPTIONS = ['91 / 93 Pump Gas', 'E85 / Race Fuel', 'Open to Advice'];
const BUDGET_OPTIONS = ['Under $1,500', '$1,500–$3,000', '$3,000–$5,000', '$5,000+ Full Build', 'Best Deal Possible'];

export default function CustomPackageScreen() {
  const {
    activeSki,
    activePlatform,
    rewardsEmail,
    customRequests,
    saveCustomPackageRequest,
    markCustomPackageEmailed,
    prefillCustomQuote,
    setPrefillCustomQuote,
  } = useAppState();

  const [watercraft, setWatercraft] = useState(activePlatform?.name ?? '');
  const [year, setYear] = useState(activeSki?.year ?? '');
  const [selectedMods, setSelectedMods] = useState<string[]>([]);
  const [extraSetupNotes, setExtraSetupNotes] = useState(prefillCustomQuote || '');
  const [goalIdx, setGoalIdx] = useState(1);
  const [fuelType, setFuelType] = useState(FUEL_OPTIONS[0]);
  const [budget, setBudget] = useState(BUDGET_OPTIONS[4]);
  const [riderName, setRiderName] = useState('');
  const [contact, setContact] = useState(rewardsEmail || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<CustomPackageRequest | null>(null);
  const [handOff, setHandOff] = useState<HandOffResult | null>(null);

  useEffect(() => {
    if (prefillCustomQuote) {
      setExtraSetupNotes(prefillCustomQuote);
      setPrefillCustomQuote(null);
    }
  }, [prefillCustomQuote, setPrefillCustomQuote]);

  const toggleMod = (mod: string) => {
    setSelectedMods((prev) => {
      if (mod === 'Stock OEM') return prev.includes(mod) ? [] : ['Stock OEM'];
      if (prev.includes(mod)) return prev.filter((m) => m !== mod);
      return [...prev.filter((m) => m !== 'Stock OEM'), mod];
    });
  };

  const chosenGoal = GOAL_CHIPS[goalIdx] || GOAL_CHIPS[0];

  const sendRequest = async (req: CustomPackageRequest) => {
    const { subject, body } = packageEmail(req);
    const result = await emailShop(subject, body);
    if (result === 'email' || result === 'shared') markCustomPackageEmailed(req.id, result);
    setLastRequest(req);
    setHandOff(result);
  };

  const handleSubmit = async () => {
    if (!watercraft.trim()) {
      setErrorMsg('Add your watercraft’s make and model.');
      return;
    }
    if (!contact.trim()) {
      setErrorMsg('Add your phone number or email so the shop can reply with your package quote.');
      return;
    }
    setErrorMsg(null);
    const setupSummary = [...selectedMods, extraSetupNotes.trim()].filter(Boolean).join(', ');
    const created = saveCustomPackageRequest({
      watercraft: watercraft.trim(),
      year: year.trim(),
      currentSetup: setupSummary || 'Not listed',
      goal: chosenGoal.label,
      targetMph: chosenGoal.mph,
      fuelType,
      budget,
      riderName: riderName.trim(),
      contact: contact.trim(),
    });
    await sendRequest(created);
  };

  return (
    <SafeAreaView style={styles.safeTop} edges={['top', 'bottom']}>
      <CommandHeader
        showBack
        title="Custom Package"
        subtitle="Winter Park Race Team Quote Builder"
      />

      <ScrollView style={styles.canvas} contentContainerStyle={styles.content}>
        {/* Hero Pitch Card using Dustin's exact marketing message */}
        <View style={styles.heroCard}>
          <View style={styles.heroRedBar} />
          <View style={styles.heroBadge}>
            <Ionicons name="speedometer-outline" size={12} color={COLORS.navy} />
            <Text style={styles.heroBadgeText}>BUILT BY WINTER PARK RACE TECHS</Text>
          </View>
          <Text style={styles.heroTitle}>Let us build a custom package for you</Text>
          <Text style={styles.heroCopy}>
            Tell us your current setup and goal and our team will get you the best deal to get there.
          </Text>
          <View style={styles.heroPerksRow}>
            <View style={styles.perkItem}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
              <Text style={styles.perkTxt}>Matched Parts</Text>
            </View>
            <View style={styles.perkItem}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
              <Text style={styles.perkTxt}>Bundle Savings</Text>
            </View>
            <View style={styles.perkItem}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.green} />
              <Text style={styles.perkTxt}>Direct Tech Advice</Text>
            </View>
          </View>
        </View>

        {lastRequest && handOff ? (
          <View style={styles.successCard}>
            <Ionicons
              name={handOff === 'email' || handOff === 'shared' ? 'mail-open-outline' : 'alert-circle'}
              size={22}
              color={handOff === 'email' || handOff === 'shared' ? COLORS.navy : COLORS.amberDark}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.successTitle}>
                {handOff === 'email'
                  ? 'One more step: press Send'
                  : handOff === 'shared'
                    ? 'Request shared'
                    : 'Request saved on this phone'}
              </Text>
              <Text style={styles.successSub}>
                {handOffMessage(handOff)} The shop replies to the contact you gave.
              </Text>
              <View style={styles.successActions}>
                <Pressable onPress={() => sendRequest(lastRequest)} style={styles.emailBtn}>
                  <Ionicons name="mail-outline" size={14} color={COLORS.white} />
                  <Text style={styles.emailBtnText}>Open Email Again</Text>
                </Pressable>
                <Pressable
                  onPress={() => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
                  style={styles.callBtn}
                >
                  <Ionicons name="call-outline" size={14} color={COLORS.navy} />
                  <Text style={styles.callBtnText}>{SHOP_CONFIG.phoneDisplay}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {/* Step 1: Watercraft */}
        <View style={styles.formCard}>
          <Text style={styles.stepTitle}>1. Your Watercraft</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            {PWC_PLATFORMS.map((p) => {
              const active = watercraft === p.name;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setWatercraft(p.name)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>
                    {p.shortName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.twoCol}>
            <View style={{ flex: 2.3 }}>
              <Text style={styles.label}>Make &amp; Model</Text>
              <TextInput
                value={watercraft}
                onChangeText={setWatercraft}
                placeholder="e.g. Yamaha GP1800R SVHO"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
            <View style={{ width: 82 }}>
              <Text style={styles.label}>Year</Text>
              <TextInput
                value={year}
                onChangeText={setYear}
                keyboardType="numeric"
                maxLength={4}
                style={styles.input}
              />
            </View>
          </View>
        </View>

        {/* Step 2: Current Setup */}
        <View style={styles.formCard}>
          <Text style={styles.stepTitle}>2. Tell Us Your Current Setup</Text>
          <Text style={styles.stepHint}>Tap everything already installed on your ski:</Text>
          <View style={styles.wrapChips}>
            {CURRENT_MOD_CHIPS.map((mod) => {
              const active = selectedMods.includes(mod);
              return (
                <Pressable
                  key={mod}
                  onPress={() => toggleMod(mod)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{mod}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Extra Setup Details / Current MPH (Optional)</Text>
          <TextInput
            value={extraSetupNotes}
            onChangeText={setExtraSetupNotes}
            placeholder="e.g. Running 74 MPH right now with RIVA filter & 13/18 prop"
            placeholderTextColor={COLORS.muted}
            multiline
            style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
          />
        </View>

        {/* Step 3: Goal & Fuel */}
        <View style={styles.formCard}>
          <Text style={styles.stepTitle}>3. Your Speed &amp; Riding Goal</Text>
          <View style={styles.goalList}>
            {GOAL_CHIPS.map((g, idx) => {
              const active = idx === goalIdx;
              return (
                <Pressable
                  key={g.label}
                  onPress={() => setGoalIdx(idx)}
                  style={[styles.goalRow, active && styles.goalRowActive]}
                >
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={17}
                    color={active ? COLORS.navy : COLORS.muted}
                  />
                  <Text style={[styles.goalTxt, active && styles.goalTxtActive]}>{g.label}</Text>
                  <View style={[styles.mphBadge, active && styles.mphBadgeActive]}>
                    <Text style={[styles.mphBadgeTxt, active && styles.mphBadgeTxtActive]}>
                      {g.mph}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Fuel You Plan to Run</Text>
          <View style={styles.twoColGrid}>
            {FUEL_OPTIONS.map((f) => {
              const active = fuelType === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFuelType(f)}
                  style={[styles.gridChip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{f}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Step 4: Budget & Contact */}
        <View style={styles.formCard}>
          <Text style={styles.stepTitle}>4. Target Budget &amp; Contact</Text>
          <View style={styles.twoColGrid}>
            {BUDGET_OPTIONS.map((b) => {
              const active = budget === b;
              return (
                <Pressable
                  key={b}
                  onPress={() => setBudget(b)}
                  style={[styles.gridChip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{b}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Your Name</Text>
              <TextInput
                value={riderName}
                onChangeText={setRiderName}
                placeholder="Your full name"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
            <View style={{ flex: 1.3 }}>
              <Text style={styles.label}>Phone or Email *</Text>
              <TextInput
                value={contact}
                onChangeText={setContact}
                placeholder="Phone # or email"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
                style={styles.input}
              />
            </View>
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.amberDark} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            style={({ pressed }) => [styles.submitBtn, pressed && styles.pressed]}
          >
            <Ionicons name="mail-outline" size={17} color={COLORS.white} />
            <Text style={styles.submitBtnText}>Email My Request to the Shop</Text>
          </Pressable>
          <Text style={styles.stepHint}>
            Opens your email app with everything filled in, addressed to {SHOP_CONFIG.supportEmail}.
            Nothing is sent until you press Send. A copy stays on this phone.
          </Text>
        </View>

        {/* Previous Requests */}
        {customRequests.length > 0 ? (
          <View style={styles.historyBlock}>
            <Text style={styles.historyTitle}>
              Saved on This Phone ({customRequests.length})
            </Text>
            {customRequests.map((req) => (
              <View key={req.id} style={styles.historyCard}>
                <View style={styles.historyTop}>
                  <Text style={styles.historySki}>
                    {[req.year, req.watercraft].filter(Boolean).join(' ')}
                  </Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillTxt}>{req.status}</Text>
                  </View>
                </View>
                <Text style={styles.historyLine}>
                  Goal: {req.goal} · {req.fuelType} · {req.budget}
                </Text>
                <Text style={styles.historySetup}>Setup: {req.currentSetup}</Text>
                <Text style={styles.historyMeta}>
                  Saved {req.createdAt} · Contact: {req.contact}
                </Text>
                <Pressable
                  onPress={() => sendRequest(req)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Email the ${req.year} ${req.watercraft} request to the shop`}
                >
                  <Text style={styles.historyEmailLink}>Email this request →</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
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
  content: {
    padding: 14,
    gap: 13,
    paddingBottom: 38,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  heroRedBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.red,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C7D6EE',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.xs,
  },
  heroBadgeText: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  heroTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 25,
    fontWeight: '700',
    lineHeight: 27,
  },
  heroCopy: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroPerksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 2,
  },
  perkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  perkTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  successCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    padding: 13,
  },
  successTitle: {
    color: COLORS.green,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '700',
  },
  successSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  successActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  emailBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  emailBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  callBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  callBtnText: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    fontWeight: '700',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  stepTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  stepHint: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: -4,
  },
  chipsScroll: {
    gap: 7,
    paddingRight: 14,
  },
  wrapChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  gridChip: {
    width: '48.7%',
    minHeight: 42,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 38,
    justifyContent: 'center',
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
  },
  chipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  chipTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  chipTxtActive: {
    color: COLORS.white,
    fontWeight: '700',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  label: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 4,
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
    fontSize: 13,
  },
  goalList: {
    gap: 7,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 46,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  goalRowActive: {
    backgroundColor: COLORS.blueSoft,
    borderColor: COLORS.navy,
  },
  goalTxt: {
    flex: 1,
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  goalTxtActive: {
    color: COLORS.navy,
    fontWeight: '700',
  },
  mphBadge: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  mphBadgeActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  mphBadgeTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  mphBadgeTxtActive: {
    color: COLORS.white,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBright,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: COLORS.amberDark,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  submitBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    marginTop: 2,
  },
  submitBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    fontWeight: '700',
  },
  historyBlock: {
    gap: 8,
  },
  historyTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    lineHeight: 21,
    fontWeight: '700',
  },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 5,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  historySki: {
    flex: 1,
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  statusPill: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  statusPillTxt: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  historyLine: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  historySetup: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  historyMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  historyEmailLink: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  pressed: {
    opacity: 0.82,
  },
});
