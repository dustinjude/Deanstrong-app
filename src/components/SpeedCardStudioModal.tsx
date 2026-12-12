import React, { useEffect, useState } from 'react';
import {
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COCKPIT, COLORS, FONTS, RADIUS } from '../theme/tokens';
import { BRAND_IMAGES } from '../lib/storeCatalog';
import { useAppState } from '../context/AppStateContext';

export interface SpeedCardRunInput {
  peakMph: number;
  zeroTo60Sec: number | null;
  zeroTo75Sec: number | null;
  distanceMiles?: number;
  skiName: string;
  timestamp?: string;
}

interface SpeedCardStudioModalProps {
  visible: boolean;
  onClose: () => void;
  run: SpeedCardRunInput;
}

type BannerKey = 'ramgeet' | 'action' | 'holeshot' | 'flag';

const BACKDROPS: Array<{ key: BannerKey; label: string; src: any }> = [
  { key: 'ramgeet', label: 'Race Glass', src: BRAND_IMAGES.raceRamgeet116Spray },
  { key: 'action', label: 'Offshore', src: BRAND_IMAGES.raceCaldwell193 },
  { key: 'holeshot', label: 'Holeshot', src: BRAND_IMAGES.raceHoleshot3Wide },
  { key: 'flag', label: 'Victory', src: BRAND_IMAGES.raceFlag114 },
];

export function SpeedCardStudioModal({
  visible,
  onClose,
  run,
}: SpeedCardStudioModalProps) {
  const router = useRouter();
  const { activeSki, activeEcuCode, riderProfile, addClubPost, showToast } = useAppState();

  const [bannerKey, setBannerKey] = useState<BannerKey>('ramgeet');
  const [customPhotoUri, setCustomPhotoUri] = useState<string | null>(null);
  const [setupLine, setSetupLine] = useState('');
  const [locationLine, setLocationLine] = useState(riderProfile.homeLake);
  const [ecuCodeText, setEcuCodeText] = useState(activeEcuCode || '4821');
  const [showSplits, setShowSplits] = useState(true);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSetupLine(activeSki.mods.join(' · ') || `${activeSki.ecuStage} · Verified Setup`);
      setLocationLine(riderProfile.homeLake || 'Winter Park, FL');
      setEcuCodeText(activeEcuCode || '4821');
      setShareNote(null);
    }
  }, [visible, activeSki, activeEcuCode, riderProfile.homeLake]);

  const activeBackdrop = BACKDROPS.find((b) => b.key === bannerKey) || BACKDROPS[0];

  const handlePickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 5],
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setCustomPhotoUri(res.assets[0].uri);
        setShareNote('Loaded your custom photo onto the Speed Graphic.');
      }
    } catch {
      setShareNote('Photo library unavailable here — pick one of the 4 Dean Strong race backdrops below.');
    }
  };

  const buildCaption = () => {
    const splits =
      showSplits && run.zeroTo60Sec !== null
        ? ` | 0–60: ${run.zeroTo60Sec}s${run.zeroTo75Sec ? ` | 0–75: ${run.zeroTo75Sec}s` : ''}`
        : '';
    return `${run.peakMph.toFixed(1)} MPH VERIFIED GPS on my ${activeSki.year} ${run.skiName}.${splits}\nSetup: ${setupLine}${ecuCodeText ? ` (Dean Strong ECU #${ecuCodeText})` : ''}\nLocation: ${locationLine}\nBuilt with @deanstrong.cc #DeanStrong #WatercraftPerformance #GPSVerified`;
  };

  const renderWebCanvasDataUrl = async (): Promise<string | null> => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      // Carbon background base
      ctx.fillStyle = '#0D1016';
      ctx.fillRect(0, 0, 1080, 1350);

      // Draw photo if available
      const imgSrc =
        customPhotoUri ||
        (typeof activeBackdrop.src === 'string'
          ? activeBackdrop.src
          : activeBackdrop.src?.uri || activeBackdrop.src?.default);

      if (imgSrc) {
        await new Promise<void>((resolve) => {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const scale = Math.max(1080 / img.width, 1350 / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            ctx.drawImage(img, (1080 - w) / 2, (1350 - h) / 2, w, h);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = imgSrc;
        });
      }

      // Dramatic motorsport top & bottom gradients
      const topGrad = ctx.createLinearGradient(0, 0, 0, 320);
      topGrad.addColorStop(0, 'rgba(11,14,20,0.88)');
      topGrad.addColorStop(1, 'rgba(11,14,20,0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, 1080, 320);

      const botGrad = ctx.createLinearGradient(0, 560, 0, 1350);
      botGrad.addColorStop(0, 'rgba(11,14,20,0)');
      botGrad.addColorStop(0.45, 'rgba(11,14,20,0.82)');
      botGrad.addColorStop(1, 'rgba(11,14,20,0.97)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, 560, 1080, 790);

      // Top red brand bar
      ctx.fillStyle = '#E03A24';
      ctx.fillRect(0, 0, 1080, 18);

      // Top badge pill
      ctx.fillStyle = '#E03A24';
      ctx.fillRect(64, 62, 370, 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 24px system-ui, -apple-system, sans-serif';
      ctx.fillText('DEAN STRONG · GPS VERIFIED', 84, 94);

      if (ecuCodeText.trim()) {
        ctx.fillStyle = '#F6F8C8';
        ctx.fillRect(830, 62, 186, 48);
        ctx.fillStyle = '#1E2008';
        ctx.font = '900 26px system-ui, -apple-system, sans-serif';
        ctx.fillText(`ECU #${ecuCodeText.trim()}`, 856, 95);
      }

      // Giant MPH Hero
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 184px system-ui, -apple-system, sans-serif';
      ctx.fillText(run.peakMph.toFixed(1), 60, 880);
      ctx.fillStyle = '#E03A24';
      ctx.font = '900 58px system-ui, -apple-system, sans-serif';
      ctx.fillText('MPH TOP SPEED', 64, 950);

      // Splits row
      if (showSplits) {
        ctx.fillStyle = 'rgba(20,25,34,0.92)';
        ctx.fillRect(64, 985, 290, 96);
        ctx.fillRect(374, 985, 290, 96);
        ctx.fillRect(684, 985, 332, 96);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 20px system-ui, sans-serif';
        ctx.fillText('0–60 MPH', 86, 1018);
        ctx.fillText('0–75 MPH', 396, 1018);
        ctx.fillText('LOCATION', 706, 1018);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.fillText(run.zeroTo60Sec !== null ? `${run.zeroTo60Sec}s` : '—', 86, 1062);
        ctx.fillText(run.zeroTo75Sec !== null ? `${run.zeroTo75Sec}s` : '—', 396, 1062);
        ctx.font = '800 24px system-ui, sans-serif';
        ctx.fillText((locationLine || 'Winter Park, FL').slice(0, 22), 706, 1060);
      }

      // Hull & Setup block
      ctx.fillStyle = '#F6F8C8';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.fillText(`${activeSki.year} ${run.skiName}`.toUpperCase(), 64, 1142);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 26px system-ui, sans-serif';
      const setupClean = setupLine.trim() || 'Dean Strong Performance Setup';
      ctx.fillText(setupClean.slice(0, 62), 64, 1188);
      if (setupClean.length > 62) {
        ctx.fillText(setupClean.slice(62, 124), 64, 1224);
      }

      // Footer watermark
      ctx.fillStyle = '#64748B';
      ctx.fillRect(64, 1260, 952, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText(`${riderProfile.handle}  ·  DEANSTRONG.CC`, 64, 1304);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText('WINTER PARK, FL · 8× WORLD TITLES', 595, 1304);

      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  };

  const handleDownloadGraphic = async () => {
    if (Platform.OS === 'web') {
      const dataUrl = await renderWebCanvasDataUrl();
      if (dataUrl && typeof document !== 'undefined') {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `deanstrong-${run.peakMph.toFixed(1)}mph-speedcard.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setShareNote('Downloaded 1080×1350 PNG Speed Graphic ready for Instagram & Facebook!');
        showToast('Saved Speed Card Graphic PNG');
        return;
      }
    }
    await handleShareSocial('Instagram / Facebook');
  };

  const handleShareSocial = async (platformLabel: string) => {
    const caption = buildCaption();
    try {
      if (Platform.OS === 'web') {
        const nav: any = typeof navigator !== 'undefined' ? navigator : null;
        if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(caption).catch(() => {});
        }
        const dataUrl = await renderWebCanvasDataUrl();
        if (nav?.share && dataUrl) {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], `deanstrong-${run.peakMph.toFixed(1)}mph.png`, {
            type: 'image/png',
          });
          if (nav.canShare && nav.canShare({ files: [file] })) {
            await nav.share({
              title: `${run.peakMph.toFixed(1)} MPH · Dean Strong Verified`,
              text: caption,
              files: [file],
            });
            setShareNote(`Opened ${platformLabel} share sheet with PNG graphic & caption.`);
            return;
          }
        }
        setShareNote(
          `${platformLabel} caption copied! Tap "Save PNG Graphic" below to post to ${platformLabel}.`
        );
        showToast(`Copied ${platformLabel} Speed Brag caption`);
        return;
      }

      await Share.share({
        title: `${run.peakMph.toFixed(1)} MPH · Dean Strong Verified`,
        message: caption,
      });
      setShareNote(`Shared ${run.peakMph.toFixed(1)} MPH speed card to ${platformLabel}.`);
    } catch {
      setShareNote(`Ready to share to ${platformLabel} — copy caption or save graphic.`);
    }
  };

  const handlePostToClub = () => {
    addClubPost({
      authorName: riderProfile.displayName,
      authorHandle: riderProfile.handle,
      authorBadge: riderProfile.badge,
      homeLake: locationLine.trim() || riderProfile.homeLake,
      skiModel: `${activeSki.year} ${run.skiName}`,
      category: 'Speed Brag',
      caption: `Logged ${run.peakMph.toFixed(1)} MPH verified GPS! Setup: ${setupLine.trim() || activeSki.ecuStage}${ecuCodeText ? ` · ECU #${ecuCodeText}` : ''}`,
      photoUri: customPhotoUri || undefined,
      bannerKey,
      mediaType: 'speed-card',
      gpsBadge: {
        peakMph: run.peakMph,
        zeroTo60Sec: run.zeroTo60Sec,
        setupSummary: setupLine.trim() || activeSki.ecuStage,
        ecuCode: ecuCodeText.trim() || undefined,
      },
    });
    onClose();
    router.push('/(tabs)/club');
  };

  return (
    <Modal
      visible={visible}
      animationType={Platform.OS === 'web' ? 'none' : 'slide'}
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>SOCIAL SPEED GRAPHIC STUDIO</Text>
              <Text style={styles.title}>Create Shareable Speed Card</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={4}
              style={styles.closeBtn}
              accessibilityLabel="Close studio"
            >
              <Ionicons name="close" size={20} color={COCKPIT.ink} />
            </Pressable>
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.scrollBody}>
            {/* Live Motorsport Graphic Preview */}
            <View style={styles.graphicFrame}>
              <Image
                source={customPhotoUri ? { uri: customPhotoUri } : activeBackdrop.src}
                style={styles.graphicBg}
                resizeMode="cover"
              />
              <View style={styles.graphicTopStripe} />
              <View style={styles.graphicScrim}>
                <View style={styles.graphicTopRow}>
                  <View style={styles.brandChip}>
                    <Ionicons name="speedometer" size={12} color={COLORS.white} />
                    <Text style={styles.brandChipText}>DEAN STRONG · GPS VERIFIED</Text>
                  </View>
                  {ecuCodeText.trim() ? (
                    <View style={styles.ecuChip}>
                      <Text style={styles.ecuChipText}>ECU #{ecuCodeText.trim()}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.graphicBottom}>
                  <View style={styles.mphHeroRow}>
                    <Text style={styles.mphHeroNum}>{run.peakMph.toFixed(1)}</Text>
                    <View style={{ paddingBottom: 7 }}>
                      <Text style={styles.mphHeroUnit}>MPH</Text>
                      <Text style={styles.mphHeroTag}>TOP SPEED</Text>
                    </View>
                  </View>

                  {showSplits ? (
                    <View style={styles.splitStrip}>
                      <View style={styles.splitPill}>
                        <Text style={styles.splitLbl}>0–60</Text>
                        <Text style={styles.splitVal} numberOfLines={1}>
                          {run.zeroTo60Sec !== null ? `${run.zeroTo60Sec}s` : '—'}
                        </Text>
                      </View>
                      <View style={styles.splitPill}>
                        <Text style={styles.splitLbl}>0–75</Text>
                        <Text style={styles.splitVal} numberOfLines={1}>
                          {run.zeroTo75Sec !== null ? `${run.zeroTo75Sec}s` : '—'}
                        </Text>
                      </View>
                      <View style={[styles.splitPill, { flex: 1.7 }]}>
                        <Text style={styles.splitLbl}>LOCATION</Text>
                        <Text style={styles.splitVal} numberOfLines={1} ellipsizeMode="tail">
                          {locationLine || 'Winter Park, FL'}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <Text style={styles.graphicSki} numberOfLines={1}>
                    {activeSki.year} {run.skiName}
                  </Text>
                  <Text style={styles.graphicSetup} numberOfLines={2}>
                    {setupLine || 'Dean Strong Verified Performance Setup'}
                  </Text>

                  <View style={styles.graphicFooter}>
                    <Text style={styles.graphicHandle}>{riderProfile.handle} · deanstrong.cc</Text>
                    <Text style={styles.graphicChamps}>8× WORLD TITLES</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Photo Picker & Race Backdrops */}
            <View style={styles.controlBlock}>
              <View style={styles.photoHeader}>
                <Text style={styles.fieldLabel}>1. Add Your Photo or Pick Backdrop</Text>
                <Pressable onPress={handlePickPhoto} style={styles.uploadBtn}>
                  <Ionicons name="images-outline" size={14} color={COLORS.white} />
                  <Text style={styles.uploadBtnText}>Upload Ski Pic</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.backdropRow}
              >
                {BACKDROPS.map((b) => {
                  const chosen = !customPhotoUri && bannerKey === b.key;
                  return (
                    <Pressable
                      key={b.key}
                      onPress={() => {
                        setCustomPhotoUri(null);
                        setBannerKey(b.key);
                      }}
                      style={[styles.backdropChip, chosen && styles.backdropChipActive]}
                    >
                      <Image source={b.src} style={styles.backdropThumb} resizeMode="cover" />
                      <Text
                        style={[styles.backdropLabel, chosen && styles.backdropLabelActive]}
                      >
                        {b.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Editable Setup, Lake & ECU Code */}
            <View style={styles.controlBlock}>
              <Text style={styles.fieldLabel}>2. Setup / Mods Shown on Graphic</Text>
              <TextInput
                value={setupLine}
                onChangeText={setSetupLine}
                placeholder="e.g. Level 5 Kit · R4 SC · Solas 13/18 · 93 Octane"
                placeholderTextColor={COCKPIT.muted}
                multiline
                numberOfLines={2}
                style={[styles.input, { minHeight: 54, textAlignVertical: 'top' }]}
              />

              <View style={styles.twoInputs}>
                <View style={{ flex: 1.4 }}>
                  <Text style={styles.fieldLabel}>Lake / Location</Text>
                  <TextInput
                    value={locationLine}
                    onChangeText={setLocationLine}
                    placeholder="Lake Conway, FL"
                    placeholderTextColor={COCKPIT.muted}
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 0.9 }}>
                  <Text style={styles.fieldLabel}>4-Digit ECU #</Text>
                  <TextInput
                    value={ecuCodeText}
                    onChangeText={(t) => setEcuCodeText(t.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4821"
                    placeholderTextColor={COCKPIT.muted}
                    keyboardType="numeric"
                    maxLength={4}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLbl}>Show 0–60 / 0–75 Splits &amp; Location</Text>
                <Switch
                  value={showSplits}
                  onValueChange={setShowSplits}
                  trackColor={{ false: COCKPIT.border, true: COCKPIT.green }}
                  thumbColor={COLORS.white}
                />
              </View>
            </View>

            {shareNote ? (
              <View style={styles.shareNoteBox}>
                <Ionicons name="checkmark-circle" size={16} color={COCKPIT.green} />
                <Text style={styles.shareNoteText}>{shareNote}</Text>
              </View>
            ) : null}

            <View style={styles.socialRow}>
              <Pressable
                onPress={() => handleShareSocial('Instagram')}
                style={({ pressed }) => [styles.igBtn, pressed && styles.pressed]}
              >
                <Ionicons name="logo-instagram" size={17} color={COLORS.white} />
                <Text style={styles.socialBtnText}>Instagram</Text>
              </Pressable>
              <Pressable
                onPress={() => handleShareSocial('Facebook')}
                style={({ pressed }) => [styles.fbBtn, pressed && styles.pressed]}
              >
                <Ionicons name="logo-facebook" size={17} color={COLORS.white} />
                <Text style={styles.socialBtnText}>Facebook</Text>
              </Pressable>
            </View>
          </ScrollView>

          {/* Pinned Footer Actions */}
          <View style={styles.pinnedFooter}>
            <Pressable
              onPress={handleDownloadGraphic}
              style={({ pressed }) => [styles.savePngBtn, pressed && styles.pressed]}
            >
              <Ionicons name="download-outline" size={16} color={COCKPIT.ink} />
              <Text style={styles.savePngBtnText}>Save PNG Graphic</Text>
            </Pressable>
            <Pressable
              onPress={handlePostToClub}
              style={({ pressed }) => [styles.clubBtn, pressed && styles.pressed]}
            >
              <Ionicons name="people-outline" size={16} color={COLORS.white} />
              <Text style={styles.socialBtnText}>Post to Club</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 11, 0.86)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COCKPIT.surface,
    borderTopWidth: 1,
    borderTopColor: COCKPIT.border,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COCKPIT.border,
  },
  eyebrow: {
    color: COCKPIT.red,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    color: COCKPIT.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 23,
    lineHeight: 25,
    fontWeight: '700',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COCKPIT.surfaceElevated,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: 15,
    gap: 13,
    paddingBottom: 16,
  },
  graphicFrame: {
    width: '100%',
    height: 315,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    backgroundColor: COCKPIT.bg,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    position: 'relative',
  },
  graphicBg: {
    width: '100%',
    height: '100%',
  },
  graphicTopStripe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: COCKPIT.red,
  },
  graphicScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11,13,17,0.45)',
    padding: 14,
    justifyContent: 'space-between',
  },
  graphicTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COCKPIT.red,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.xs,
  },
  brandChipText: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  ecuChip: {
    backgroundColor: COCKPIT.voltBg,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.xs,
  },
  ecuChipText: {
    color: COCKPIT.voltInk,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  graphicBottom: {
    backgroundColor: 'rgba(13,16,22,0.88)',
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 6,
  },
  mphHeroRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  mphHeroNum: {
    color: COCKPIT.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 48,
    fontWeight: '700',
    lineHeight: 52,
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
  mphHeroUnit: {
    color: COCKPIT.red,
    fontFamily: FONTS.monoBold,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 19,
  },
  mphHeroTag: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  splitStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  splitPill: {
    flex: 1,
    minHeight: 38,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: RADIUS.xs,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  splitLbl: {
    color: COCKPIT.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  splitVal: {
    color: COCKPIT.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  graphicSki: {
    color: COCKPIT.voltBg,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  graphicSetup: {
    color: '#E2E8F0',
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    lineHeight: 15,
  },
  graphicFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
    paddingTop: 6,
    marginTop: 2,
  },
  graphicHandle: {
    color: COCKPIT.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  graphicChamps: {
    color: COCKPIT.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  controlBlock: {
    gap: 8,
  },
  photoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  fieldLabel: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  uploadBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 11,
    borderRadius: RADIUS.sm,
  },
  uploadBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  backdropRow: {
    gap: 8,
    paddingVertical: 2,
  },
  backdropChip: {
    width: 82,
    borderRadius: RADIUS.sm,
    borderWidth: 2,
    borderColor: COCKPIT.border,
    overflow: 'hidden',
    backgroundColor: COCKPIT.bg,
  },
  backdropChipActive: {
    borderColor: COCKPIT.red,
  },
  backdropThumb: {
    width: '100%',
    height: 46,
  },
  backdropLabel: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 4,
  },
  backdropLabelActive: {
    color: '#FCA5A5',
    fontWeight: '700',
  },
  input: {
    backgroundColor: COCKPIT.bg,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 40,
    color: COCKPIT.ink,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  twoInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  switchLbl: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  shareNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(34,197,94,0.14)',
    borderWidth: 1,
    borderColor: COCKPIT.green,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  shareNoteText: {
    flex: 1,
    color: '#86EFAC',
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  socialRow: {
    flexDirection: 'row',
    gap: 8,
  },
  igBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#C13584',
    borderRadius: RADIUS.sm,
  },
  fbBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#1877F2',
    borderRadius: RADIUS.sm,
  },
  pinnedFooter: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: COCKPIT.surfaceElevated,
    borderTopWidth: 1,
    borderTopColor: COCKPIT.border,
  },
  savePngBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COCKPIT.bg,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    borderRadius: RADIUS.sm,
  },
  savePngBtnText: {
    color: COCKPIT.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  clubBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COCKPIT.red,
    borderRadius: RADIUS.sm,
  },
  socialBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
