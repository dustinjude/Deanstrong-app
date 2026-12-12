import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme/tokens';
import { useAppState } from '../context/AppStateContext';
import { DEALER_APPLICATION_EMAIL, verifyDealerAccess } from '../lib/dealerAuth';
import { emailShop, handOffMessage } from '../lib/sendToShop';

export function DealerSignInModal({
  visible,
  onClose,
  onSignedIn,
}: {
  visible: boolean;
  onClose: () => void;
  onSignedIn?: () => void;
}) {
  const {
    dealerShopName,
    dealerEmail,
    dealerPoNumber,
    updateDealerProfile,
    setDealerEnabled,
    showToast,
  } = useAppState();

  const [shopName, setShopName] = useState(dealerShopName);
  const [email, setEmail] = useState(dealerEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setShopName(dealerShopName);
      setEmail(dealerEmail);
      setCode('');
      setError(null);
    }
  }, [visible, dealerShopName, dealerEmail]);

  const handleSubmit = async () => {
    if (!shopName.trim()) {
      setError('Enter your shop name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await verifyDealerAccess(email, code);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      updateDealerProfile(shopName.trim(), email.trim().toLowerCase(), dealerPoNumber);
      setDealerEnabled(true);
      showToast(res.message);
      onSignedIn?.();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          <View style={styles.head}>
            <View style={styles.iconCircle}>
              <Ionicons name="briefcase" size={18} color={COLORS.navy} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.eyebrow}>FOR APPROVED DEALERS</Text>
              <Text style={styles.title}>Dealer Price Preview</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={6}
              accessibilityLabel="Close dealer sign-in"
            >
              <Ionicons name="close" size={20} color={COLORS.ink} />
            </Pressable>
          </View>

          <Text style={styles.sub}>
            See estimated dealer net prices, build orders by barcode or SKU, and email them to the
            shop for an invoice. Checkout in the app charges retail; the shop confirms dealer
            pricing on each invoice.
          </Text>

          <Text style={styles.lbl}>Shop Name</Text>
          <TextInput
            value={shopName}
            onChangeText={setShopName}
            placeholder="e.g. Winter Park Performance Shop"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />
          <Text style={styles.lbl}>Dealer Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="billing@yourshop.com"
            placeholderTextColor={COLORS.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
          <Text style={styles.lbl}>Dealer Access Code</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="From your Dean Strong welcome email"
            placeholderTextColor={COLORS.muted}
            autoCapitalize="characters"
            secureTextEntry
            style={styles.input}
            onSubmitEditing={handleSubmit}
          />

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.red} />
              <Text style={styles.errorTxt}>{error}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleSubmit}
            disabled={busy}
            style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="lock-open-outline" size={16} color={COLORS.white} />
            )}
            <Text style={styles.primaryTxt}>Turn On Dealer Preview</Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              const result = await emailShop(
                DEALER_APPLICATION_EMAIL.subject,
                DEALER_APPLICATION_EMAIL.body
              );
              if (result !== 'email') setError(handOffMessage(result));
            }}
            style={styles.secondary}
          >
            <Text style={styles.secondaryTxt}>Not a dealer yet? Apply for a dealer account →</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    padding: 16,
    gap: 8,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  title: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  sub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 2,
  },
  lbl: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 2,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.ink,
    backgroundColor: COLORS.surfaceElevated,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.red,
    borderRadius: RADIUS.sm,
    padding: 9,
  },
  errorTxt: {
    flex: 1,
    color: COLORS.redDark,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 46,
    marginTop: 4,
  },
  primaryTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  secondary: {
    alignItems: 'center',
    minHeight: 40,
    justifyContent: 'center',
  },
  secondaryTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
