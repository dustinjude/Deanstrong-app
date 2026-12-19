import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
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
import { lookupBySkuOrQuery, ProductSummary } from '../lib/shopify';
import { computeDealerNet, formatMoney } from '../lib/pricing';
import { emailShop, handOffMessage, HandOffResult } from '../lib/sendToShop';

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
  const [scannerOpen, setScannerOpen] = useState(autoExpandScanner && Platform.OS !== 'web');
  const [skuInput, setSkuInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [results, setResults] = useState<ProductSummary[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [invoiceModalVisible, setInvoiceModalVisible] = useState(false);
  const [invoiceHandOff, setInvoiceHandOff] = useState<HandOffResult | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);

  const summary = summarizeDealerOrder(dealerQuickOrder);
  // Never show the camera box until the camera permission is actually granted.
  const cameraOn = scannerOpen && Platform.OS !== 'web' && Boolean(permission?.granted);
  const needsCameraPermission =
    scannerOpen && Platform.OS !== 'web' && permission != null && !permission.granted;

  const handleAllowCamera = async () => {
    const res = await requestPermission();
    if (!res.granted) {
      setScannerOpen(false);
      setStatusMessage('Camera access is off. Type the SKU or part number below instead.');
    }
  };

  const handleLookup = async (rawCode: string) => {
    const cleaned = rawCode.trim();
    if (!cleaned) {
      setStatusMessage('Enter a SKU, part number or part name.');
      return;
    }
    setSkuInput(cleaned);
    setLookupLoading(true);
    setStatusMessage(null);
    try {
      const found = await lookupBySkuOrQuery(cleaned);
      setResults(found);
      if (found.length === 0) {
        setStatusMessage(
          /^\d{8,14}$/.test(cleaned)
            ? `"${cleaned}" looks like a UPC box barcode. The online catalog doesn't list UPCs yet, so type the part number printed on the label instead.`
            : `No parts on deanstrong.cc match "${cleaned}". Call the shop to check.`
        );
      }
    } catch {
      setStatusMessage("Couldn't reach the store. Check your connection and try again.");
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
      setStatusMessage('Barcode scanning works in the iPhone and Android apps. Type a part number below.');
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setStatusMessage('Camera access is off. Type the SKU or part number below instead.');
        return;
      }
    }
    setScannerOpen(true);
  };

  const handleAddOrderToCart = async () => {
    if (dealerQuickOrder.length === 0 || cartBusy) return;
    const ok = await pushDealerQuickOrderToCart();
    if (ok) router.push('/cart');
  };

  const openInvoiceModal = () => {
    setInvoiceHandOff(null);
    setInvoiceError(null);
    setInvoiceModalVisible(true);
  };

  const handleEmailInvoiceRequest = async () => {
    const shop = dealerShopName.trim();
    const billing = dealerEmail.trim();
    if (!shop || !billing) {
      setInvoiceError('Add your shop name and billing email above first.');
      return;
    }
    setInvoiceError(null);
    const lines = dealerQuickOrder.map((item) => {
      const net = computeDealerNet(item.msrp, item.tags);
      return `${item.quantity} x ${item.sku || item.handle}  ${item.title}  (est. net ${formatMoney(
        net.dealerPrice
      )} ea)`;
    });
    const po = dealerPoNumber.trim();
    const body = [
      'Hi Dean Strong team,',
      '',
      'Please send an invoice at our dealer pricing for this order:',
      '',
      ...lines,
      '',
      `Estimated dealer net total: ${formatMoney(summary.dealerTotal)} (retail ${formatMoney(summary.msrpTotal)})`,
      '',
      `Shop: ${shop}`,
      `Billing email: ${billing}`,
      po ? `PO #: ${po}` : 'PO #: none',
      '',
      'Sent from the Dean Strong app',
    ].join('\n');
    const result = await emailShop(`Dealer invoice request: ${shop}${po ? ` (PO ${po})` : ''}`, body);
    setInvoiceHandOff(result);
  };

  return (
    <View style={styles.wrap}>
      <DealerSignInModal visible={signInOpen} onClose={() => setSignInOpen(false)} />

      {!hideModeCard || dealerEnabled ? (
        <View style={styles.card}>
          {!hideModeCard ? (
            <View style={styles.modeHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.eyebrow}>DEALERS</Text>
                <Text style={styles.cardTitle}>Dealer Price Preview</Text>
                <Text style={styles.cardSub}>
                  Shows estimated dealer net. The shop confirms dealer pricing on your invoice.
                </Text>
              </View>
              <Switch
                value={dealerEnabled}
                onValueChange={(next) => (next ? setSignInOpen(true) : setDealerEnabled(false))}
                trackColor={{ false: COLORS.borderStrong, true: '#BBF7D0' }}
                thumbColor={dealerEnabled ? COLORS.greenBright : '#FFFFFF'}
                accessibilityLabel="Dealer price preview"
              />
            </View>
          ) : (
            <View>
              <Text style={styles.eyebrow}>DEALER ORDER DETAILS</Text>
              <Text style={styles.cardTitle}>Billing Details</Text>
            </View>
          )}

          {dealerEnabled ? (
            <View style={styles.profileInputs}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Shop Name</Text>
                <TextInput
                  value={dealerShopName}
                  onChangeText={(txt) => updateDealerProfile(txt, dealerEmail, dealerPoNumber)}
                  placeholder="Your shop's name"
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
                    placeholder="billing@yourshop.com"
                    placeholderTextColor={COLORS.muted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={styles.input}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 0.85 }]}>
                  <Text style={styles.fieldLabel}>PO #</Text>
                  <TextInput
                    value={dealerPoNumber}
                    onChangeText={(txt) => updateDealerProfile(dealerShopName, dealerEmail, txt)}
                    placeholder="Optional"
                    placeholderTextColor={COLORS.muted}
                    style={styles.input}
                  />
                </View>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Scanner & SKU lookup */}
      <View style={styles.card}>
        <View style={styles.scannerTopRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.cardTitle}>Barcode &amp; SKU Lookup</Text>
            <Text style={styles.cardSub}>
              Scan a part-number barcode label, or type a SKU, part number or part name
            </Text>
          </View>
          {Platform.OS !== 'web' ? (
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
          ) : null}
        </View>

        {needsCameraPermission ? (
          <View style={styles.permBox}>
            <Text style={styles.statusMsg}>
              The scanner uses your camera to read part-number barcodes. Nothing is recorded or
              uploaded.
            </Text>
            <Pressable
              onPress={handleAllowCamera}
              style={({ pressed }) => [styles.camBtn, pressed && styles.pressed]}
            >
              <Ionicons name="camera-outline" size={15} color={COLORS.white} />
              <Text style={styles.camBtnText}>Allow Camera</Text>
            </Pressable>
          </View>
        ) : null}

        {cameraOn ? (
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
            returnKeyType="search"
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

        {statusMessage ? <Text style={styles.statusMsg}>{statusMessage}</Text> : null}

        {results.length > 0 ? (
          <View style={styles.resultsList}>
            {results.slice(0, 6).map((prod) => {
              const net = computeDealerNet(prod.price, prod.tags);
              const showNet = dealerEnabled && net.hasDealerDiscount;
              const canQuickAdd = dealerEnabled && prod.variants.length <= 1 && prod.availableForSale;
              return (
                <View key={prod.id} style={styles.resultRow}>
                  <Pressable
                    onPress={() => router.push(`/product/${encodeURIComponent(prod.handle)}`)}
                    style={{ flex: 1, minWidth: 0, gap: 2 }}
                    accessibilityRole="link"
                  >
                    <Text style={styles.resultTitle} numberOfLines={2}>
                      {prod.title}
                    </Text>
                    <Text style={styles.resultSku}>
                      SKU: {prod.primarySku || prod.handle} · {prod.vendor}
                    </Text>
                    <View style={styles.resultPriceLine}>
                      <Text style={styles.resultNet}>
                        {showNet ? `Est. net ${formatMoney(net.dealerPrice)}` : formatMoney(prod.price)}
                      </Text>
                      {showNet ? (
                        <>
                          <Text style={styles.resultStrike}>{formatMoney(net.msrpPrice)}</Text>
                          <View style={styles.netTag}>
                            <Text style={styles.netTagText}>{net.badge}</Text>
                          </View>
                        </>
                      ) : null}
                    </View>
                  </Pressable>
                  {canQuickAdd ? (
                    <Pressable
                      onPress={() => addDealerQuickItem(prod, 1)}
                      style={({ pressed }) => [styles.addSheetBtn, pressed && styles.pressed]}
                      accessibilityLabel={`Add ${prod.title} to the dealer order`}
                    >
                      <Ionicons name="add" size={15} color={COLORS.white} />
                      <Text style={styles.addSheetText}>Add</Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => router.push(`/product/${encodeURIComponent(prod.handle)}`)}
                      style={({ pressed }) => [styles.addSheetBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.addSheetText}>View</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Dealer quick order */}
      {dealerEnabled ? (
        <View style={styles.card}>
          <View style={styles.sheetHeader}>
            <Text style={styles.cardTitle}>Dealer Order ({dealerQuickOrder.length})</Text>
            {dealerQuickOrder.length > 0 ? (
              <Pressable onPress={clearDealerQuickOrder} hitSlop={8}>
                <Text style={styles.clearLink}>Clear</Text>
              </Pressable>
            ) : null}
          </View>

          {dealerQuickOrder.length === 0 ? (
            <Text style={styles.emptySheet}>
              Scan or look up parts above to build your order. Parts with options are chosen on
              the part page.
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
                          {item.sku || item.handle} · Est. net {formatMoney(calc.dealerPrice)} ea
                        </Text>
                      </View>
                      <View style={styles.qtyBox}>
                        <Pressable
                          onPress={() => updateDealerQuickQty(item.variantId, -1)}
                          hitSlop={4}
                          style={styles.qtyBtn}
                          accessibilityLabel="Decrease quantity"
                        >
                          <Text style={styles.qtyBtnText}>−</Text>
                        </Pressable>
                        <Text style={styles.qtyVal}>{item.quantity}</Text>
                        <Pressable
                          onPress={() => updateDealerQuickQty(item.variantId, 1)}
                          hitSlop={4}
                          style={styles.qtyBtn}
                          accessibilityLabel="Increase quantity"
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
                  <Text style={styles.totLabel}>Retail Subtotal</Text>
                  <Text style={styles.totStrike}>{formatMoney(summary.msrpTotal)}</Text>
                </View>
                <View style={styles.totLine}>
                  <Text style={styles.totLabel}>Est. Dealer Savings</Text>
                  <Text style={styles.totGreen}>−{formatMoney(summary.savings)}</Text>
                </View>
                <View style={[styles.totLine, styles.totFinal]}>
                  <Text style={styles.totFinalLabel}>Est. Dealer Net</Text>
                  <Text style={styles.totFinalVal}>{formatMoney(summary.dealerTotal)}</Text>
                </View>
              </View>

              <View style={styles.actionBtns}>
                <Pressable
                  onPress={openInvoiceModal}
                  style={({ pressed }) => [styles.qbBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="mail-outline" size={16} color={COLORS.white} />
                  <Text style={styles.actionBtnText}>Email for Invoice</Text>
                </Pressable>
                <Pressable
                  onPress={handleAddOrderToCart}
                  disabled={cartBusy}
                  style={({ pressed }) => [styles.payCardBtn, pressed && styles.pressed]}
                >
                  {cartBusy ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Ionicons name="cart-outline" size={16} color={COLORS.white} />
                  )}
                  <Text style={styles.actionBtnText}>Cart at Retail</Text>
                </Pressable>
              </View>
              <Text style={styles.emptySheet}>
                Email for Invoice gets you dealer pricing on an invoice from the shop. Cart at
                Retail checks out now at retail prices.
              </Text>
            </>
          )}
        </View>
      ) : null}

      <Modal
        visible={invoiceModalVisible}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setInvoiceModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request a Dealer Invoice</Text>
            <Text style={styles.modalSub}>
              Shop: {dealerShopName.trim() || 'not set'}
              {dealerPoNumber.trim() ? ` · PO #${dealerPoNumber.trim()}` : ''}
              {'\n'}Billing email: {dealerEmail.trim() || 'not set'}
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
                Estimated dealer net: {formatMoney(summary.dealerTotal)}
              </Text>
            </View>

            {invoiceError ? <Text style={styles.statusMsg}>{invoiceError}</Text> : null}

            {invoiceHandOff ? (
              <View style={styles.qbDoneBox}>
                <Ionicons
                  name={invoiceHandOff === 'failed' ? 'alert-circle' : 'mail-open-outline'}
                  size={18}
                  color={invoiceHandOff === 'failed' ? COLORS.amberDark : COLORS.navy}
                />
                <Text style={styles.qbDoneText}>
                  {handOffMessage(invoiceHandOff)} The shop replies to {dealerEmail.trim()} with
                  your invoice.
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={handleEmailInvoiceRequest}
                style={({ pressed }) => [styles.confirmQbBtn, pressed && styles.pressed]}
              >
                <Text style={styles.confirmQbText}>Email Order to {SHOP_CONFIG.supportEmail}</Text>
              </Pressable>
            )}

            <Pressable onPress={() => setInvoiceModalVisible(false)} style={styles.closeModalBtn}>
              <Text style={styles.closeModalText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  permBox: {
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 10,
  },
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
