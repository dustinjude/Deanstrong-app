import React, { useState } from 'react';
import {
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
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme/tokens';
import { useAppState } from '../context/AppStateContext';
import { PWC_PLATFORMS } from '../lib/pwcData';

interface SkiFitmentModalProps {
  visible: boolean;
  onClose: () => void;
  /** Shown on first launch: explains why the app asks for the rider's ski. */
  firstRun?: boolean;
  /** Open straight into the add form (the Garage "Add Ski" button). */
  startAdding?: boolean;
}

export function SkiFitmentModal({
  visible,
  onClose,
  firstRun = false,
  startAdding = false,
}: SkiFitmentModalProps) {
  const router = useRouter();
  const {
    skis,
    activeSki,
    filterByActiveSki,
    setFilterByActiveSki,
    setActiveSkiId,
    addSki,
    requestAccountSection,
  } = useAppState();

  const [addingQuickSki, setAddingQuickSki] = useState(false);
  const [quickNickname, setQuickNickname] = useState('');
  const [quickPlatformId, setQuickPlatformId] = useState<string | null>(null);
  const [quickYear, setQuickYear] = useState('');
  const [quickHours, setQuickHours] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // With no ski saved yet, go straight to the add form.
  const showAddForm = addingQuickSki || skis.length === 0;

  // Each time the sheet opens or closes: clear old errors, and open the add form when asked.
  // (Adjusted while rendering, React's pattern for state that follows a prop.)
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) setFormError(null);
    else if (startAdding) setAddingQuickSki(true);
  }

  const handleClose = () => {
    setAddingQuickSki(false);
    onClose();
  };

  const handleQuickAddSki = () => {
    const plat = PWC_PLATFORMS.find((p) => p.id === quickPlatformId);
    if (!plat) {
      setFormError('Pick your watercraft model.');
      return;
    }
    const year = quickYear.replace(/\D/g, '').slice(0, 4);
    const maxYear = new Date().getFullYear() + 1;
    if (year && (Number(year) < 1990 || Number(year) > maxYear)) {
      setFormError(`Enter a model year between 1990 and ${maxYear}, or leave it blank.`);
      return;
    }
    addSki({
      nickname: quickNickname.trim() || plat.shortName,
      platformId: plat.id,
      year,
      engineHours: Math.max(0, Number(quickHours) || 0),
      ecuStage: '',
      mods: [],
    });
    setQuickNickname('');
    setQuickPlatformId(null);
    setQuickYear('');
    setQuickHours('');
    setFormError(null);
    handleClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' ? 'none' : 'slide'}
      onRequestClose={handleClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeadRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.modalTitle}>
                {skis.length === 0 ? 'Add Your Watercraft' : 'Select Your Watercraft'}
              </Text>
              <Text style={styles.modalSub}>
                {firstRun
                  ? 'Optional. The shop flags parts made for other models, and GPS runs are saved to this ski. Skip to browse everything.'
                  : 'The shop flags parts made for other models. Always confirm fitment before ordering.'}
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={6}
              style={styles.closeBtn}
              accessibilityLabel="Close watercraft modal"
            >
              <Ionicons name="close" size={20} color={COLORS.ink} />
            </Pressable>
          </View>

          {activeSki && !showAddForm ? (
            <View style={styles.filterToggleRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.filterToggleTitle}>Shop: Hide Other Models</Text>
                <Text style={styles.filterToggleSub}>
                  Hides parts whose names point to other models. Same as the My Ski pill in Shop.
                </Text>
              </View>
              <Switch
                value={filterByActiveSki}
                onValueChange={setFilterByActiveSki}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.green }}
                thumbColor={COLORS.white}
              />
            </View>
          ) : null}

          {!showAddForm ? (
            <>
              <ScrollView style={styles.skiListScroll} contentContainerStyle={styles.skiList}>
                {skis.map((ski) => {
                  const selected = ski.id === activeSki?.id;
                  const plat = PWC_PLATFORMS.find((p) => p.id === ski.platformId);
                  return (
                    <Pressable
                      key={ski.id}
                      onPress={() => {
                        setActiveSkiId(ski.id);
                        handleClose();
                      }}
                      style={[styles.skiOptionCard, selected && styles.skiOptionSelected]}
                    >
                      <View style={[styles.radioCircle, selected && styles.radioCircleSelected]}>
                        {selected ? <View style={styles.radioDot} /> : null}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={styles.skiOptionTop}>
                          <Text style={styles.skiOptionName} numberOfLines={2}>
                            {[ski.year, ski.nickname].filter(Boolean).join(' ')}
                          </Text>
                          {selected ? (
                            <View style={styles.selectedPill}>
                              <Text style={styles.selectedPillText}>ACTIVE</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.skiOptionSub} numberOfLines={2}>
                          {[plat?.name ?? 'Unknown model', `${ski.engineHours}h`, ski.ecuStage]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.modalFooterBtns}>
                <Pressable
                  onPress={() => setAddingQuickSki(true)}
                  style={({ pressed }) => [styles.addNewBtn, pressed && styles.pressed]}
                >
                  <Ionicons name="add-circle-outline" size={17} color={COLORS.navy} />
                  <Text style={styles.addNewText}>Add New Ski</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    handleClose();
                    requestAccountSection('garage');
                    router.push('/(tabs)/account');
                  }}
                  style={({ pressed }) => [styles.openGarageBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.openGarageText}>Open Garage</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.quickAddForm}>
              <Text style={styles.inputLabel}>Model *</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.platRow}
              >
                {PWC_PLATFORMS.map((p) => {
                  const active = p.id === quickPlatformId;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        setQuickPlatformId(p.id);
                        setFormError(null);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      style={[styles.platChip, active && styles.platChipActive]}
                    >
                      <Text style={[styles.platChipText, active && styles.platChipTextActive]}>
                        {p.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.inputLabel}>Nickname (optional)</Text>
              <TextInput
                value={quickNickname}
                onChangeText={setQuickNickname}
                placeholder="e.g. Lake Butler SVHO"
                placeholderTextColor={COLORS.muted}
                style={styles.formInput}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.inputLabel}>Model Year</Text>
                  <TextInput
                    value={quickYear}
                    onChangeText={(t) => setQuickYear(t.replace(/\D/g, '').slice(0, 4))}
                    keyboardType="number-pad"
                    placeholder="e.g. 2024"
                    placeholderTextColor={COLORS.muted}
                    maxLength={4}
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.inputLabel}>Engine Hours</Text>
                  <TextInput
                    value={quickHours}
                    onChangeText={(t) => setQuickHours(t.replace(/[^\d.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 45"
                    placeholderTextColor={COLORS.muted}
                    style={styles.formInput}
                  />
                </View>
              </View>

              {formError ? <Text style={styles.formError}>{formError}</Text> : null}

              <View style={styles.modalFooterBtns}>
                <Pressable
                  onPress={() => (skis.length === 0 ? handleClose() : setAddingQuickSki(false))}
                  style={styles.addNewBtn}
                >
                  <Text style={styles.addNewText}>{skis.length === 0 ? 'Skip for Now' : 'Back'}</Text>
                </Pressable>
                <Pressable onPress={handleQuickAddSki} style={styles.saveQuickBtn}>
                  <Text style={styles.openGarageText}>Save Ski</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: 18,
    gap: 12,
    maxHeight: '86%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 23,
    lineHeight: 25,
    fontWeight: '700',
  },
  modalSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  filterToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  filterToggleTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  filterToggleSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
  skiListScroll: {
    maxHeight: 280,
  },
  skiList: {
    gap: 8,
  },
  skiOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    minHeight: 62,
  },
  skiOptionSelected: {
    borderColor: COLORS.navy,
    backgroundColor: COLORS.blueSoft,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: COLORS.navy,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.navy,
  },
  skiOptionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  skiOptionName: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  selectedPill: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  selectedPillText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '800',
  },
  skiOptionSub: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 16.5,
    marginTop: 3,
  },
  modalFooterBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  addNewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    minHeight: 44,
  },
  addNewText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  openGarageBtn: {
    flex: 1,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveQuickBtn: {
    flex: 1,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openGarageText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '800',
  },
  quickAddForm: {
    gap: 8,
  },
  formError: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  inputLabel: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  formInput: {
    minWidth: 0,
    minHeight: 42,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  platRow: {
    gap: 6,
    paddingVertical: 2,
  },
  platChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    minHeight: 38,
    justifyContent: 'center',
  },
  platChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  platChipText: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  platChipTextActive: {
    color: COLORS.white,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  pressed: {
    opacity: 0.8,
  },
});
