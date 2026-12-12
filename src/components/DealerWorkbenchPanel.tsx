import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../theme/tokens';
import { summarizeDealerOrder, useAppState } from '../context/AppStateContext';
import { DealerSignInModal } from './DealerSignInModal';
import { DEMO_BARCODES } from '../lib/pwcData';
import { lookupBySkuOrQuery, ProductSummary } from '../lib/shopify';
import { computeDealerNet, formatMoney } from '../lib/pricing';

export function DealerWorkbenchPanel({
  autoExpandScanner = false,
  hideModeCard = false,
}: {
  autoExpandScanner?: boolean;
  hideModeCard?: boolean;
}) {
  const router = useRouter();
  const {
    dealerEnabled,
    dealerShopName,
    dealerEmail,
    dealerPoNumber,
    dealerQuickOrder,
    setDealerEnabled,
    updateDealerProfile,
    addDealerQuickItem,
    updateDealerQuickQty,
    clearDealerQuickOrder,
    pushDealerQuickOrderToCart,
    cartBusy,
  } = useAppState();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(autoExpandScanner);
  const [skuInput, setSkuInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [results, setResults] = useState<ProductSummary[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [qbModalVisible, setQbModalVisible] = useState(false);
  const [qbSentMessage, setQbSentMessage] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);

  const summary = summarizeDealerOrder(dealerQuickOrder);

  const handleLookup = async (rawCode: string) => {
    const cleaned = rawCode.trim();
    if (!cleaned) {
      setStatusMessage('Enter a part SKU or tap a sample barcode below.');
      return;
    }
    setSkuInput(cleaned);
    setLookupLoading(true);
    setStatusMessage(null);
    try {
      const found = await lookupBySkuOrQuery(cleaned);
      setResults(found);
      if (found.length === 0) {
        setStatusMessage(`No live Shopify matches for "${cleaned}".`);
      }
    } catch (e: any) {
      setStatusMessage(e?.message || 'Unable to query Shopify SKU.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleToggleScanner = async () => {
    if (scannerOpen) {
      setScannerOpen(false);
      return;
    }
    if (Platform.OS === 'web') {
      setScannerOpen(true);
      setStatusMessage(
        'Native camera barcode scanning runs on iOS/Android. Tap a bench sample SKU below or enter a part number.'
      );
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setStatusMessage('Camera permission denied. Enter SKU manually below.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const handlePayCard = async () => {
    if (dealerQuickOrder.length === 0 || cartBusy) return;
    await pushDealerQuickOrderToCart();
    router.push('/cart');
  };

  return (
    <View style={styles.wrap}>
      <DealerSignInModal visible={signInOpen} onClose={() => setSignInOpen(false)} />
      {/* Dealer Shop Profile Card (mode switch shown only on standalone /scanner) */}
      <View style={styles.card}>
        {!hideModeCard ? (
          <View style={styles.modeHeader}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.eyebrow}>AUTHORIZED SHOP PORTAL</Text>
              <Text style={styles.cardTitle}>Dealer Net Pricing Mode</Text>
              <Text style={styles.cardSub}>
                -20% RIVA / Worx / Fizzle · $400 Yamaha ECU Reflash · -10% Kits
              </Text>
            </View>
            <Switch
              value={dealerEnabled}
              onValueChange={(next) => (next ? setSignInOpen(true) : setDealerEnabled(false))}
              trackColor={{ false: COLORS.borderStrong, true: '#BBF7D0' }}
              thumbColor={dealerEnabled ? COLORS.greenBright : '#FFFFFF'}
            />
          </View>
        ) : (
          <View>
            <Text style={styles.eyebrow}>DEALER SHOP PROFILE &amp; PO HEADER</Text>
            <Text style={styles.cardTitle}>Wholesale Billing Details</Text>
          </View>
        )}

        <View style={styles.profileInputs}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Shop Name</Text>
            <TextInput
              value={dealerShopName}
              onChangeText={(txt) => updateDealerProfile(txt, dealerEmail, dealerPoNumber)}
              placeholder="Dealer Shop Name"
              placeholderTextColor={COLORS.muted}
              style={styles.input}
            />
          </View>
          <View style={styles.twoCol}>
            <View style={[styles.fieldGroup, { flex: 1.4 }]}>
              <Text style={styles.fieldLabel}>Billing Email</Text>
              <TextInput
                value={dealerEmail}
                onChangeText={(txt) => updateDealerProfile(dealerShopName, txt, dealerPoNumber)}
                placeholder="Dealer Billing Email"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 0.85 }]}>
              <Text style={styles.fieldLabel}>PO #</Text>
              <TextInput
                value={dealerPoNumber}
                onChangeText={(txt) => updateDealerProfile(dealerShopName, dealerEmail, txt)}
                placeholder="PO #"
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>
        </View>
      </View>

      {/* Scanner & SKU Lookup Card */}
      <View style={styles.card}>
        <View style={styles.scannerTopRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.cardTitle}>Barcode &amp; SKU Bench Scanner</Text>
            <Text style={styles.cardSub}>
              Scan box QR/barcode or punch in OEM / Fizzle / RIVA SKUs
            </Text>
          </View>
          <Pressable
            onPress={handleToggleScanner}
            style={({ pressed }) => [styles.camBtn, pressed && styles.pressed]}
          >
            <Ionicons
              name={scannerOpen ? 'close-outline' : 'scan-outline'}
              size={15}
              color={COLORS.white}
            />
            <Text style={styles.camBtnText}>{scannerOpen ? 'Close' : 'Scan'}</Text>
          </Pressable>
        </View>

        {scannerOpen && Platform.OS !== 'web' ? (
          <View style={styles.cameraFrame}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              onBarcodeScanned={({ data }) => {
                setScannerOpen(false);
                handleLookup(data);
              }}
            />
            <View style={styles.cameraReticle} />
          </View>
        ) : null}

        <View style={styles.skuRow}>
          <TextInput
            value={skuInput}
            onChangeText={setSkuInput}
            onSubmitEditing={() => handleLookup(skuInput)}
            placeholder="SKU or part # (e.g. DTL5-GPR)"
            placeholderTextColor={COLORS.muted}
            style={styles.skuInput}
            autoCapitalize="characters"
          />
          <Pressable
            onPress={() => handleLookup(skuInput)}
            style={({ pressed }) => [styles.lookupBtn, pressed && styles.pressed]}
          >
            {lookupLoading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.lookupBtnText}>Lookup</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.sampleLabel}>Quick Bench Sample Barcodes:</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sampleRow}
        >
          {DEMO_BARCODES.map((b) => (
            <Pressable
              key={b.code}
              onPress={() => handleLookup(b.code)}
              style={({ pressed }) => [styles.sampleChip, pressed && styles.pressed]}
            >
              <Ionicons name="barcode-outline" size={14} color={COLORS.navy} />
              <Text style={styles.sampleChipText}>{b.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {statusMessage ? <Text style={styles.statusMsg}>{statusMessage}</Text> : null}

        {results.length > 0 ? (
          <View style={styles.resultsList}>
            {results.slice(0, 6).map((prod) => {
              const net = computeDealerNet(prod.price, prod.tags);
              return (
                <View key={prod.id} style={styles.resultRow}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={styles.resultTitle} numberOfLines={2}>
                      {prod.title}
                    </Text>
                    <Text style={styles.resultSku}>
                      SKU: {prod.primarySku || prod.handle} · {prod.vendor}
                    </Text>
                    <View style={styles.resultPriceLine}>
                      <Text style={styles.resultNet}>
                        {net.hasDealerDiscount
                          ? `Net ${formatMoney(net.dealerPrice)}`
                          : formatMoney(prod.price)}
                      </Text>
                      {net.hasDealerDiscount ? (
                        <>
                          <Text style={styles.resultStrike}>
                            {formatMoney(net.msrpPrice)}
                          </Text>
                          <View style={styles.netTag}>
                            <Text style={styles.netTagText}>{net.badge}</Text>
                          </View>
                        </>
                      ) : null}
                    </View>
                  </View>
                  <Pressable
                    onPress={() => addDealerQuickItem(prod, 1)}
                    style={({ pressed }) => [styles.addSheetBtn, pressed && styles.pressed]}
                  >
                    <Ionicons name="add" size={15} color={COLORS.white} />
                    <Text style={styles.addSheetText}>Add</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Quick-Order Sheet */}
      <View style={styles.card}>
        <View style={styles.sheetHeader}>
          <Text style={styles.cardTitle}>
            Quick-Order Sheet ({dealerQuickOrder.length})
          </Text>
          {dealerQuickOrder.length > 0 ? (
            <Pressable onPress={clearDealerQuickOrder} hitSlop={8}>
              <Text style={styles.clearLink}>Clear</Text>
            </Pressable>
          ) : null}
        </View>

        {dealerQuickOrder.length === 0 ? (
          <Text style={styles.emptySheet}>
            Scan or look up parts above to build a wholesale PO bench sheet.
          </Text>
        ) : (
          <>
            <View style={styles.sheetItems}>
              {dealerQuickOrder.map((item) => {
                const calc = computeDealerNet(item.msrp, item.tags);
                return (
                  <View key={item.variantId} style={styles.sheetRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.sheetItemTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.sheetItemSub}>
                        {item.sku || item.handle} · Net {formatMoney(calc.dealerPrice)} ea
                      </Text>
                    </View>
                    <View style={styles.qtyBox}>
                      <Pressable
                        onPress={() => updateDealerQuickQty(item.variantId, -1)}
                        hitSlop={4}
                        style={styles.qtyBtn}
                      >
                        <Text style={styles.qtyBtnText}>−</Text>
                      </Pressable>
                      <Text style={styles.qtyVal}>{item.quantity}</Text>
                      <Pressable
                        onPress={() => updateDealerQuickQty(item.variantId, 1)}
                        hitSlop={4}
                        style={styles.qtyBtn}
                      >
                        <Text style={styles.qtyBtnText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>

            <View style={styles.totalsBox}>
              <View style={styles.totLine}>
                <Text style={styles.totLabel}>Retail MSRP Subtotal</Text>
                <Text style={styles.totStrike}>{formatMoney(summary.msrpTotal)}</Text>
              </View>
              <View style={styles.totLine}>
                <Text style={styles.totLabel}>Dealer Net Savings</Text>
                <Text style={styles.totGreen}>−{formatMoney(summary.savings)}</Text>
              </View>
              <View style={[styles.totLine, styles.totFinal]}>
                <Text style={styles.totFinalLabel}>Dealer Net Total</Text>
                <Text style={styles.totFinalVal}>{formatMoney(summary.dealerTotal)}</Text>
              </View>
            </View>

            <View style={styles.actionBtns}>
              <Pressable
                onPress={handlePayCard}
                disabled={cartBusy}
                style={({ pressed }) => [styles.payCardBtn, pressed && styles.pressed]}
              >
                {cartBusy ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="card-outline" size={16} color={COLORS.white} />
                )}
                <Text style={styles.actionBtnText}>Pay Card</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setQbSentMessage(null);
                  setQbModalVisible(true);
                }}
                style={({ pressed }) => [styles.qbBtn, pressed && styles.pressed]}
              >
                <Ionicons name="document-text-outline" size={16} color={COLORS.white} />
                <Text style={styles.actionBtnText}>QuickBooks PO</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      <Modal
        visible={qbModalVisible}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setQbModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>QuickBooks Dealer Net Invoice Request</Text>
            <Text style={styles.modalSub}>
              Shop: {dealerShopName.trim() || 'Authorized Marine Dealer'} · PO #{dealerPoNumber.trim() || 'TBD'}{'\n'}
              Billing Email: {dealerEmail.trim() || 'billing@dealershop.com'}
            </Text>

            <View style={styles.qbSummaryBox}>
              {dealerQuickOrder.map((item) => {
                const net = computeDealerNet(item.msrp, item.tags);
                return (
                  <Text key={item.variantId} style={styles.qbLine} numberOfLines={1}>
                    {item.quantity}x {item.sku || item.handle} —{' '}
                    {formatMoney(net.dealerPrice * item.quantity)}
                  </Text>
                );
              })}
              <Text style={styles.qbTotal}>
                Estimated Net Invoice: {formatMoney(summary.dealerTotal)}
              </Text>
            </View>

            {qbSentMessage ? (
              <View style={styles.qbDoneBox}>
                <Ionicons name="checkmark-circle" size={18} color={COLORS.green} />
                <Text style={styles.qbDoneText}>{qbSentMessage}</Text>
              </View>
            ) : (
              <Pressable
                onPress={() =>
                  setQbSentMessage(
                    `Invoice request queued for ${dealerShopName.trim() || 'Authorized Marine Dealer'} (${SHOP_CONFIG.supportEmail}). Dustin will dispatch QuickBooks payment link to ${dealerEmail.trim() || 'billing@dealershop.com'}.`
                  )
                }
                style={({ pressed }) => [styles.confirmQbBtn, pressed && styles.pressed]}
              >
                <Text style={styles.confirmQbText}>Submit QuickBooks PO Request</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => setQbModalVisible(false)}
              style={styles.closeModalBtn}
            >
              <Text style={styles.closeModalText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  modeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyebrow: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  cardTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '700',
  },
  cardSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 2,
  },
  profileInputs: {
    gap: 8,
  },
  fieldGroup: {
    gap: 4,
    minWidth: 0,
  },
  fieldLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    minWidth: 0,
    minHeight: 40,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
  },
  scannerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  camBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: RADIUS.sm,
  },
  camBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  cameraFrame: {
    height: 190,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.black,
  },
  cameraReticle: {
    width: '72%',
    height: 76,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: RADIUS.sm,
  },
  skuRow: {
    flexDirection: 'row',
    gap: 8,
  },
  skuInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    color: COLORS.ink,
    fontFamily: FONTS.mono,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  lookupBtn: {
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lookupBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  sampleLabel: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  sampleRow: {
    gap: 8,
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C5D5F3',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  sampleChipText: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '700',
  },
  statusMsg: {
    color: COLORS.amberDark,
    fontFamily: FONTS.semi,
    fontSize: 12,
  },
  resultsList: {
    gap: 8,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  resultTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  resultSku: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 11,
  },
  resultPriceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  resultNet: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  resultStrike: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  netTag: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADIUS.xs,
  },
  netTagText: {
    color: COLORS.greenDark,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  addSheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.red,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: RADIUS.sm,
  },
  addSheetText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clearLink: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptySheet: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    paddingVertical: 6,
  },
  sheetItems: {
    gap: 8,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
  },
  sheetItemTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  sheetItemSub: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 16,
    fontWeight: '800',
  },
  qtyVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 13,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  totalsBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 5,
  },
  totLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totLabel: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  totStrike: {
    color: COLORS.muted,
    fontFamily: FONTS.mono,
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  totGreen: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 12,
    fontWeight: '700',
  },
  totFinal: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totFinalLabel: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
  },
  totFinalVal: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  actionBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  payCardBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    minHeight: 44,
    borderRadius: RADIUS.sm,
  },
  qbBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    minHeight: 44,
    borderRadius: RADIUS.sm,
  },
  actionBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  modalSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  qbSummaryBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 4,
  },
  qbLine: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  qbTotal: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 6,
  },
  qbDoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  qbDoneText: {
    flex: 1,
    color: COLORS.greenDark,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '600',
  },
  confirmQbBtn: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmQbText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  closeModalBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeModalText: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
