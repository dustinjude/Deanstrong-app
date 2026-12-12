import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { DealerWorkbenchPanel } from '../../src/components/DealerWorkbenchPanel';
import { EcuReflashVaultPanel } from '../../src/components/EcuReflashVaultPanel';
import { DealerSignInModal } from '../../src/components/DealerSignInModal';
import { AccountSectionKey, useAppState } from '../../src/context/AppStateContext';
import { PWC_PLATFORMS, SERVICE_INTERVALS } from '../../src/lib/pwcData';
import { fetchProductsByHandles, ProductSummary } from '../../src/lib/shopify';
import { computeDealerNet, formatMoney } from '../../src/lib/pricing';
import {
  getRewardsProgress,
  RewardOption,
  STRONG_POINTS_CATALOG,
} from '../../src/lib/rewards';

const CREDIT_DOLLAR_VALUE: Record<string, number> = {
  hat: 15,
  'speed-tune': 160,
  'half-flash': 275,
  'free-flash': 550,
  'credit-10': 10,
  'credit-25': 25,
  'credit-50': 50,
  'credit-100': 100,
};

function getStampLines(item: RewardOption): [string, string] {
  switch (item.id) {
    case 'hat':
      return ['FREE', 'HAT'];
    case 'speed-tune':
      return ['$160', 'TUNE'];
    case 'half-flash':
      return ['$275', 'ECU'];
    case 'free-flash':
      return ['FREE', '$550 ECU'];
    case 'credit-10':
      return ['$10', 'CREDIT'];
    case 'credit-25':
      return ['$25', 'CREDIT'];
    case 'credit-50':
      return ['$50', 'CREDIT'];
    case 'credit-100':
      return ['$100', 'CREDIT'];
    default:
      return ['VALUE', 'PASS'];
  }
}

const SECTION_TABS: Array<{ key: AccountSectionKey; label: string; icon: any }> = [
  { key: 'garage', label: 'Garage', icon: 'water-outline' },
  { key: 'ecu', label: 'ECU', icon: 'flash-outline' },
  { key: 'rewards', label: 'Rewards', icon: 'trophy-outline' },
  { key: 'dealer', label: 'Dealer', icon: 'briefcase-outline' },
  { key: 'profile', label: 'Profile', icon: 'person-outline' },
];

export default function AccountTabScreen() {
  const router = useRouter();
  const {
    accountIntent,
    skis,
    activeSki,
    activePlatform,
    filterByActiveSki,
    setFilterByActiveSki,
    setActiveSkiId,
    addSki,
    removeSki,
    adjustSkiHours,
    markServiceDone,
    addProductToCart,
    addLinesToCart,
    cartBusy,
    requestShopFilter,
    buildList,
    customRequests,
    ecuFlashes,
    pointsBalance,
    rewardsEmail,
    setRewardsEmail,
    pushTopics,
    togglePushTopic,
    awardPoints,
    riderProfile,
    updateRiderProfile,
    dealerEnabled,
    setDealerEnabled,
    dealerShopName,
    blockedHandles,
    unblockRider,
    showToast,
  } = useAppState();

  const [section, setSection] = useState<AccountSectionKey>('garage');
  const [dealerSignInOpen, setDealerSignInOpen] = useState(false);

  // Profile editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(riderProfile.displayName);
  const [handleInput, setHandleInput] = useState(riderProfile.handle);
  const [lakeInput, setLakeInput] = useState(riderProfile.homeLake);
  const [bioInput, setBioInput] = useState(riderProfile.bio);

  // Garage state
  const [partMap, setPartMap] = useState<Record<string, ProductSummary>>({});
  const [garageNote, setGarageNote] = useState<string | null>(null);
  const [confirmRemoveSkiId, setConfirmRemoveSkiId] = useState<string | null>(null);
  const [addSkiModalVisible, setAddSkiModalVisible] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newPlatformId, setNewPlatformId] = useState(PWC_PLATFORMS[0].id);
  const [newYear, setNewYear] = useState('2025');
  const [newHours, setNewHours] = useState('15');
  const [newEcuStage, setNewEcuStage] = useState('Stock OEM');

  // Rewards state
  const [claimStatus, setClaimStatus] = useState<{
    type: 'success' | 'warning';
    text: string;
    code?: string;
  } | null>(null);
  const [issuedVouchers, setIssuedVouchers] = useState<
    Array<{ code: string; title: string; date: string }>
  >([]);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const [combineMode, setCombineMode] = useState(false);
  const [selectedCombineIds, setSelectedCombineIds] = useState<string[]>([]);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'delete' | null>(null);

  useEffect(() => {
    if (accountIntent.nonce > 0) {
      setSection(accountIntent.section);
    }
  }, [accountIntent]);

  useEffect(() => {
    let alive = true;
    const handles = activePlatform.maintenanceHandles.map((m) => m.handle).filter(Boolean);
    fetchProductsByHandles(handles)
      .then((res) => {
        if (alive) setPartMap(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activePlatform]);

  const visibleIntervals = SERVICE_INTERVALS.filter(
    (interval) => !interval.requiresSupercharger || activePlatform.isSupercharged
  );

  const progress = getRewardsProgress(pointsBalance);
  const pctToFreeFlash = Math.min(100, Math.round((pointsBalance / 50000) * 100));
  const ptsRemainingToApex = Math.max(0, 50000 - pointsBalance);

  const nextMilestone = useMemo(() => {
    const sorted = [...STRONG_POINTS_CATALOG].sort((a, b) => a.pointsCost - b.pointsCost);
    return sorted.find((r) => r.pointsCost > pointsBalance) || null;
  }, [pointsBalance]);
  const milestonePct = nextMilestone
    ? Math.min(100, Math.max(6, Math.round((pointsBalance / nextMilestone.pointsCost) * 100)))
    : 100;

  const sortedCatalog = useMemo(() => {
    return [...STRONG_POINTS_CATALOG].sort((a, b) => {
      const aUnlocked = pointsBalance >= a.pointsCost ? 0 : 1;
      const bUnlocked = pointsBalance >= b.pointsCost ? 0 : 1;
      if (combineMode) {
        const aComb = a.category === 'credit' && aUnlocked === 0 ? 0 : 1;
        const bComb = b.category === 'credit' && bUnlocked === 0 ? 0 : 1;
        if (aComb !== bComb) return aComb - bComb;
      }
      if (aUnlocked !== bUnlocked) return aUnlocked - bUnlocked;
      return a.pointsCost - b.pointsCost;
    });
  }, [pointsBalance, combineMode]);

  const combineTotals = useMemo(() => {
    const selectedItems = STRONG_POINTS_CATALOG.filter((item) =>
      selectedCombineIds.includes(item.id)
    );
    const totalPts = selectedItems.reduce((sum, i) => sum + i.pointsCost, 0);
    const totalDollars = selectedItems.reduce(
      (sum, i) => sum + (CREDIT_DOLLAR_VALUE[i.id] ?? 0),
      0
    );
    return {
      count: selectedItems.length,
      totalPts,
      totalDollars,
      canAfford: totalPts <= pointsBalance && selectedItems.length > 0,
    };
  }, [selectedCombineIds, pointsBalance]);

  const handleSaveProfile = () => {
    const cleanHandle = handleInput.trim().startsWith('@')
      ? handleInput.trim()
      : `@${handleInput.trim().replace(/^@+/, '') || 'rider'}`;
    updateRiderProfile({
      displayName: nameInput.trim() || 'Dean Strong Rider',
      handle: cleanHandle,
      homeLake: lakeInput.trim() || 'Winter Park, FL',
      bio: bioInput.trim(),
    });
    setEditingProfile(false);
    showToast('Saved Rider Profile');
  };

  const handleSaveNewSki = () => {
    const cleanName = newNickname.trim() || 'My Watercraft';
    addSki({
      nickname: cleanName,
      platformId: newPlatformId,
      year: newYear.trim() || '2025',
      engineHours: Math.max(0, Number(newHours) || 0),
      ecuStage: newEcuStage.trim() || 'Stock OEM',
      mods: ['Dean Strong Verified Profile'],
    });
    setNewNickname('');
    setAddSkiModalVisible(false);
    setGarageNote(`Added ${cleanName} to My Ski Garage.`);
  };

  const handleReorderAllMaintenance = async () => {
    const dueOrAll = activePlatform.maintenanceHandles
      .filter((mh) => Boolean(mh.handle))
      .map((mh) => {
        const interval = visibleIntervals.find((s) => s.key === mh.intervalKey);
        const lastH =
          activeSki.lastServiceHours[mh.intervalKey as keyof typeof activeSki.lastServiceHours] ?? 0;
        const hrsSince = Math.max(0, activeSki.engineHours - lastH);
        const isDue = interval ? hrsSince >= interval.everyHours * 0.75 : false;
        return { mh, prod: partMap[mh.handle], isDue };
      })
      .filter((item) => item.prod && item.prod.availableForSale && item.prod.primaryVariantId);

    const chosen = dueOrAll.filter((d) => d.isDue);
    const finalTargets = chosen.length > 0 ? chosen : dueOrAll;
    if (finalTargets.length === 0) {
      setGarageNote('Syncing matched maintenance hardware from Shopify... try again.');
      return;
    }

    await addLinesToCart(
      finalTargets.map((item) => ({
        merchandiseId: item.prod!.primaryVariantId,
        quantity: 1,
      }))
    );
    setGarageNote(
      `Added ${finalTargets.length} ${chosen.length > 0 ? 'due ' : ''}maintenance parts to your cart.`
    );
  };

  const blockIfDealer = () => {
    if (!dealerEnabled) return false;
    setClaimStatus({
      type: 'warning',
      text: 'Dealer pricing is on. Wholesale orders do not earn or redeem Strong Points — sign out of Dealer below to redeem your retail points.',
    });
    return true;
  };

  const toggleCombineItem = (item: RewardOption) => {
    const already = selectedCombineIds.includes(item.id);
    if (already) {
      setClaimStatus(null);
      setSelectedCombineIds((prev) => prev.filter((id) => id !== item.id));
      return;
    }
    const nextPts = combineTotals.totalPts + item.pointsCost;
    if (nextPts > pointsBalance) {
      setClaimStatus({
        type: 'warning',
        text: `Combined selection requires ${nextPts.toLocaleString('en-US')} pts (you have ${pointsBalance.toLocaleString('en-US')} pts).`,
      });
      return;
    }
    setClaimStatus(null);
    setSelectedCombineIds((prev) => [...prev, item.id]);
  };

  const handleRedeemCombined = () => {
    if (!combineTotals.canAfford || combineTotals.count === 0) return;
    if (blockIfDealer()) return;
    awardPoints(-combineTotals.totalPts);
    const targetEmail = rewardsEmail || SHOP_CONFIG.supportEmail;
    const code = `DS-${combineTotals.totalDollars}CR-${String(Date.now()).slice(-4)}`;
    setIssuedVouchers((prev) => [
      { code, title: `$${combineTotals.totalDollars.toFixed(2)} Combined Store Credit`, date: 'Just now' },
      ...prev,
    ]);
    setClaimStatus({
      type: 'success',
      code,
      text: `Combined $${combineTotals.totalDollars.toFixed(2)} Store Credit voucher (${code}) logged for ${targetEmail}. Apply at checkout.`,
    });
    showToast(`Issued $${combineTotals.totalDollars.toFixed(2)} Store Credit (${code})`);
    setSelectedCombineIds([]);
    setCombineMode(false);
  };

  const handleClaim = (reward: RewardOption) => {
    if (pointsBalance < reward.pointsCost) {
      setClaimStatus({
        type: 'warning',
        text: `Need ${(reward.pointsCost - pointsBalance).toLocaleString('en-US')} more Strong Points to unlock ${reward.title}.`,
      });
      return;
    }
    if (blockIfDealer()) return;
    awardPoints(-reward.pointsCost);
    const targetEmail = rewardsEmail || SHOP_CONFIG.supportEmail;
    const code = `DS-${reward.id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)}-${String(Date.now()).slice(-4)}`;
    setIssuedVouchers((prev) => [{ code, title: reward.title, date: 'Just now' }, ...prev]);
    const msg =
      reward.category === 'credit'
        ? `Store Credit code ${code} issued for ${targetEmail}. Apply it at deanstrong.cc checkout.`
        : `${reward.title} reserved (code ${code}). Our Winter Park team will email ${targetEmail} to schedule it.`;
    setClaimStatus({ type: 'success', code, text: msg });
    showToast(`Redeemed: ${reward.title} (${code})`);
  };

  const handleCopyCode = async (code: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code).catch(() => {});
      showToast(`Copied code ${code}`);
    } else {
      await Share.share({ message: code }).catch(() => {});
    }
  };

  const handleSendTestPush = async () => {
    if (Platform.OS === 'web') {
      setPushNote(
        'Alert preview: "Your Winter Park SVHO ECU Reflash passed bench verification and is ready for return UPS tracking."'
      );
      return;
    }
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        setPushNote('Enable iOS/Android notifications for ECU return & promo drops.');
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Dean Strong ECU & Order Update',
          body: 'Your Winter Park SVHO ECU Reflash passed bench verification and is ready for return tracking.',
        },
        trigger: null,
      });
      setPushNote('Local notification delivered to your device.');
    } catch (e: any) {
      setPushNote(e?.message || 'Notification permission unavailable on this runtime.');
    }
  };

  const handleWipeLocalData = async () => {
    try {
      await AsyncStorage.removeItem('deanstrong_app_state_v1');
      setIssuedVouchers([]);
      setRewardsEmail('');
      setDealerEnabled(false);
      setLegalModal(null);
      showToast('Cleared local app storage cleanly');
    } catch {
      showToast('Unable to clear local storage on this runtime');
    }
  };

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader
        title="Rider Command"
        subtitle={`${riderProfile.handle} · ${activeSki.nickname}`}
      />

      <ScrollView
        style={styles.canvas}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Compact Identity Header + Quick Counters */}
        <View style={[styles.profileCard, CARD_SHADOW]}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarPlate}>#48</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.profileTitle} numberOfLines={1}>
                {riderProfile.displayName}
              </Text>
              <View style={styles.nameRow}>
                <Text style={styles.profileSub} numberOfLines={1}>
                  {riderProfile.handle}
                </Text>
                <View style={styles.badgePill}>
                  <Text style={styles.badgePillTxt}>{riderProfile.badge}</Text>
                </View>
              </View>
              <Text style={styles.profileLake} numberOfLines={1}>
                {riderProfile.homeLake}
              </Text>
            </View>
            <Pressable
              onPress={() => setEditingProfile((v) => !v)}
              hitSlop={4}
              style={styles.editBtn}
            >
              <Ionicons
                name={editingProfile ? 'close' : 'create-outline'}
                size={15}
                color={COLORS.navy}
              />
              <Text style={styles.editBtnText}>{editingProfile ? 'Cancel' : 'Edit'}</Text>
            </Pressable>
          </View>

          {editingProfile ? (
            <View style={styles.editForm}>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Display Name</Text>
                  <TextInput
                    value={nameInput}
                    onChangeText={setNameInput}
                    style={styles.fieldInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>Club @Handle</Text>
                  <TextInput
                    value={handleInput}
                    onChangeText={setHandleInput}
                    autoCapitalize="none"
                    style={styles.fieldInput}
                  />
                </View>
              </View>
              <Text style={styles.fieldLbl}>Home Lake / City</Text>
              <TextInput
                value={lakeInput}
                onChangeText={setLakeInput}
                style={styles.fieldInput}
              />
              <Text style={styles.fieldLbl}>Rider Bio</Text>
              <TextInput
                value={bioInput}
                onChangeText={setBioInput}
                style={styles.fieldInput}
              />
              <Pressable onPress={handleSaveProfile} style={styles.saveProfileBtn}>
                <Text style={styles.saveProfileBtnTxt}>Save Rider Profile</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.statsRow}>
            <Pressable onPress={() => setSection('rewards')} style={styles.statBox}>
              <Text style={styles.statVal}>{pointsBalance.toLocaleString('en-US')}</Text>
              <Text style={styles.statLbl}>Strong Pts</Text>
            </Pressable>
            <Pressable onPress={() => setSection('ecu')} style={styles.statBox}>
              <Text style={styles.statVal}>{ecuFlashes.length}</Text>
              <Text style={styles.statLbl}>ECU Flashes</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/gps')} style={styles.statBox}>
              <Text style={styles.statVal}>{riderProfile.verifiedPeakMph.toFixed(1)}</Text>
              <Text style={styles.statLbl}>Best MPH</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/build-list')} style={styles.statBox}>
              <Text style={styles.statVal}>{buildList.length}</Text>
              <Text style={styles.statLbl}>Build List</Text>
            </Pressable>
          </View>
        </View>

        {/* Full-Width Non-Clipping 5-Column Section Tab Bar */}
        <View style={styles.segRow}>
          {SECTION_TABS.map((t) => {
            const active = section === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setSection(t.key)}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Ionicons
                  name={t.icon}
                  size={15}
                  color={active ? COLORS.white : COLORS.inkSoft}
                />
                <Text
                  style={[styles.segTxt, active && styles.segTxtActive]}
                  numberOfLines={1}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ================= SECTION 1: SKI GARAGE & MAINTENANCE ================= */}
        {section === 'garage' ? (
          <View style={styles.sectionStack}>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Filter Shop by Selected Ski</Text>
                  <Text style={styles.cardSub}>
                    Show verified fitment for {activeSki.year} {activeSki.nickname}
                  </Text>
                </View>
                <Switch
                  value={filterByActiveSki}
                  onValueChange={setFilterByActiveSki}
                  trackColor={{ false: COLORS.borderStrong, true: COLORS.green }}
                  thumbColor={COLORS.white}
                />
              </View>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Your Watercraft ({skis.length})</Text>
              <Pressable
                onPress={() => setAddSkiModalVisible(true)}
                style={styles.smallPrimaryBtn}
              >
                <Ionicons name="add" size={15} color={COLORS.white} />
                <Text style={styles.smallPrimaryTxt}>Add Ski</Text>
              </Pressable>
            </View>

            {skis.map((ski) => {
              const selected = ski.id === activeSki.id;
              const confirmingDelete = confirmRemoveSkiId === ski.id;
              const plat = PWC_PLATFORMS.find((p) => p.id === ski.platformId) || PWC_PLATFORMS[0];
              return (
                <View
                  key={ski.id}
                  style={[styles.skiCard, selected && styles.skiCardSelected]}
                >
                  <Pressable onPress={() => setActiveSkiId(ski.id)} style={styles.rowBetween}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.badgeLine}>
                        <View style={[styles.tagPill, selected && styles.tagPillSelected]}>
                          <Text style={[styles.tagPillTxt, selected && { color: COLORS.white }]}>
                            {selected ? 'ACTIVE SKI' : 'TAP TO SELECT'}
                          </Text>
                        </View>
                        <Text style={styles.platTxt}>{plat.shortName}</Text>
                      </View>
                      <Text style={styles.skiTitle}>
                        {ski.year} {ski.nickname}
                      </Text>
                      <Text style={styles.cardSub}>
                        {ski.ecuStage} · {ski.engineHours} Engine Hrs
                      </Text>
                    </View>
                    <View style={styles.hrsBox}>
                      <Text style={styles.hrsVal}>{ski.engineHours}h</Text>
                    </View>
                  </Pressable>

                  {selected ? (
                    <View style={styles.skiControls}>
                      <View style={styles.hourRow}>
                        <Text style={styles.stepLbl}>Log Ride:</Text>
                        {[1, 5, 10].map((d) => (
                          <Pressable
                            key={d}
                            onPress={() => adjustSkiHours(ski.id, d)}
                            style={styles.hourBtn}
                          >
                            <Text style={styles.hourBtnTxt}>+{d}h</Text>
                          </Pressable>
                        ))}
                      </View>
                      <Pressable
                        onPress={() => {
                          requestShopFilter({ category: 'all', query: '', exactFitOnly: true });
                          router.push('/(tabs)/shop');
                        }}
                        style={styles.browseFitBtn}
                      >
                        <Text style={styles.browseFitTxt}>Browse Fit Parts →</Text>
                      </Pressable>
                    </View>
                  ) : skis.length > 1 ? (
                    <View style={styles.removeConfirmRow}>
                      {confirmingDelete ? (
                        <>
                          <Pressable
                            onPress={() => {
                              removeSki(ski.id);
                              setConfirmRemoveSkiId(null);
                              setGarageNote(`Removed ${ski.nickname} from Garage.`);
                            }}
                            style={styles.confirmRemoveBtn}
                          >
                            <Text style={styles.confirmRemoveTxt}>Confirm Remove?</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setConfirmRemoveSkiId(null)}
                            style={styles.cancelRemoveBtn}
                          >
                            <Text style={styles.cancelRemoveTxt}>Cancel</Text>
                          </Pressable>
                        </>
                      ) : (
                        <Pressable
                          onPress={() => setConfirmRemoveSkiId(ski.id)}
                          hitSlop={4}
                          style={styles.removeInitBtn}
                        >
                          <Text style={styles.removeInitTxt}>Remove</Text>
                        </Pressable>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {garageNote ? (
              <Pressable onPress={() => router.push('/cart')} style={styles.okBanner}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
                <Text style={styles.okBannerTxt}>{garageNote}</Text>
              </Pressable>
            ) : null}

            <View style={styles.maintHeaderRow}>
              <Text style={styles.eyebrow}>HOUR-BASED REMINDERS</Text>
              <Text style={styles.sectionTitle}>Maintenance Schedule</Text>
            </View>

            <Pressable
              onPress={handleReorderAllMaintenance}
              disabled={cartBusy}
              style={styles.primaryFullBtn}
            >
              {cartBusy ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Ionicons name="cart-outline" size={17} color={COLORS.white} />
              )}
              <Text style={styles.primaryFullTxt}>1-Tap Reorder Due Maintenance Parts</Text>
            </Pressable>

            {visibleIntervals.map((interval) => {
              const lastHrs = activeSki.lastServiceHours[interval.key] ?? 0;
              const hrsSince = Math.max(0, activeSki.engineHours - lastHrs);
              const hrsRemaining = Math.max(0, interval.everyHours - hrsSince);
              const pct = Math.min(100, Math.round((hrsSince / interval.everyHours) * 100));
              const status =
                hrsSince >= interval.everyHours
                  ? 'OVERDUE'
                  : hrsSince >= interval.everyHours * 0.75
                    ? 'DUE SOON'
                    : 'HEALTHY';
              const statusColor =
                status === 'OVERDUE'
                  ? COLORS.red
                  : status === 'DUE SOON'
                    ? COLORS.amberDark
                    : COLORS.green;

              const match = activePlatform.maintenanceHandles.find(
                (m) => m.intervalKey === interval.key
              );
              const part = match && match.handle ? partMap[match.handle] : undefined;
              const dealer = part ? computeDealerNet(part.price, part.tags) : null;

              return (
                <View key={interval.key} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{interval.label}</Text>
                      <Text style={styles.cardSub}>
                        {status === 'OVERDUE'
                          ? `Overdue by ${hrsSince - interval.everyHours}h`
                          : `Due in ${hrsRemaining}h`}{' '}
                        · {hrsSince}h / {interval.everyHours}h
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { borderColor: statusColor }]}>
                      <Text style={[styles.statusBadgeTxt, { color: statusColor }]}>{status}</Text>
                    </View>
                  </View>

                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.max(4, pct)}%`, backgroundColor: statusColor },
                      ]}
                    />
                  </View>

                  <Text style={styles.bodyTxt}>{interval.description}</Text>

                  {part ? (
                    <View style={styles.matchedBox}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.matchedLbl}>MATCHED {activePlatform.shortName.toUpperCase()} PART</Text>
                        <Text style={styles.matchedName} numberOfLines={2}>
                          {part.title}
                        </Text>
                        <Text style={styles.matchedPrice}>
                          {formatMoney(
                            dealerEnabled && dealer?.hasDealerDiscount
                              ? dealer.dealerPrice
                              : part.price
                          )}
                        </Text>
                      </View>
                      <Pressable
                        onPress={async () => {
                          await addProductToCart(part, part.primaryVariantId, 1, 'ship');
                          setGarageNote(`Added ${part.title} to your Shopify cart.`);
                        }}
                        style={styles.smallPrimaryBtn}
                      >
                        <Text style={styles.smallPrimaryTxt}>Reorder</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      markServiceDone(activeSki.id, interval.key);
                      setGarageNote(`Logged ${interval.label} done at ${activeSki.engineHours}h.`);
                    }}
                    style={styles.doneBtn}
                  >
                    <Ionicons name="checkmark-done" size={14} color={COLORS.green} />
                    <Text style={styles.doneBtnTxt}>
                      Mark Serviced @ {activeSki.engineHours}h
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* ================= SECTION 2: 4-DIGIT ECU VAULT ================= */}
        {section === 'ecu' ? (
          <View style={styles.sectionStack}>
            <Pressable onPress={() => router.push('/reflash')} style={styles.reflashCta}>
              <Ionicons name="document-text-outline" size={18} color={COLORS.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.reflashCtaTitle}>Shipping an ECU to Winter Park?</Text>
                <Text style={styles.reflashCtaSub}>
                  Compare reflash tiers &amp; complete your Mail-In ECU Spec Sheet →
                </Text>
              </View>
            </Pressable>
            <EcuReflashVaultPanel showMailInSlip compactTitle />
          </View>
        ) : null}

        {/* ================= SECTION 3: STRONG POINTS REWARDS (STORE CREDIT ONLY) ================= */}
        {section === 'rewards' ? (
          <View style={styles.sectionStack}>
            <View style={styles.walletCard}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.eyebrow}>STRONG POINTS · {progress.tier.name.toUpperCase()}</Text>
                  <Text style={styles.walletPts}>
                    {pointsBalance.toLocaleString('en-US')} PTS
                  </Text>
                </View>
                <View style={[styles.creditValuePill, { flexShrink: 0 }]}>
                  <Text style={styles.creditValueTxt}>
                    ${(pointsBalance / 100).toFixed(2)} Credit
                  </Text>
                </View>
              </View>

              {/* Next Actionable Milestone Bar */}
              <View style={styles.progressSection}>
                <View style={styles.rowBetween}>
                  <Text style={styles.milestoneLbl}>
                    {nextMilestone
                      ? `Next Reward: ${nextMilestone.title}`
                      : 'All Rewards Unlocked'}
                  </Text>
                  <Text style={styles.goalTxt}>
                    {nextMilestone
                      ? `${pointsBalance.toLocaleString('en-US')} / ${nextMilestone.pointsCost.toLocaleString('en-US')} pts`
                      : '50,000+ pts'}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${milestonePct}%`, backgroundColor: COLORS.navy },
                    ]}
                  />
                </View>
              </View>

              {/* Dedicated 50,000 Apex Callout */}
              <View style={styles.apexCallout}>
                <View style={styles.rowBetween}>
                  <Text style={styles.apexTitle}>
                    Apex Goal: 50,000 pts = FREE $550 ECU Reflash
                  </Text>
                  <Text style={styles.apexPct}>{pctToFreeFlash}%</Text>
                </View>
                <Text style={styles.apexSub}>
                  {ptsRemainingToApex > 0
                    ? `${ptsRemainingToApex.toLocaleString('en-US')} pts remaining · ${pctToFreeFlash}% to Championship Bench Tune`
                    : 'FREE $550 Championship ECU Reflash unlocked!'}
                </Text>
              </View>

              <Text style={styles.rulesNote}>
                Earn 5 pts per $1 on retail orders (100 pts = $1.00 store credit). In-house rewards
                give extra credit value — store credit &amp; in-house value only.
              </Text>

              <Text style={styles.fieldLbl}>Voucher Delivery Email</Text>
              <TextInput
                value={rewardsEmail}
                onChangeText={setRewardsEmail}
                placeholder="rider@email.com for store credit codes"
                placeholderTextColor={COLORS.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.fieldInput}
              />
            </View>

            {dealerEnabled ? (
              <View style={styles.warnBanner}>
                <Ionicons name="alert-circle" size={16} color={COLORS.amberDark} />
                <Text style={styles.warnBannerTxt}>
                  Dealer pricing is active. Wholesale orders do not earn or redeem Strong Points. Sign
                  out of Dealer mode in the Dealer tab to redeem.
                </Text>
              </View>
            ) : null}

            {claimStatus ? (
              <View
                style={claimStatus.type === 'warning' ? styles.warnBanner : styles.okBanner}
              >
                <Ionicons
                  name={claimStatus.type === 'warning' ? 'alert-circle' : 'checkmark-circle'}
                  size={17}
                  color={claimStatus.type === 'warning' ? COLORS.amberDark : COLORS.green}
                />
                <Text
                  style={
                    claimStatus.type === 'warning' ? styles.warnBannerTxt : styles.okBannerTxt
                  }
                >
                  {claimStatus.text}
                </Text>
              </View>
            ) : null}

            {issuedVouchers.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.eyebrow}>MY STORE CREDIT CODES</Text>
                {issuedVouchers.map((v) => (
                  <View key={v.code} style={styles.voucherIssuedRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.voucherIssuedCode}>{v.code}</Text>
                      <Text style={styles.cardSub}>{v.title} · {v.date}</Text>
                    </View>
                    <Pressable onPress={() => handleCopyCode(v.code)} style={styles.copyCodeBtn}>
                      <Text style={styles.copyCodeTxt}>Copy</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={{ gap: 4 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Store Credit &amp; In-House Vouchers</Text>
                <Pressable
                  onPress={() => {
                    setClaimStatus(null);
                    setCombineMode((v) => {
                      if (v) setSelectedCombineIds([]);
                      return !v;
                    });
                  }}
                  style={[styles.combineBtn, combineMode && styles.combineBtnActive]}
                >
                  <Text
                    style={[
                      styles.combineBtnTxt,
                      combineMode && { color: COLORS.white },
                    ]}
                  >
                    {combineMode ? 'Cancel Combine' : 'Combine Credit'}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.cardSub}>
                Stack unlocked store-credit codes into one checkout voucher with Combine Credit.
              </Text>
            </View>

            {combineMode ? (
              <View style={styles.combineBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eyebrow}>NEW COMBINED STORE CREDIT</Text>
                  <Text style={styles.cardTitle}>${combineTotals.totalDollars.toFixed(2)} Store Credit</Text>
                  <Text style={styles.cardSub}>
                    {combineTotals.count > 0
                      ? `${combineTotals.count} selected · ${combineTotals.totalPts.toLocaleString('en-US')} pts`
                      : 'Check unlocked store-credit certificates below'}
                  </Text>
                </View>
                <Pressable
                  disabled={!combineTotals.canAfford}
                  onPress={handleRedeemCombined}
                  style={[
                    styles.smallPrimaryBtn,
                    !combineTotals.canAfford && { backgroundColor: COLORS.muted },
                  ]}
                >
                  <Text style={styles.smallPrimaryTxt}>Issue Code</Text>
                </Pressable>
              </View>
            ) : null}

            {sortedCatalog.map((item) => {
              const unlocked = pointsBalance >= item.pointsCost;
              const isApex = item.id === 'free-flash';
              const isCombinable = item.category === 'credit' && unlocked;
              const checked = selectedCombineIds.includes(item.id);
              const [stampTop, stampBot] = getStampLines(item);

              return (
                <View
                  key={item.id}
                  style={[
                    styles.voucherCard,
                    isApex && { borderColor: COLORS.red },
                    checked && { borderColor: COLORS.green },
                  ]}
                >
                  <View
                    style={[
                      styles.stampCol,
                      unlocked ? styles.stampUnlocked : styles.stampLocked,
                      isApex && unlocked && { backgroundColor: COLORS.red },
                    ]}
                  >
                    <Text
                      style={[
                        styles.stampTopTxt,
                        !unlocked && { color: COLORS.ink },
                      ]}
                    >
                      {stampTop}
                    </Text>
                    <Text
                      style={[
                        styles.stampBotTxt,
                        !unlocked && { color: COLORS.muted },
                      ]}
                    >
                      {stampBot}
                    </Text>
                  </View>

                  <View style={styles.voucherBody}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.rewardBadge}>{item.badge}</Text>
                      <Text style={styles.rewardCost}>{item.pointsCost.toLocaleString('en-US')} pts</Text>
                    </View>
                    <Text style={styles.rewardTitle}>{item.title}</Text>
                    <Text style={styles.rewardValue}>{item.storeValueLabel}</Text>
                    <Text style={styles.bodyTxt}>{item.note}</Text>

                    {combineMode && isCombinable ? (
                      <Pressable onPress={() => toggleCombineItem(item)} style={styles.checkRow}>
                        <Ionicons
                          name={checked ? 'checkbox' : 'square-outline'}
                          size={19}
                          color={checked ? COLORS.green : COLORS.inkSoft}
                        />
                        <Text style={styles.checkRowTxt}>
                          {checked ? 'Selected for Combined Credit' : 'Include in Combined Credit'}
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        disabled={!unlocked}
                        onPress={() => handleClaim(item)}
                        style={[
                          styles.claimBtn,
                          unlocked ? styles.claimBtnReady : styles.claimBtnLocked,
                        ]}
                      >
                        <Text
                          style={[
                            styles.claimBtnTxt,
                            !unlocked && { color: COLORS.muted },
                          ]}
                        >
                          {unlocked
                            ? 'Redeem Voucher'
                            : `${(item.pointsCost - pointsBalance).toLocaleString('en-US')} pts to go`}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* ================= SECTION 4: AUTHORIZED DEALER PORTAL ================= */}
        {section === 'dealer' ? (
          <View style={styles.sectionStack}>
            {dealerEnabled ? (
              <>
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.eyebrow, { color: COLORS.green }]}>PRO / SHOP B2B BENCH</Text>
                      <Text style={styles.cardTitle}>
                        {dealerShopName || 'Authorized Dealer'}
                      </Text>
                      <Text style={styles.cardSub}>
                        -20% RIVA / Worx / Fizzle · -10% Kits · $400 Yamaha ECU · QuickBooks POs
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setDealerEnabled(false);
                        showToast('Dealer pricing off — retail prices & Strong Points restored');
                      }}
                      style={[styles.dealerAuthBtn, { backgroundColor: COLORS.red }]}
                    >
                      <Text style={styles.smallPrimaryTxt}>Sign Out</Text>
                    </Pressable>
                  </View>
                </View>
                <DealerWorkbenchPanel hideModeCard />
              </>
            ) : (
              <View style={styles.dealerSingleCard}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={styles.eyebrow}>PRO / SHOP B2B WHOLESALE</Text>
                    <Text style={styles.sectionTitle}>Authorized Dealer Portal</Text>
                  </View>
                  <Ionicons name="lock-closed-outline" size={20} color={COLORS.navy} />
                </View>
                <Text style={styles.bodyTxt}>
                  Sign in with your approved marine dealer email &amp; 4-digit shop code to unlock live
                  wholesale net pricing across the app, barcode box scanner, and QuickBooks PO invoicing.
                </Text>
                <View style={styles.dealerPerks}>
                  <Text style={styles.dealerPerkItem}>• -20% Off RIVA Racing, Worx Racing &amp; Fizzle</Text>
                  <Text style={styles.dealerPerkItem}>• -10% Off Dean&apos;s Team Performance Stage Kits</Text>
                  <Text style={styles.dealerPerkItem}>• $400 Flat Dealer Bench ECU Reflash</Text>
                </View>
                <Pressable
                  onPress={() => setDealerSignInOpen(true)}
                  style={styles.dealerPrimaryBtn}
                >
                  <Ionicons name="briefcase-outline" size={16} color={COLORS.white} />
                  <Text style={styles.dealerPrimaryTxt}>Dealer Sign-In</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}

        {/* ================= SECTION 5: PROFILE, BUILD LIST & PRIVACY ================= */}
        {section === 'profile' ? (
          <View style={styles.sectionStack}>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>SHORTCUTS &amp; TOOLS</Text>
              {[
                { label: `My Build List (${buildList.length} saved)`, icon: 'layers-outline' as const, route: '/build-list' },
                { label: `Custom Package Request (${customRequests.length} active)`, icon: 'construct-outline' as const, route: '/custom-package' },
                { label: 'Performance Packages Hub', icon: 'rocket-outline' as const, route: '/packages' },
                { label: 'Build & Speed Estimator', icon: 'analytics-outline' as const, route: '/estimator' },
                { label: "Winner's Circle & Race Heritage", icon: 'ribbon-outline' as const, route: '/winners-circle' },
                { label: 'Barcode & SKU Quick Scanner', icon: 'barcode-outline' as const, route: '/scanner' },
              ].map((item) => (
                <Pressable
                  key={item.route}
                  onPress={() => router.push(item.route as any)}
                  style={styles.menuRow}
                >
                  <Ionicons name={item.icon} size={18} color={COLORS.navy} />
                  <Text style={styles.menuRowTxt}>{item.label}</Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
                </Pressable>
              ))}
            </View>

            {/* Push Alert Preferences (Moved into Profile) */}
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Push Alerts &amp; ECU Updates</Text>
                  <Text style={styles.cardSub}>Bench returns, restocks &amp; promo drops</Text>
                </View>
                <Pressable onPress={handleSendTestPush} style={styles.smallPrimaryBtn}>
                  <Text style={styles.smallPrimaryTxt}>Test Alert</Text>
                </Pressable>
              </View>
              {pushNote ? <Text style={styles.okBannerTxt}>{pushNote}</Text> : null}
              {[
                { key: 'ecuReturn' as const, title: 'Mail-In ECU Return Tracking', sub: 'Alert when flashed ECU ships back from Winter Park' },
                { key: 'backInStock' as const, title: 'Back-in-Stock Hardware', sub: 'SVHO clutches, Fizzle coolers & Solas props' },
                { key: 'raceContingency' as const, title: 'Double-Points & Race Drops', sub: 'Race weekend promos & Strong Points boosts' },
                { key: 'dealerBulletins' as const, title: 'Dealer Tech Bulletins', sub: 'Wholesale price & calibration notes' },
              ].map((t) => (
                <View key={t.key} style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.switchTitle}>{t.title}</Text>
                    <Text style={styles.cardSub}>{t.sub}</Text>
                  </View>
                  <Switch
                    value={pushTopics[t.key]}
                    onValueChange={() => togglePushTopic(t.key)}
                    trackColor={{ false: COLORS.borderStrong, true: COLORS.green }}
                    thumbColor={COLORS.white}
                  />
                </View>
              ))}
            </View>

            {/* Support & Winter Park Contact */}
            <View style={styles.card}>
              <Text style={styles.eyebrow}>WINTER PARK HEADQUARTERS</Text>
              <Text style={styles.cardTitle}>{SHOP_CONFIG.storeName}</Text>
              <Text style={styles.bodyTxt}>{SHOP_CONFIG.shopAddress}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <Pressable
                  onPress={() => Linking.openURL(SHOP_CONFIG.phoneTel).catch(() => {})}
                  style={[styles.smallPrimaryBtn, { flex: 1 }]}
                >
                  <Ionicons name="call" size={14} color={COLORS.white} />
                  <Text style={styles.smallPrimaryTxt}>{SHOP_CONFIG.phoneDisplay}</Text>
                </Pressable>
                <Pressable
                  onPress={() => Linking.openURL(`mailto:${SHOP_CONFIG.supportEmail}`).catch(() => {})}
                  style={[styles.smallPrimaryBtn, { flex: 1, backgroundColor: COLORS.navy }]}
                >
                  <Ionicons name="mail" size={14} color={COLORS.white} />
                  <Text style={styles.smallPrimaryTxt}>Email Support</Text>
                </Pressable>
              </View>
            </View>

            {/* Privacy & Account (App Store Compliance) */}
            <View style={styles.card}>
              <Text style={styles.eyebrow}>PRIVACY &amp; ACCOUNT</Text>
              <View style={styles.menuRow}>
                <Ionicons name="ban-outline" size={18} color={COLORS.inkSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuRowTxt}>Blocked riders</Text>
                  <Text style={styles.cardSub}>
                    {blockedHandles.length === 0
                      ? 'You have not blocked anyone.'
                      : `${blockedHandles.length} blocked · tap handle to unblock`}
                  </Text>
                  {blockedHandles.length > 0 ? (
                    <View style={styles.blockedWrap}>
                      {blockedHandles.map((h) => (
                        <Pressable key={h} onPress={() => unblockRider(h)} style={styles.blockedChip}>
                          <Text style={styles.blockedChipTxt}>{h}</Text>
                          <Ionicons name="close" size={12} color={COLORS.inkSoft} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
              {[
                { key: 'privacy' as const, icon: 'shield-checkmark-outline' as const, label: 'Privacy Policy' },
                { key: 'terms' as const, icon: 'document-text-outline' as const, label: 'Terms of Service' },
                { key: 'delete' as const, icon: 'trash-outline' as const, label: 'Delete my account & data' },
              ].map((row) => (
                <Pressable
                  key={row.key}
                  onPress={() => setLegalModal(row.key)}
                  style={styles.menuRow}
                >
                  <Ionicons
                    name={row.icon}
                    size={18}
                    color={row.key === 'delete' ? COLORS.red : COLORS.inkSoft}
                  />
                  <Text
                    style={[
                      styles.menuRowTxt,
                      row.key === 'delete' && { color: COLORS.red },
                    ]}
                  >
                    {row.label}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
                </Pressable>
              ))}
              <Text style={styles.versionFoot}>Dean Strong Watercraft Performance · v1.0.0</Text>
            </View>
          </View>
        ) : null}
      </ScrollView>

      <DealerSignInModal visible={dealerSignInOpen} onClose={() => setDealerSignInOpen(false)} />

      {/* Add New Watercraft Modal */}
      <Modal
        visible={addSkiModalVisible}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setAddSkiModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Add Watercraft to Garage</Text>
              <Pressable onPress={() => setAddSkiModalVisible(false)} hitSlop={6} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            <Text style={styles.fieldLbl}>Ski Nickname</Text>
            <TextInput
              value={newNickname}
              onChangeText={setNewNickname}
              placeholder="e.g. Weekend GP1800R"
              placeholderTextColor={COLORS.muted}
              style={styles.fieldInput}
            />

            <Text style={styles.fieldLbl}>Platform</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 12 }}>
              {PWC_PLATFORMS.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setNewPlatformId(p.id)}
                  style={[styles.platChip, newPlatformId === p.id && styles.platChipActive]}
                >
                  <Text style={[styles.platChipTxt, newPlatformId === p.id && { color: COLORS.white }]}>
                    {p.shortName}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLbl}>Year</Text>
                <TextInput value={newYear} onChangeText={setNewYear} keyboardType="numeric" style={styles.fieldInput} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLbl}>Engine Hours</Text>
                <TextInput value={newHours} onChangeText={setNewHours} keyboardType="numeric" style={styles.fieldInput} />
              </View>
            </View>

            <Text style={styles.fieldLbl}>ECU Stage / Tune</Text>
            <TextInput value={newEcuStage} onChangeText={setNewEcuStage} style={styles.fieldInput} />

            <Pressable onPress={handleSaveNewSki} style={styles.primaryFullBtn}>
              <Text style={styles.primaryFullTxt}>Save Watercraft</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Privacy / Terms / Account Deletion Modal */}
      <Modal
        visible={Boolean(legalModal)}
        transparent
        animationType={Platform.OS === 'web' ? 'none' : 'fade'}
        onRequestClose={() => setLegalModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : legalModal === 'terms'
                  ? 'Terms of Service'
                  : 'Delete Account & Data'}
              </Text>
              <Pressable onPress={() => setLegalModal(null)} hitSlop={6} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            {legalModal === 'privacy' ? (
              <>
                <Text style={styles.bodyTxt}>
                  Dean Strong Watercraft Performance stores your Ski Garage profiles, GPS speed logs,
                  Build List, and 4-digit ECU map notes locally on your device. Checkout &amp;
                  catalog requests communicate directly over encrypted TLS with deanstrong.cc Shopify
                  APIs with zero third-party ad tracking.
                </Text>
                <Pressable
                  onPress={() =>
                    Linking.openURL('https://deanstrong.cc/policies/privacy-policy').catch(() => {})
                  }
                  style={styles.legalNavyBtn}
                >
                  <Text style={styles.smallPrimaryTxt}>Open Full Policy on deanstrong.cc</Text>
                </Pressable>
              </>
            ) : legalModal === 'terms' ? (
              <>
                <Text style={styles.bodyTxt}>
                  ECU bench calibrations, supercharger hardware, and performance packages are built
                  to spec in Winter Park, FL. Strong Points redeem strictly for store credit and
                  in-house tuning value. Riders remain solely responsible for local waterway speed
                  laws and closed-course competition safety.
                </Text>
                <Pressable
                  onPress={() =>
                    Linking.openURL('https://deanstrong.cc/policies/terms-of-service').catch(() => {})
                  }
                  style={styles.legalNavyBtn}
                >
                  <Text style={styles.smallPrimaryTxt}>Open Full Terms on deanstrong.cc</Text>
                </Pressable>
              </>
            ) : legalModal === 'delete' ? (
              <>
                <Text style={styles.bodyTxt}>
                  You can erase your local Ski Garage, saved GPS runs, Build List, and email settings
                  from this device right now, or email Winter Park support to delete server-side
                  orders &amp; dealer records.
                </Text>
                <Pressable onPress={handleWipeLocalData} style={styles.primaryFullBtn}>
                  <Ionicons name="trash-outline" size={16} color={COLORS.white} />
                  <Text style={styles.primaryFullTxt}>Erase Local App Data Now</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      `mailto:${SHOP_CONFIG.supportEmail}?subject=${encodeURIComponent(
                        'Delete my Dean Strong app account'
                      )}&body=${encodeURIComponent(
                        `Please delete my Dean Strong app account and Rider Club data.\nName: ${riderProfile.displayName}\nHandle: ${riderProfile.handle}`
                      )}`
                    ).catch(() => {})
                  }
                  style={styles.legalNavyBtn}
                >
                  <Text style={styles.smallPrimaryTxt}>Email Support Deletion Request</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: { flex: 1, backgroundColor: COLORS.surface },
  canvas: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, paddingBottom: 38, gap: 13 },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 10,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlate: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  profileTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15.5,
    fontWeight: '700',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  profileSub: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  badgePill: {
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C7D6EE',
    borderRadius: RADIUS.xs,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  badgePillTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  profileLake: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 1,
  },
  editBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  editBtnText: {
    color: COLORS.navy,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  editForm: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 7,
  },
  twoCol: { flexDirection: 'row', gap: 8 },
  fieldLbl: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontWeight: '700',
  },
  fieldInput: {
    minHeight: 40,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: COLORS.ink,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  saveProfileBtn: {
    minHeight: 44,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  saveProfileBtnTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13,
    fontWeight: '700',
  },
  statsRow: { flexDirection: 'row', gap: 6 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  statVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statLbl: {
    color: COLORS.muted,
    fontFamily: FONTS.bold,
    fontSize: 10,
    marginTop: 1,
  },
  segRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 2,
    paddingVertical: 6,
  },
  segBtnActive: {
    backgroundColor: COLORS.navy,
  },
  segTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  segTxtActive: { color: COLORS.white },
  sectionStack: { gap: 11 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eyebrow: {
    color: COLORS.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '700',
  },
  cardTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
  },
  cardSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
  },
  bodyTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  smallPrimaryBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 13,
  },
  smallPrimaryTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  skiCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 13,
    gap: 8,
  },
  skiCardSelected: {
    borderColor: COLORS.navy,
  },
  badgeLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  tagPill: {
    backgroundColor: COLORS.blueSoft,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  tagPillSelected: {
    backgroundColor: COLORS.red,
  },
  tagPillTxt: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  platTxt: {
    color: COLORS.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
  },
  skiTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '700',
  },
  hrsBox: {
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  hrsVal: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  skiControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 9,
  },
  hourRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepLbl: { color: COLORS.muted, fontFamily: FONTS.bold, fontSize: 11 },
  hourBtn: {
    minWidth: 40,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 9,
  },
  hourBtnTxt: { color: COLORS.ink, fontFamily: FONTS.monoBold, fontSize: 12, fontWeight: '700' },
  browseFitBtn: {
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
  },
  browseFitTxt: { color: COLORS.white, fontFamily: FONTS.bold, fontSize: 12, fontWeight: '700' },
  removeConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  removeInitBtn: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.redSoft,
  },
  removeInitTxt: {
    color: COLORS.red,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  confirmRemoveBtn: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.red,
  },
  confirmRemoveTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  cancelRemoveBtn: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  cancelRemoveTxt: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  maintHeaderRow: {
    gap: 2,
    marginTop: 4,
  },
  primaryFullBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.red,
    borderRadius: RADIUS.sm,
  },
  primaryFullTxt: { color: COLORS.white, fontFamily: FONTS.bold, fontSize: 13.5, fontWeight: '700' },
  okBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  okBannerTxt: { flex: 1, color: COLORS.green, fontFamily: FONTS.bold, fontSize: 12 },
  warnBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  warnBannerTxt: { flex: 1, color: COLORS.amberDark, fontFamily: FONTS.bold, fontSize: 12 },
  statusBadge: {
    borderWidth: 1,
    borderRadius: RADIUS.xs,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
  },
  statusBadgeTxt: { fontFamily: FONTS.monoBold, fontSize: 10, fontWeight: '700' },
  track: {
    height: 8,
    borderRadius: RADIUS.xs,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: RADIUS.xs },
  matchedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  matchedLbl: { color: COLORS.green, fontFamily: FONTS.monoBold, fontSize: 10, fontWeight: '700' },
  matchedName: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 12.5, fontWeight: '700' },
  matchedPrice: { color: COLORS.ink, fontFamily: FONTS.monoBold, fontSize: 13, fontWeight: '700' },
  doneBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
  },
  doneBtnTxt: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 12.5, fontWeight: '700' },
  reflashCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    padding: 14,
  },
  reflashCtaTitle: { color: COLORS.white, fontFamily: FONTS.bold, fontSize: 14, fontWeight: '700' },
  reflashCtaSub: { color: '#DBEAFE', fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  walletCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 10,
  },
  walletPts: {
    color: COLORS.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  creditValuePill: {
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#A7DFC5',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  creditValueTxt: { color: COLORS.green, fontFamily: FONTS.monoBold, fontSize: 11.5, fontWeight: '700' },
  progressSection: { gap: 5 },
  milestoneLbl: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 12 },
  goalTxt: { color: COLORS.navy, fontFamily: FONTS.monoBold, fontSize: 11.5, fontWeight: '700' },
  apexCallout: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F2B8B0',
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  apexTitle: { color: COLORS.redDark, fontFamily: FONTS.bold, fontSize: 12, fontWeight: '700' },
  apexPct: { color: COLORS.red, fontFamily: FONTS.monoBold, fontSize: 12, fontWeight: '700' },
  apexSub: { color: COLORS.inkSoft, fontFamily: FONTS.regular, fontSize: 11.5 },
  rulesNote: { color: COLORS.muted, fontFamily: FONTS.regular, fontSize: 11.5, lineHeight: 16.5 },
  voucherIssuedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  voucherIssuedCode: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  copyCodeBtn: {
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
  },
  copyCodeTxt: { color: COLORS.white, fontFamily: FONTS.bold, fontSize: 12, fontWeight: '700' },
  combineBtn: {
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
  },
  combineBtnActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  combineBtnTxt: { color: COLORS.navy, fontFamily: FONTS.bold, fontSize: 11.5, fontWeight: '700' },
  combineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  voucherCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  stampCol: {
    width: 74,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  stampUnlocked: { backgroundColor: COLORS.navy },
  stampLocked: { backgroundColor: COLORS.photoStage },
  stampTopTxt: { color: COLORS.white, fontFamily: FONTS.monoBold, fontSize: 13, fontWeight: '700' },
  stampBotTxt: { color: '#DBEAFE', fontFamily: FONTS.monoBold, fontSize: 9.5, fontWeight: '700' },
  voucherBody: { flex: 1, padding: 11, gap: 4 },
  rewardBadge: { color: COLORS.navy, fontFamily: FONTS.monoBold, fontSize: 10, fontWeight: '700' },
  rewardCost: { color: COLORS.ink, fontFamily: FONTS.monoBold, fontSize: 12, fontWeight: '700' },
  rewardTitle: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 14, fontWeight: '700' },
  rewardValue: { color: COLORS.green, fontFamily: FONTS.bold, fontSize: 12, fontWeight: '700' },
  claimBtn: {
    minHeight: 38,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  claimBtnReady: { backgroundColor: COLORS.red },
  claimBtnLocked: { backgroundColor: COLORS.photoStage, borderWidth: 1, borderColor: COLORS.border },
  claimBtnTxt: { color: COLORS.white, fontFamily: FONTS.bold, fontSize: 12, fontWeight: '700' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 36 },
  checkRowTxt: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 9,
  },
  switchTitle: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 12.5, fontWeight: '700' },
  dealerAuthBtn: {
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
  },
  dealerSingleCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 14,
    gap: 10,
  },
  dealerPerks: {
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
  dealerPerkItem: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  dealerPrimaryBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    marginTop: 2,
  },
  dealerPrimaryTxt: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  menuRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  menuRowTxt: { flex: 1, color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 13, fontWeight: '700' },
  blockedWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  blockedChip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
  },
  blockedChipTxt: { color: COLORS.inkSoft, fontFamily: FONTS.bold, fontSize: 11 },
  versionFoot: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 16,
    gap: 9,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { color: COLORS.ink, fontFamily: FONTS.displayBold, fontSize: 21, lineHeight: 23, fontWeight: '700' },
  legalNavyBtn: {
    minHeight: 44,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  platChip: {
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: COLORS.photoStage,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  platChipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  platChipTxt: { color: COLORS.inkSoft, fontFamily: FONTS.bold, fontSize: 11.5 },
});
