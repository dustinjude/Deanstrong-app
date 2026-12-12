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
}

export function SkiFitmentModal({ visible, onClose }: SkiFitmentModalProps) {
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
  const [quickPlatformId, setQuickPlatformId] = useState(PWC_PLATFORMS[0].id);
  const [quickYear, setQuickYear] = useState('2025');
  const [quickHours, setQuickHours] = useState('20');

  const handleClose = () => {
    setAddingQuickSki(false);
    onClose();
  };

  const handleQuickAddSki = () => {
    const plat = PWC_PLATFORMS.find((p) => p.id === quickPlatformId) || PWC_PLATFORMS[0];
    addSki({
      nickname: quickNickname.trim() || `${quickYear || '2025'} ${plat.make}`,
      platformId: quickPlatformId,
      year: quickYear.trim() || '2025',
      engineHours: Math.max(0, Number(quickHours) || 0),
      ecuStage: 'Stock / Stage 1 Ready',
      mods: ['Fitment Profile Active'],
    });
    setQuickNickname('');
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
              <Text style={styles.modalTitle}>Select Your Watercraft</Text>
              <Text style={styles.modalSub}>
                Verified Exact-Fit badges update immediately across Shop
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

          <View style={styles.filterToggleRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.filterToggleTitle}>Exact-Fit Shop Filter</Text>
              <Text style={styles.filterToggleSub}>
                Synced with Shop filter pill · hides non-matching hulls for {activeSki.nickname}
              </Text>
            </View>
            <Switch
              value={filterByActiveSki}
              onValueChange={setFilterByActiveSki}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.green }}
              thumbColor={COLORS.white}
            />
          </View>

          {!addingQuickSki ? (
            <>
              <ScrollView style={styles.skiListScroll} contentContainerStyle={styles.skiList}>
                {skis.map((ski) => {
                  const selected = ski.id === activeSki.id;
                  const plat = PWC_PLATFORMS.find((p) => p.id === ski.platformId) || PWC_PLATFORMS[0];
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
                            {ski.year} {ski.nickname}
                          </Text>
                          {selected ? (
                            <View style={styles.selectedPill}>
                              <Text style={styles.selectedPillText}>ACTIVE</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.skiOptionSub} numberOfLines={2}>
                          {plat.name} · {ski.engineHours}h · {ski.ecuStage}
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
              <Text style={styles.inputLabel}>Ski Nickname</Text>
              <TextInput
                value={quickNickname}
                onChangeText={setQuickNickname}
                placeholder="e.g. Lake Butler SVHO"
                placeholderTextColor={COLORS.muted}
                style={styles.formInput}
              />

              <Text style={styles.inputLabel}>Hull Platform</Text>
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
                      onPress={() => setQuickPlatformId(p.id)}
                      style={[styles.platChip, active && styles.platChipActive]}
                    >
                      <Text style={[styles.platChipText, active && styles.platChipTextActive]}>
                        {p.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <View style={styles.twoCol}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.inputLabel}>Year</Text>
                  <TextInput
                    value={quickYear}
                    onChangeText={setQuickYear}
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.inputLabel}>Hours</Text>
                  <TextInput
                    value={quickHours}
                    onChangeText={setQuickHours}
                    keyboardType="numeric"
                    style={styles.formInput}
                  />
                </View>
              </View>

              <View style={styles.modalFooterBtns}>
                <Pressable onPress={() => setAddingQuickSki(false)} style={styles.addNewBtn}>
                  <Text style={styles.addNewText}>Back</Text>
                </Pressable>
                <Pressable onPress={handleQuickAddSki} style={styles.saveQuickBtn}>
                  <Text style={styles.openGarageText}>Save &amp; Select</Text>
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
