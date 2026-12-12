import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../theme/tokens';
import { SavedEcuCode, useAppState } from '../context/AppStateContext';
import { emailShop, handOffMessage } from '../lib/sendToShop';

interface EcuReflashVaultPanelProps {
  showMailInSlip?: boolean;
  compactTitle?: boolean;
}

/**
 * My ECU Codes: riders save the 4-digit code the Winter Park bench gives a tuned ECU so it's
 * at hand when they call or email. The tune details stay with the shop; nothing here is
 * looked up or sent anywhere until the rider chooses to email the shop.
 */
export function EcuReflashVaultPanel({
  showMailInSlip = true,
  compactTitle = false,
}: EcuReflashVaultPanelProps) {
  const router = useRouter();
  const { activePlatform, ecuCodes, saveEcuCode, removeEcuCode, requestShopFilter } =
    useAppState();

  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSave = () => {
    const res = saveEcuCode(code, note);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCode('');
      setNote('');
    }
  };

  const emailAboutCode = async (rec: SavedEcuCode) => {
    const about = rec.skiLabel ? ` (${rec.skiLabel})` : '';
    const result = await emailShop(
      `Question about my ECU #${rec.code}`,
      `Hi Dean Strong bench team,\n\nI have a question about my ECU #${rec.code}${about}:\n\n\n\nSent from the Dean Strong app`
    );
    if (result !== 'email') {
      setFeedback({ ok: result === 'shared', text: handOffMessage(result) });
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.vaultCard, CARD_SHADOW]}>
        <View style={styles.vaultHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.eyebrow}>SAVED ON THIS PHONE</Text>
            <Text style={compactTitle ? styles.titleCompact : styles.title}>
              My ECU Codes ({ecuCodes.length})
            </Text>
            <Text style={styles.sub}>
              Save the 4-digit code the Winter Park bench gave your tuned ECU, so it&apos;s handy
              when you call or email about your tune.
            </Text>
          </View>
          <View style={styles.codeCounterBadge}>
            <Ionicons name="hardware-chip" size={16} color={COLORS.goldBright} />
          </View>
        </View>

        {ecuCodes.length === 0 ? (
          <Text style={styles.emptyNote}>No ECU codes saved yet.</Text>
        ) : (
          <View style={styles.codeList}>
            {ecuCodes.map((rec) => (
              <View key={rec.code} style={styles.codeRow}>
                <View style={styles.specCodeTag}>
                  <Text style={styles.specCodeTagText}>#{rec.code}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.codeRowTitle} numberOfLines={2}>
                    {rec.note || rec.skiLabel || 'Dean Strong ECU'}
                  </Text>
                  <Text style={styles.codeRowMeta} numberOfLines={1}>
                    {[rec.note ? rec.skiLabel : '', `Saved ${new Date(rec.savedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <Pressable
                  onPress={() => emailAboutCode(rec)}
                  hitSlop={6}
                  style={styles.rowIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Email the shop about ECU ${rec.code}`}
                >
                  <Ionicons name="mail-outline" size={18} color={COLORS.navy} />
                </Pressable>
                <Pressable
                  onPress={() => removeEcuCode(rec.code)}
                  hitSlop={6}
                  style={styles.rowIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ECU ${rec.code}`}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        <View style={styles.lookupBox}>
          <Text style={styles.lookupTitle}>Add an ECU Code</Text>
          <View style={styles.lookupRow}>
            <TextInput
              value={code}
              onChangeText={(txt) => setCode(txt.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit code"
              placeholderTextColor={COLORS.muted}
              keyboardType="number-pad"
              maxLength={4}
              style={styles.lookupInput}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              accessibilityLabel="4-digit ECU code"
            />
            <Pressable
              onPress={handleSave}
              style={({ pressed }) => [styles.lookupBtn, pressed && styles.pressed]}
            >
              <Text style={styles.lookupBtnText}>Save</Text>
            </Pressable>
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note (optional), e.g. 93 octane map, June 2026"
            placeholderTextColor={COLORS.muted}
            style={styles.noteInput}
            maxLength={80}
          />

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
            onPress={() => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
            style={styles.callRow}
            accessibilityRole="button"
          >
            <Ionicons name="call-outline" size={15} color={COLORS.navy} />
            <Text style={styles.callRowText}>
              Questions about a tune? Call or text {SHOP_CONFIG.phoneDisplay}
            </Text>
          </Pressable>
        </View>
      </View>

      {showMailInSlip ? (
        <View style={[styles.slipCard, CARD_SHADOW]}>
          <View style={styles.slipHeadRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.slipEyebrow}>MAIL-IN ECU SERVICE</Text>
              <Text style={styles.slipTitle}>Ship Your ECU to the Bench</Text>
            </View>
            <Pressable onPress={() => router.push('/reflash')} style={styles.slipOpenFormBtn}>
              <Text style={styles.slipOpenFormTxt}>Spec Sheet →</Text>
            </Pressable>
          </View>
          <View style={styles.slipBox}>
            {SHOP_CONFIG.ecuShipTo.map((line) => (
              <Text key={line} style={styles.slipLine}>
                {line}
              </Text>
            ))}
          </View>
          <Text style={styles.slipAddr}>
            Order first, then ship the ECU module alone with your order number on the box. Yamaha
            reflashes ship back within a day of arrival; Sea-Doo 325 unlocks take 5–7 days.
          </Text>
          <Pressable
            onPress={() => {
              requestShopFilter({ category: 'ecu-reflash', query: '' });
              router.push('/(tabs)/shop');
            }}
            style={({ pressed }) => [styles.ecuShopBtn, pressed && styles.pressed]}
          >
            <Ionicons name="flash" size={16} color={COLORS.white} />
            <Text style={styles.ecuShopText}>
              Shop {activePlatform ? `${activePlatform.make} ` : ''}ECU Reflash
            </Text>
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
  emptyNote: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  codeList: {
    gap: 8,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    backgroundColor: COLORS.surface,
  },
  codeRowTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  codeRowMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  rowIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteInput: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 42,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13,
    backgroundColor: COLORS.surface,
  },
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  callRowText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
