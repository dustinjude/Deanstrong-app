import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../theme/tokens';
import { useAppState } from '../context/AppStateContext';

interface EcuReflashVaultPanelProps {
  showMailInSlip?: boolean;
  compactTitle?: boolean;
}

const SAMPLE_CODES = [
  { code: '3190', tag: 'RXP-X 325' },
  { code: '5512', tag: 'FX SVHO' },
  { code: '6040', tag: 'VX/FX HO' },
];

export function EcuReflashVaultPanel({
  showMailInSlip = true,
  compactTitle = false,
}: EcuReflashVaultPanelProps) {
  const router = useRouter();
  const {
    activeSki,
    activePlatform,
    ecuFlashes,
    activeEcuCode,
    setActiveEcuCode,
    linkEcuFlashByCode,
    saveBenchEcuFlash,
    requestShopFilter,
  } = useAppState();

  const [lookupCode, setLookupCode] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [loaderOpen, setLoaderOpen] = useState(false);

  // Shop Bench Loader form fields (so Dustin's team can load a customer's 4-digit ECU specs)
  const [benchCode, setBenchCode] = useState('');
  const [benchLabel, setBenchLabel] = useState('');
  const [benchHull, setBenchHull] = useState(activePlatform.name);
  const [benchStage, setBenchStage] = useState('Stage 3 · Pump Gas');
  const [benchRpm, setBenchRpm] = useState('8650');
  const [benchBoost, setBenchBoost] = useState('15.5 PSI');
  const [benchOctane, setBenchOctane] = useState('93 Octane Pump Gas');
  const [benchImpeller, setBenchImpeller] = useState('Solas Concord 13/18');
  const [benchMods, setBenchMods] = useState(
    'Cold Air Filter Kit, High-Flow Intercooler, NGK 92038 Plugs @ 0.024"'
  );
  const [benchNotes, setBenchNotes] = useState('');

  const selectedFlash = useMemo(() => {
    return ecuFlashes.find((f) => f.code === activeEcuCode) || ecuFlashes[0];
  }, [ecuFlashes, activeEcuCode]);

  const handleLinkCode = (codeToUse?: string) => {
    const raw = typeof codeToUse === 'string' ? codeToUse : lookupCode;
    const res = linkEcuFlashByCode(raw);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setLookupCode('');
  };

  const handleSaveBenchFlash = () => {
    const cleanCode = benchCode.replace(/\D/g, '').slice(0, 4);
    if (cleanCode.length !== 4) {
      setFeedback({ ok: false, text: 'Assign an exact 4-digit ECU code (e.g. 8842) before saving.' });
      return;
    }
    const parsedMods = benchMods
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    saveBenchEcuFlash({
      code: cleanCode,
      label: benchLabel.trim() || `${benchHull.trim() || 'Custom PWC'} · ${benchStage.trim() || 'Custom Map'}`,
      hullModel: benchHull.trim() || activePlatform.name,
      stage: benchStage.trim() || 'Dean Strong Custom Bench Tune',
      revLimitRpm: Math.max(7000, Number(benchRpm) || 8500),
      boostTargetPsi: benchBoost.trim() || '14.5 PSI',
      fuelOctane: benchOctane.trim() || '93 Octane Pump Gas',
      impellerRec: benchImpeller.trim() || 'Solas Concord 13/18',
      requiredMods: parsedMods.length ? parsedMods : ['Dean Strong Verified Setup'],
      benchDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      technician: "Dean's Team Bench · Winter Park, FL",
      benchNotes:
        benchNotes.trim() ||
        'Loaded via Winter Park ECU Bench Vault. Verify fresh plugs & octane before WOT pulls.',
    });

    setFeedback({ ok: true, text: `Loaded ECU #${cleanCode} specs onto customer profile.` });
    setBenchCode('');
    setBenchLabel('');
    setBenchNotes('');
    setLoaderOpen(false);
  };

  return (
    <View style={styles.wrap}>
      {/* 4-Digit Code Vault Header & Switcher */}
      <View style={[styles.vaultCard, CARD_SHADOW]}>
        <View style={styles.vaultHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.eyebrow}>4-DIGIT ECU REFLASH VAULT</Text>
            <Text style={compactTitle ? styles.titleCompact : styles.title}>
              My ECU Reflash Specs ({ecuFlashes.length})
            </Text>
            <Text style={styles.sub}>
              Pick a 4-digit code assigned by our Winter Park bench to inspect your tune specs.
            </Text>
          </View>
          <View style={styles.codeCounterBadge}>
            <Ionicons name="hardware-chip" size={16} color={COLORS.goldBright} />
            <Text style={styles.codeCounterText}>#{selectedFlash?.code ?? '----'}</Text>
          </View>
        </View>

        {/* Horizontal 4-Digit Code Selector Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.codePillsRow}
        >
          {ecuFlashes.map((flash) => {
            const active = flash.code === selectedFlash?.code;
            return (
              <Pressable
                key={flash.code}
                onPress={() => setActiveEcuCode(flash.code)}
                style={[styles.codePill, active && styles.codePillActive]}
              >
                <View style={styles.codePillTop}>
                  <Ionicons
                    name="flash"
                    size={13}
                    color={active ? COLORS.goldBright : COLORS.red}
                  />
                  <Text style={[styles.codePillNum, active && styles.codePillNumActive]}>
                    #{flash.code}
                  </Text>
                </View>
                <Text
                  style={[styles.codePillSub, active && styles.codePillSubActive]}
                  numberOfLines={2}
                >
                  {flash.stage}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Active 4-Digit Reflash Full Spec Sheet */}
        {selectedFlash ? (
          <View style={styles.specSheet}>
            <View style={styles.specHeader}>
              <View style={styles.specCodeTag}>
                <Text style={styles.specCodeTagText}>CODE #{selectedFlash.code}</Text>
              </View>
              <Text style={styles.specDate}>{selectedFlash.benchDate}</Text>
            </View>

            <Text style={styles.specTitle}>{selectedFlash.label}</Text>
            <Text style={styles.specHull}>
              {selectedFlash.hullModel} · {selectedFlash.stage}
            </Text>

            <View style={styles.specGrid}>
              <View style={styles.specTile}>
                <Text style={styles.specTileLbl}>REV LIMIT</Text>
                <Text style={styles.specTileVal}>
                  {selectedFlash.revLimitRpm.toLocaleString('en-US')} RPM
                </Text>
              </View>
              <View style={styles.specTile}>
                <Text style={styles.specTileLbl}>BOOST TARGET</Text>
                <Text style={styles.specTileVal}>{selectedFlash.boostTargetPsi}</Text>
              </View>
              <View style={styles.specTile}>
                <Text style={styles.specTileLbl}>FUEL OCTANE</Text>
                <Text style={styles.specTileVal}>{selectedFlash.fuelOctane}</Text>
              </View>
              <View style={styles.specTile}>
                <Text style={styles.specTileLbl}>IMPELLER REC</Text>
                <Text style={styles.specTileVal}>{selectedFlash.impellerRec}</Text>
              </View>
            </View>

            <View style={styles.modsBlock}>
              <Text style={styles.modsHeading}>Required Supporting Setup</Text>
              {selectedFlash.requiredMods.map((mod, idx) => (
                <View key={`${selectedFlash.code}-mod-${idx}`} style={styles.modRow}>
                  <Ionicons name="checkmark-circle" size={14} color={COLORS.greenBright} />
                  <Text style={styles.modText}>{mod}</Text>
                </View>
              ))}
            </View>

            <View style={styles.notesBox}>
              <View style={styles.notesHead}>
                <Ionicons name="document-text-outline" size={14} color={COLORS.navy} />
                <Text style={styles.notesHeading}>Winter Park Bench Notes</Text>
              </View>
              <Text style={styles.notesBody}>{selectedFlash.benchNotes}</Text>
              <Text style={styles.notesTech}>Verified by: {selectedFlash.technician}</Text>
            </View>
          </View>
        ) : null}

        {/* Consolidate 4-Digit Flash Code Linking & Bench Loader */}
        <View style={styles.lookupBox}>
          <Text style={styles.lookupTitle}>Add / Link 4-Digit ECU Code</Text>
          <View style={styles.lookupRow}>
            <TextInput
              value={lookupCode}
              onChangeText={(txt) => setLookupCode(txt.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit code (e.g. 3190)"
              placeholderTextColor={COLORS.muted}
              keyboardType="numeric"
              maxLength={4}
              style={styles.lookupInput}
              returnKeyType="done"
              onSubmitEditing={() => handleLinkCode()}
            />
            <Pressable
              onPress={() => handleLinkCode()}
              style={({ pressed }) => [styles.lookupBtn, pressed && styles.pressed]}
            >
              <Text style={styles.lookupBtnText}>Load Code</Text>
            </Pressable>
          </View>

          <View style={styles.sampleRow}>
            <Text style={styles.samplePrefix}>Bench demo codes:</Text>
            {SAMPLE_CODES.map((sc) => (
              <Pressable
                key={sc.code}
                onPress={() => handleLinkCode(sc.code)}
                style={styles.sampleChip}
              >
                <Text style={styles.sampleChipText}>
                  #{sc.code} · {sc.tag}
                </Text>
              </Pressable>
            ))}
          </View>

          {feedback ? (
            <View style={[styles.fbBox, !feedback.ok && styles.fbBoxWarn]}>
              <Ionicons
                name={feedback.ok ? 'checkmark-circle' : 'alert-circle'}
                size={15}
                color={feedback.ok ? COLORS.green : COLORS.amber}
              />
              <Text style={[styles.fbText, !feedback.ok && styles.fbTextWarn]}>
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={() => setLoaderOpen((v) => !v)}
            style={styles.benchLoaderToggle}
          >
            <View style={styles.benchLoaderToggleLeft}>
              <Ionicons name="construct-outline" size={15} color={COLORS.navy} />
              <Text style={styles.benchLoaderToggleText}>
                Winter Park Bench Loader (Shop Staff Upload)
              </Text>
            </View>
            <Ionicons
              name={loaderOpen ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.navy}
            />
          </Pressable>
        </View>

        {loaderOpen ? (
          <View style={styles.benchForm}>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>4-Digit ECU Code *</Text>
                <TextInput
                  value={benchCode}
                  onChangeText={(t) => setBenchCode(t.replace(/\D/g, '').slice(0, 4))}
                  placeholder="e.g. 8842"
                  placeholderTextColor={COLORS.muted}
                  keyboardType="numeric"
                  maxLength={4}
                  style={styles.fInput}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>Rev Limit (RPM)</Text>
                <TextInput
                  value={benchRpm}
                  onChangeText={setBenchRpm}
                  keyboardType="numeric"
                  style={styles.fInput}
                />
              </View>
            </View>

            <Text style={styles.fLabel}>Flash Title / Map Name</Text>
            <TextInput
              value={benchLabel}
              onChangeText={setBenchLabel}
              placeholder="e.g. GP1800R SVHO · Stage 4 E85 Map"
              placeholderTextColor={COLORS.muted}
              style={styles.fInput}
            />

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>Hull Model</Text>
                <TextInput value={benchHull} onChangeText={setBenchHull} style={styles.fInput} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>Boost Target</Text>
                <TextInput value={benchBoost} onChangeText={setBenchBoost} style={styles.fInput} />
              </View>
            </View>

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>Fuel Octane</Text>
                <TextInput value={benchOctane} onChangeText={setBenchOctane} style={styles.fInput} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fLabel}>Impeller Rec</Text>
                <TextInput
                  value={benchImpeller}
                  onChangeText={setBenchImpeller}
                  style={styles.fInput}
                />
              </View>
            </View>

            <Text style={styles.fLabel}>Stage / Setup Summary</Text>
            <TextInput value={benchStage} onChangeText={setBenchStage} style={styles.fInput} />

            <Text style={styles.fLabel}>Required Mods (comma-separated)</Text>
            <TextInput
              value={benchMods}
              onChangeText={setBenchMods}
              multiline
              style={[styles.fInput, { minHeight: 54, textAlignVertical: 'top' }]}
            />

            <Text style={styles.fLabel}>Bench Technician Notes</Text>
            <TextInput
              value={benchNotes}
              onChangeText={setBenchNotes}
              placeholder="AFR verified, plug gap, break-in notes…"
              placeholderTextColor={COLORS.muted}
              multiline
              style={[styles.fInput, { minHeight: 54, textAlignVertical: 'top' }]}
            />

            <Pressable
              onPress={handleSaveBenchFlash}
              style={({ pressed }) => [styles.saveBenchBtn, pressed && styles.pressed]}
            >
              <Ionicons name="cloud-upload-outline" size={16} color={COLORS.white} />
              <Text style={styles.saveBenchBtnText}>Save 4-Digit Flash to Profile</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Mail-In ECU Shipping Worksheet */}
      {showMailInSlip ? (
        <View style={[styles.slipCard, CARD_SHADOW]}>
          <View style={styles.slipHeadRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.slipEyebrow}>WINTER PARK MAIL-IN ECU BENCH</Text>
              <Text style={styles.slipTitle}>Official ECU Shipping Worksheet</Text>
            </View>
            <Pressable onPress={() => router.push('/reflash')} style={styles.slipOpenFormBtn}>
              <Text style={styles.slipOpenFormTxt}>Mail-In Form →</Text>
            </Pressable>
          </View>
          <Text style={styles.slipAddr}>
            Dean&apos;s Team / {SHOP_CONFIG.storeName} · {SHOP_CONFIG.shopAddress} · Tech:{' '}
            {SHOP_CONFIG.phoneDisplay}
          </Text>
          <View style={styles.slipBox}>
            <Text style={styles.slipLine}>
              • Active Ski: {activeSki.year} {activePlatform.name}
            </Text>
            <Text style={styles.slipLine}>
              • Active 4-Digit Flash: #{selectedFlash?.code ?? 'New Flash'}
            </Text>
            <Text style={styles.slipLine}>
              • Turnaround: Same-day bench flash &amp; 4-digit spec upload
            </Text>
          </View>
          <Pressable
            onPress={() => {
              requestShopFilter({ category: 'ecu-reflash', query: '' });
              router.push('/(tabs)/shop');
            }}
            style={({ pressed }) => [styles.ecuShopBtn, pressed && styles.pressed]}
          >
            <Ionicons name="flash" size={16} color={COLORS.white} />
            <Text style={styles.ecuShopText}>Order {activePlatform.make} ECU Reflash</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  vaultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  vaultHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    marginTop: 2,
  },
  titleCompact: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
    marginTop: 2,
  },
  sub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  codeCounterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    flexShrink: 0,
  },
  codeCounterText: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  codePillsRow: {
    gap: 8,
    paddingRight: 4,
  },
  codePill: {
    minWidth: 128,
    maxWidth: 170,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 2,
  },
  codePillActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  codePillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  codePillNum: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  codePillNumActive: {
    color: COLORS.white,
  },
  codePillSub: {
    color: COLORS.muted,
    fontFamily: FONTS.semi,
    fontSize: 11,
    fontWeight: '600',
  },
  codePillSubActive: {
    color: '#DBEAFE',
  },
  specSheet: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 10,
  },
  specHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  specCodeTag: {
    backgroundColor: COLORS.voltBg,
    borderWidth: 1,
    borderColor: '#D6DA94',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: RADIUS.xs,
  },
  specCodeTagText: {
    color: COLORS.voltInk,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  specDate: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 11,
    fontWeight: '700',
  },
  specTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '800',
  },
  specHull: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.semi,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -4,
  },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  specTile: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 9,
    gap: 2,
  },
  specTileLbl: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  specTileVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 12.5,
    fontWeight: '800',
  },
  modsBlock: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 5,
  },
  modsHeading: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 2,
  },
  modRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  modText: {
    flex: 1,
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  notesBox: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
  notesHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  notesHeading: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  notesBody: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  notesTech: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },
  lookupBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
    gap: 9,
  },
  lookupTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  lookupRow: {
    flexDirection: 'row',
    gap: 8,
  },
  lookupInput: {
    flex: 1,
    minHeight: 42,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  lookupBtn: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lookupBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '800',
  },
  sampleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  samplePrefix: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  sampleChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 9,
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  sampleChipText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  fbBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    padding: 9,
  },
  fbBoxWarn: {
    backgroundColor: COLORS.goldSoft,
    borderColor: '#F3D28B',
  },
  fbText: {
    flex: 1,
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  fbTextWarn: {
    color: COLORS.amberDark,
  },
  benchLoaderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    minHeight: 42,
  },
  benchLoaderToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  benchLoaderToggleText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  benchForm: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 11,
    gap: 8,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  fLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
  },
  fInput: {
    minHeight: 40,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
  saveBenchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    marginTop: 2,
  },
  saveBenchBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  slipCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  slipHeadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  slipOpenFormBtn: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    borderRadius: RADIUS.xs,
    paddingHorizontal: 9,
    minHeight: 34,
    justifyContent: 'center',
  },
  slipOpenFormTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  slipEyebrow: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  slipTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
  },
  slipAddr: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  slipBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 11,
    gap: 5,
  },
  slipLine: {
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  ecuShopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 44,
  },
  ecuShopText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.82,
  },
});
