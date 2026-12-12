import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { CARD_SHADOW, COLORS, FONTS, RADIUS, SHOP_CONFIG } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { DealerWorkbenchPanel } from '../../src/components/DealerWorkbenchPanel';
import { EcuReflashVaultPanel } from '../../src/components/EcuReflashVaultPanel';
import { DealerSignInModal } from '../../src/components/DealerSignInModal';
import { SkiFitmentModal } from '../../src/components/SkiFitmentModal';
import {
  AccountSectionKey,
  platformForSki,
  skiLabel,
  useAppState,
} from '../../src/context/AppStateContext';
import { SERVICE_INTERVALS } from '../../src/lib/pwcData';
import { fetchProductsByHandles, ProductSummary } from '../../src/lib/shopify';
import { computeDealerNet, formatMoney } from '../../src/lib/pricing';
import {
  STRONG_POINTS_PER_DOLLAR,
  STRONG_POINTS_REWARDS,
  STRONG_POINTS_WELCOME_BONUS,
} from '../../src/lib/rewards';
import { emailShop, handOffMessage } from '../../src/lib/sendToShop';

const SECTION_TABS: Array<{ key: AccountSectionKey; label: string; icon: any }> = [
  { key: 'garage', label: 'Garage', icon: 'water-outline' },
  { key: 'ecu', label: 'ECU', icon: 'flash-outline' },
  { key: 'rewards', label: 'Rewards', icon: 'trophy-outline' },
  { key: 'dealer', label: 'Dealer', icon: 'briefcase-outline' },
  { key: 'profile', label: 'Profile', icon: 'person-outline' },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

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
    removeSki,
    adjustSkiHours,
    markServiceDone,
    addProductToCart,
    addLinesToCart,
    cartBusy,
    requestShopFilter,
    buildList,
    customRequests,
    ecuCodes,
    riderProfile,
    updateRiderProfile,
    dealerEnabled,
    setDealerEnabled,
    dealerShopName,
    blockedHandles,
    unblockRider,
    showToast,
    eraseLocalData,
  } = useAppState();

  const [section, setSection] = useState<AccountSectionKey>('garage');
  const [dealerSignInOpen, setDealerSignInOpen] = useState(false);
  const [skiModalOpen, setSkiModalOpen] = useState(false);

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

  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'delete' | null>(null);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    if (accountIntent.nonce > 0) {
      setSection(accountIntent.section);
    }
  }, [accountIntent]);

  useEffect(() => {
    if (!activePlatform) {
      setPartMap({});
      return;
    }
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

  const visibleIntervals = activePlatform
    ? SERVICE_INTERVALS.filter(
        (interval) => !interval.requiresSupercharger || activePlatform.isSupercharged
      )
    : [];

  const openProfileEditor = () => {
    setNameInput(riderProfile.displayName);
    setHandleInput(riderProfile.handle);
    setLakeInput(riderProfile.homeLake);
    setBioInput(riderProfile.bio);
    setEditingProfile(true);
  };

  const handleSaveProfile = () => {
    const rawHandle = handleInput.trim().replace(/^@+/, '').replace(/\s+/g, '');
    updateRiderProfile({
      displayName: nameInput.trim(),
      handle: rawHandle ? `@${rawHandle}` : '',
      homeLake: lakeInput.trim(),
      bio: bioInput.trim(),
    });
    setEditingProfile(false);
    showToast('Profile saved on this phone');
  };

  const handleReorderAllMaintenance = async () => {
    if (!activeSki || !activePlatform) return;
    const candidates = activePlatform.maintenanceHandles
      .filter((mh) => Boolean(mh.handle))
      .map((mh) => {
        const interval = visibleIntervals.find((s) => s.key === mh.intervalKey);
        const lastH =
          activeSki.lastServiceHours[mh.intervalKey as keyof typeof activeSki.lastServiceHours] ??
          0;
        const hrsSince = Math.max(0, activeSki.engineHours - lastH);
        const isDue = interval ? hrsSince >= interval.everyHours * 0.75 : false;
        return { prod: partMap[mh.handle], isDue };
      })
      .filter(
        (item) =>
          item.prod &&
          item.prod.availableForSale &&
          item.prod.primaryVariantId &&
          item.prod.variants.length <= 1
      );

    const due = candidates.filter((d) => d.isDue);
    if (due.length === 0) {
      setGarageNote(
        candidates.length === 0
          ? 'Suggested parts are still loading or sold out online. Try again in a moment.'
          : 'Nothing is due yet. Use Reorder on a single part if you want it anyway.'
      );
      return;
    }

    const ok = await addLinesToCart(
      due.map((item) => ({ merchandiseId: item.prod!.primaryVariantId, quantity: 1 }))
    );
    if (ok) {
      setGarageNote(`Added ${due.length} due maintenance part${due.length === 1 ? '' : 's'} to your cart.`);
    }
  };

  const handleEmailSupport = async () => {
    const result = await emailShop('Question from the Dean Strong app', '');
    if (result !== 'email') showToast(handOffMessage(result), result === 'failed' ? 'error' : 'info');
  };

  const handleRequestStoreDeletion = async () => {
    const who = [riderProfile.displayName, riderProfile.handle].filter(Boolean).join(' / ');
    const result = await emailShop(
      'Please delete my deanstrong.cc customer account',
      `Hi Dean Strong team,\n\nPlease delete my deanstrong.cc customer account and the personal data you hold for me.\n\nThe email on my account: \nName${who ? ` (as in the app: ${who})` : ''}: \n\nSent from the Dean Strong app`
    );
    if (result !== 'email') showToast(handOffMessage(result), result === 'failed' ? 'error' : 'info');
  };

  const handleEraseLocalData = async () => {
    setErasing(true);
    try {
      await eraseLocalData();
      setEditingProfile(false);
      setGarageNote(null);
      setPartMap({});
      setLegalModal(null);
      setSection('garage');
      showToast('Erased everything this app saved on this phone.');
    } catch {
      showToast("Couldn't erase app data. Close the app and try again.", 'error');
    } finally {
      setErasing(false);
    }
  };

  const headerSubtitle =
    [riderProfile.handle, skiLabel(activeSki)].filter(Boolean).join(' · ') ||
    'Garage · ECU · Rewards · Dealer';
  const profileInitials = initials(riderProfile.displayName);

  return (
    <SafeAreaView style={styles.safeTop} edges={['top']}>
      <CommandHeader title="Rider Command" subtitle={headerSubtitle} />

      <ScrollView
        style={styles.canvas}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity header + quick counters (all stored on this phone) */}
        <View style={[styles.profileCard, CARD_SHADOW]}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              {profileInitials ? (
                <Text style={styles.avatarPlate}>{profileInitials}</Text>
              ) : (
                <Ionicons name="person" size={20} color={COLORS.voltBg} />
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.profileTitle} numberOfLines={1}>
                {riderProfile.displayName || 'Your Rider Profile'}
              </Text>
              {riderProfile.handle || riderProfile.badge ? (
                <View style={styles.nameRow}>
                  {riderProfile.handle ? (
                    <Text style={styles.profileSub} numberOfLines={1}>
                      {riderProfile.handle}
                    </Text>
                  ) : null}
                  {riderProfile.badge ? (
                    <View style={styles.badgePill}>
                      <Text style={styles.badgePillTxt}>{riderProfile.badge}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <Text style={styles.profileLake} numberOfLines={1}>
                {riderProfile.homeLake || 'Name and home lake are optional · saved on this phone'}
              </Text>
            </View>
            <Pressable
              onPress={() => (editingProfile ? setEditingProfile(false) : openProfileEditor())}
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
                    placeholder="Your name"
                    placeholderTextColor={COLORS.muted}
                    style={styles.fieldInput}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLbl}>@Handle</Text>
                  <TextInput
                    value={handleInput}
                    onChangeText={setHandleInput}
                    placeholder="@yourname"
                    placeholderTextColor={COLORS.muted}
                    autoCapitalize="none"
                    style={styles.fieldInput}
                  />
                </View>
              </View>
              <Text style={styles.fieldLbl}>Home Lake / City</Text>
              <TextInput
                value={lakeInput}
                onChangeText={setLakeInput}
                placeholder="Where you ride"
                placeholderTextColor={COLORS.muted}
                style={styles.fieldInput}
              />
              <Text style={styles.fieldLbl}>Rider Bio</Text>
              <TextInput
                value={bioInput}
                onChangeText={setBioInput}
                placeholder="Your ski and setup"
                placeholderTextColor={COLORS.muted}
                style={styles.fieldInput}
              />
              <Pressable onPress={handleSaveProfile} style={styles.saveProfileBtn}>
                <Text style={styles.saveProfileBtnTxt}>Save Profile</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.statsRow}>
            <Pressable onPress={() => setSection('garage')} style={styles.statBox}>
              <Text style={styles.statVal}>{skis.length}</Text>
              <Text style={styles.statLbl}>Skis</Text>
            </Pressable>
            <Pressable onPress={() => setSection('ecu')} style={styles.statBox}>
              <Text style={styles.statVal}>{ecuCodes.length}</Text>
              <Text style={styles.statLbl}>ECU Codes</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/gps')} style={styles.statBox}>
              <Text style={styles.statVal}>
                {riderProfile.verifiedPeakMph > 0 ? riderProfile.verifiedPeakMph.toFixed(1) : '—'}
              </Text>
              <Text style={styles.statLbl}>Top GPS MPH</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/build-list')} style={styles.statBox}>
              <Text style={styles.statVal}>{buildList.length}</Text>
              <Text style={styles.statLbl}>Build List</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.segRow}>
          {SECTION_TABS.map((t) => {
            const active = section === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setSection(t.key)}
                style={[styles.segBtn, active && styles.segBtnActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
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

        {/* ================= GARAGE & MAINTENANCE ================= */}
        {section === 'garage' ? (
          <View style={styles.sectionStack}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Your Watercraft ({skis.length})</Text>
              <Pressable onPress={() => setSkiModalOpen(true)} style={styles.smallPrimaryBtn}>
                <Ionicons name="add" size={15} color={COLORS.white} />
                <Text style={styles.smallPrimaryTxt}>Add Ski</Text>
              </Pressable>
            </View>

            {skis.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>No watercraft yet</Text>
                <Text style={styles.bodyTxt}>
                  Add your ski to see parts for your model, track engine hours, and get
                  maintenance reminders. It&apos;s saved on this phone only.
                </Text>
                <Pressable onPress={() => setSkiModalOpen(true)} style={styles.primaryFullBtn}>
                  <Ionicons name="add-circle-outline" size={17} color={COLORS.white} />
                  <Text style={styles.primaryFullTxt}>Add Your Watercraft</Text>
                </Pressable>
              </View>
            ) : null}

            {activeSki ? (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>Shop: Hide Other Models</Text>
                    <Text style={styles.cardSub}>
                      Hide parts tagged for models other than your {skiLabel(activeSki)}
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
            ) : null}

            {skis.map((ski) => {
              const selected = ski.id === activeSki?.id;
              const confirmingDelete = confirmRemoveSkiId === ski.id;
              const plat = platformForSki(ski);
              const details = [ski.ecuStage, `${ski.engineHours} engine hrs`]
                .filter(Boolean)
                .join(' · ');
              return (
                <View key={ski.id} style={[styles.skiCard, selected && styles.skiCardSelected]}>
                  <Pressable onPress={() => setActiveSkiId(ski.id)} style={styles.rowBetween}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.badgeLine}>
                        <View style={[styles.tagPill, selected && styles.tagPillSelected]}>
                          <Text style={[styles.tagPillTxt, selected && { color: COLORS.white }]}>
                            {selected ? 'ACTIVE SKI' : 'TAP TO SELECT'}
                          </Text>
                        </View>
                        {plat ? <Text style={styles.platTxt}>{plat.shortName}</Text> : null}
                      </View>
                      <Text style={styles.skiTitle}>{skiLabel(ski) || 'My Watercraft'}</Text>
                      <Text style={styles.cardSub}>{details}</Text>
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
                            accessibilityLabel={`Add ${d} engine hour${d === 1 ? '' : 's'}`}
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
                        <Text style={styles.browseFitTxt}>Parts for This Ski →</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.removeConfirmRow}>
                    {confirmingDelete ? (
                      <>
                        <Pressable
                          onPress={() => {
                            removeSki(ski.id);
                            setConfirmRemoveSkiId(null);
                            setGarageNote(`Removed ${skiLabel(ski) || 'that ski'} from your garage.`);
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
                </View>
              );
            })}

            {garageNote ? (
              <View style={styles.okBanner}>
                <Ionicons name="information-circle" size={16} color={COLORS.green} />
                <Text style={styles.okBannerTxt}>{garageNote}</Text>
              </View>
            ) : null}

            {activeSki && activePlatform ? (
              <>
                <View style={styles.maintHeaderRow}>
                  <Text style={styles.eyebrow}>HOUR-BASED REMINDERS</Text>
                  <Text style={styles.sectionTitle}>Maintenance Schedule</Text>
                  <Text style={styles.cardSub}>
                    Dean Strong&apos;s suggested intervals for performance skis, based on the hours
                    you log here. Your owner&apos;s manual lists the factory intervals.
                  </Text>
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
                  <Text style={styles.primaryFullTxt}>Add Due Maintenance Parts to Cart</Text>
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
                        : 'OK';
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
                  const partNeedsOptions = Boolean(part && part.variants.length > 1);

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
                          <Text style={[styles.statusBadgeTxt, { color: statusColor }]}>
                            {status}
                          </Text>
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
                            <Text style={styles.matchedLbl}>
                              SUGGESTED FOR {activePlatform.shortName.toUpperCase()}
                            </Text>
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
                              if (partNeedsOptions || !part.availableForSale) {
                                router.push(`/product/${encodeURIComponent(part.handle)}`);
                                return;
                              }
                              const ok = await addProductToCart(part, part.primaryVariantId, 1);
                              if (ok) setGarageNote(`Added ${part.title} to your cart.`);
                            }}
                            style={styles.smallPrimaryBtn}
                          >
                            <Text style={styles.smallPrimaryTxt}>
                              {!part.availableForSale
                                ? 'Details'
                                : partNeedsOptions
                                  ? 'Choose'
                                  : 'Reorder'}
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}

                      <Pressable
                        onPress={() => {
                          markServiceDone(activeSki.id, interval.key);
                          setGarageNote(
                            `Logged ${interval.label} done at ${activeSki.engineHours}h.`
                          );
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
              </>
            ) : null}
          </View>
        ) : null}

        {/* ================= ECU ================= */}
        {section === 'ecu' ? (
          <View style={styles.sectionStack}>
            <Pressable onPress={() => router.push('/reflash')} style={styles.reflashCta}>
              <Ionicons name="document-text-outline" size={18} color={COLORS.white} />
              <View style={{ flex: 1 }}>
                <Text style={styles.reflashCtaTitle}>Shipping an ECU to Winter Park?</Text>
                <Text style={styles.reflashCtaSub}>
                  Compare reflash tiers &amp; fill in the mail-in spec sheet →
                </Text>
              </View>
            </Pressable>
            <EcuReflashVaultPanel showMailInSlip compactTitle />
          </View>
        ) : null}

        {/* ================= STRONG POINTS (run on deanstrong.cc) ================= */}
        {section === 'rewards' ? (
          <View style={styles.sectionStack}>
            <View style={styles.walletCard}>
              <Text style={styles.eyebrow}>STRONG POINTS · DEANSTRONG.CC</Text>
              <Text style={styles.walletTitle}>
                Earn {STRONG_POINTS_PER_DOLLAR} points for every $1
              </Text>
              <Text style={styles.bodyTxt}>
                Strong Points are kept on your deanstrong.cc customer account. Create a free
                account for {STRONG_POINTS_WELCOME_BONUS} welcome points, then check your balance
                and claim rewards on the website. The app can&apos;t show your balance yet; to
                earn points on app orders, sign in to your account at checkout.
              </Text>
              <Pressable
                onPress={() => WebBrowser.openBrowserAsync(SHOP_CONFIG.rewardsUrl).catch(() => {})}
                style={styles.primaryFullBtn}
                accessibilityRole="link"
              >
                <Ionicons name="open-outline" size={16} color={COLORS.white} />
                <Text style={styles.primaryFullTxt}>Check Balance &amp; Claim Rewards</Text>
              </Pressable>
            </View>

            {dealerEnabled ? (
              <View style={styles.warnBanner}>
                <Ionicons name="alert-circle" size={16} color={COLORS.amberDark} />
                <Text style={styles.warnBannerTxt}>
                  Dealer orders don&apos;t earn Strong Points.
                </Text>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Reward Levels</Text>
            {STRONG_POINTS_REWARDS.map((reward) => (
              <View key={reward.points} style={styles.rewardRow}>
                <View style={styles.rewardPtsBox}>
                  <Text style={styles.rewardPts}>{reward.points.toLocaleString('en-US')}</Text>
                  <Text style={styles.rewardPtsLbl}>PTS</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.rewardTitle}>{reward.title}</Text>
                  <Text style={styles.cardSub}>
                    About{' '}
                    {formatMoney(Math.ceil(reward.points / STRONG_POINTS_PER_DOLLAR))} in orders
                  </Text>
                </View>
              </View>
            ))}
            <Text style={styles.cardSub}>
              Reward levels as listed on deanstrong.cc. The website&apos;s program terms apply.
            </Text>
          </View>
        ) : null}

        {/* ================= DEALER ================= */}
        {section === 'dealer' ? (
          <View style={styles.sectionStack}>
            {dealerEnabled ? (
              <>
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.eyebrow, { color: COLORS.green }]}>
                        DEALER PRICE PREVIEW
                      </Text>
                      <Text style={styles.cardTitle}>{dealerShopName || 'Dealer'}</Text>
                      <Text style={styles.cardSub}>
                        Prices in the app show estimated dealer net. Checkout charges retail; the
                        shop confirms your dealer pricing on your invoice.
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        setDealerEnabled(false);
                        showToast('Dealer preview off. Showing retail prices.', 'info');
                      }}
                      style={[styles.dealerAuthBtn, { backgroundColor: COLORS.red }]}
                    >
                      <Text style={styles.smallPrimaryTxt}>Turn Off</Text>
                    </Pressable>
                  </View>
                </View>
                <DealerWorkbenchPanel hideModeCard />
              </>
            ) : (
              <View style={styles.dealerSingleCard}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text style={styles.eyebrow}>PRO / SHOP WHOLESALE</Text>
                    <Text style={styles.sectionTitle}>Dealer Tools</Text>
                  </View>
                  <Ionicons name="briefcase-outline" size={20} color={COLORS.navy} />
                </View>
                <Text style={styles.bodyTxt}>
                  For approved Dean Strong dealers. Turn on the dealer preview to see estimated net
                  prices, scan box barcodes, and build a quick order you can email to the shop for
                  an invoice. Checkout in the app charges retail; dealer pricing is confirmed by the
                  shop on your invoice.
                </Text>
                <View style={styles.dealerPerks}>
                  <Text style={styles.dealerPerkItem}>
                    • Estimated dealer net on RIVA, Worx &amp; Fizzle parts
                  </Text>
                  <Text style={styles.dealerPerkItem}>
                    • Estimated dealer net on Dean&apos;s Team kits &amp; ECU services
                  </Text>
                  <Text style={styles.dealerPerkItem}>
                    • Not a dealer yet? Call {SHOP_CONFIG.phoneDisplay}
                  </Text>
                </View>
                <Pressable onPress={() => setDealerSignInOpen(true)} style={styles.dealerPrimaryBtn}>
                  <Ionicons name="briefcase-outline" size={16} color={COLORS.white} />
                  <Text style={styles.dealerPrimaryTxt}>Turn On Dealer Preview</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}

        {/* ================= PROFILE, SUPPORT & PRIVACY ================= */}
        {section === 'profile' ? (
          <View style={styles.sectionStack}>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>SHORTCUTS &amp; TOOLS</Text>
              {[
                {
                  label: `My Build List (${buildList.length} saved)`,
                  icon: 'layers-outline' as const,
                  route: '/build-list',
                },
                {
                  label: `Custom Package Requests (${customRequests.length} saved)`,
                  icon: 'construct-outline' as const,
                  route: '/custom-package',
                },
                {
                  label: 'Performance Packages',
                  icon: 'rocket-outline' as const,
                  route: '/packages',
                },
                {
                  label: 'Build & Speed Estimator',
                  icon: 'analytics-outline' as const,
                  route: '/estimator',
                },
                {
                  label: "Winner's Circle & Race Heritage",
                  icon: 'ribbon-outline' as const,
                  route: '/winners-circle',
                },
                {
                  label: 'Barcode & SKU Scanner',
                  icon: 'barcode-outline' as const,
                  route: '/scanner',
                },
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

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Order &amp; ECU Updates</Text>
              <Text style={styles.cardSub}>
                The app doesn&apos;t send notifications yet. Order, shipping and ECU return
                updates come by email from deanstrong.cc.
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.eyebrow}>WINTER PARK SHOP</Text>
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
                  onPress={handleEmailSupport}
                  style={[styles.smallPrimaryBtn, { flex: 1, backgroundColor: COLORS.navy }]}
                >
                  <Ionicons name="mail" size={14} color={COLORS.white} />
                  <Text style={styles.smallPrimaryTxt}>Email Support</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.eyebrow}>PRIVACY &amp; DATA</Text>
              {blockedHandles.length > 0 ? (
                <View style={styles.menuRow}>
                  <Ionicons name="ban-outline" size={18} color={COLORS.inkSoft} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuRowTxt}>Blocked riders</Text>
                    <Text style={styles.cardSub}>
                      {blockedHandles.length} blocked · tap a handle to unblock
                    </Text>
                    <View style={styles.blockedWrap}>
                      {blockedHandles.map((h) => (
                        <Pressable key={h} onPress={() => unblockRider(h)} style={styles.blockedChip}>
                          <Text style={styles.blockedChipTxt}>{h}</Text>
                          <Ionicons name="close" size={12} color={COLORS.inkSoft} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
              ) : null}
              {[
                {
                  key: 'privacy' as const,
                  icon: 'shield-checkmark-outline' as const,
                  label: 'Privacy Policy',
                },
                {
                  key: 'terms' as const,
                  icon: 'document-text-outline' as const,
                  label: 'Terms of Service',
                },
                {
                  key: 'delete' as const,
                  icon: 'trash-outline' as const,
                  label: 'Erase My Data',
                },
              ].map((row) => (
                <Pressable key={row.key} onPress={() => setLegalModal(row.key)} style={styles.menuRow}>
                  <Ionicons
                    name={row.icon}
                    size={18}
                    color={row.key === 'delete' ? COLORS.red : COLORS.inkSoft}
                  />
                  <Text style={[styles.menuRowTxt, row.key === 'delete' && { color: COLORS.red }]}>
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
      <SkiFitmentModal
        visible={skiModalOpen}
        startAdding
        onClose={() => setSkiModalOpen(false)}
      />

      {/* Privacy / Terms / Erase Modal */}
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
                    : 'Erase My Data'}
              </Text>
              <Pressable
                onPress={() => setLegalModal(null)}
                hitSlop={6}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </Pressable>
            </View>

            {legalModal === 'privacy' ? (
              <>
                <Text style={styles.bodyTxt}>
                  Your garage, GPS runs, build list, ECU codes, profile and saved forms stay on this
                  phone. The app talks to deanstrong.cc (Shopify) to load the catalog and your cart,
                  and checkout opens in a secure browser. Location is used only while you record a
                  GPS run. Forms reach the shop only when you send them from your own email app. No
                  ad tracking.
                </Text>
                <Pressable
                  onPress={() =>
                    WebBrowser.openBrowserAsync(
                      `${SHOP_CONFIG.websiteUrl}/policies/privacy-policy`
                    ).catch(() => {})
                  }
                  style={styles.legalNavyBtn}
                >
                  <Text style={styles.smallPrimaryTxt}>Read the Full Policy on deanstrong.cc</Text>
                </Pressable>
              </>
            ) : legalModal === 'terms' ? (
              <>
                <Text style={styles.bodyTxt}>
                  Orders, shipping, returns and Strong Points follow the terms on deanstrong.cc.
                  Speed estimates and GPS readings are for reference only. Riders are responsible for
                  local waterway speed laws and safe operation.
                </Text>
                <Pressable
                  onPress={() =>
                    WebBrowser.openBrowserAsync(
                      `${SHOP_CONFIG.websiteUrl}/policies/terms-of-service`
                    ).catch(() => {})
                  }
                  style={styles.legalNavyBtn}
                >
                  <Text style={styles.smallPrimaryTxt}>Read the Full Terms on deanstrong.cc</Text>
                </Pressable>
              </>
            ) : legalModal === 'delete' ? (
              <>
                <Text style={styles.bodyTxt}>
                  Erase removes everything this app saved on this phone: your garage, GPS runs,
                  build list, ECU codes, profile, saved forms, dealer preview and cart link. It
                  can&apos;t be undone.
                </Text>
                <Pressable
                  onPress={handleEraseLocalData}
                  disabled={erasing}
                  style={[styles.primaryFullBtn, { backgroundColor: COLORS.red }]}
                >
                  {erasing ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <Ionicons name="trash-outline" size={16} color={COLORS.white} />
                  )}
                  <Text style={styles.primaryFullTxt}>Erase App Data on This Phone</Text>
                </Pressable>
                <Text style={styles.cardSub}>
                  Orders and your deanstrong.cc customer account are kept by the store. To have
                  those deleted, email the shop.
                </Text>
                <Pressable onPress={handleRequestStoreDeletion} style={styles.legalNavyBtn}>
                  <Text style={styles.smallPrimaryTxt}>Email a Store Account Deletion Request</Text>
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
  dealerAuthBtn: {
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
  },
  walletTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '700',
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  rewardPtsBox: {
    minWidth: 70,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.blueSoft,
    borderRadius: RADIUS.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  rewardPts: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rewardPtsLbl: {
    color: COLORS.navy,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  rewardTitle: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 14, fontWeight: '700' },
});
