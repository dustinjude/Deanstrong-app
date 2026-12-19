import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { COCKPIT, COLORS, FONTS, RADIUS } from '../../src/theme/tokens';
import { CommandHeader } from '../../src/components/CommandHeader';
import { GpsRunRecord, skiLabel, useAppState } from '../../src/context/AppStateContext';
import {
  formatDuration,
  gpsSignalQuality,
  GpsTrackPoint,
  LiveGpsSession,
} from '../../src/lib/gpsTelemetry';
import {
  getLiveGpsSession,
  getLocationPermissionState,
  hydrateGpsSession,
  startLiveGpsRecording,
  startSimulatedWaterPull,
  stopAndFinalizeGpsRecording,
  takeInterruptedRun,
  CompletedGpsRun,
  subscribeGpsSession,
  togglePauseGpsRecording,
} from '../../src/lib/gpsRecorder';
import { fetchProductsByHandles, ProductSummary } from '../../src/lib/shopify';
import { PartCard } from '../../src/components/PartCard';
import { SkiFitmentModal } from '../../src/components/SkiFitmentModal';
import { SpeedCardRunInput, SpeedCardStudioModal } from '../../src/components/SpeedCardStudioModal';

function TrackPathSvg({ track }: { track: GpsTrackPoint[] }) {
  if (track.length < 2) {
    return (
      <View style={styles.emptyChartBox}>
        <Ionicons name="navigate-outline" size={20} color={COCKPIT.muted} />
        <Text style={styles.emptyChartText}>
          GPS lake path draws automatically once you move on the water.
        </Text>
      </View>
    );
  }

  const lats = track.map((p) => p.lat);
  const lons = track.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latSpan = Math.max(0.0002, maxLat - minLat);
  const lonSpan = Math.max(0.0002, maxLon - minLon);

  const W = 280;
  const H = 104;
  const pad = 16;

  let peakIdx = 0;
  const coords = track.map((p, idx) => {
    if (p.mph > track[peakIdx].mph) peakIdx = idx;
    const x = pad + ((p.lon - minLon) / lonSpan) * (W - pad * 2);
    const y = H - pad - ((p.lat - minLat) / latSpan) * (H - pad * 2);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), mph: p.mph };
  });

  const pointsAttr = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const startPt = coords[0];
  const endPt = coords[coords.length - 1];
  const peakPt = coords[peakIdx];

  return (
    <View style={{ gap: 4 }}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
        <Line x1={W / 2} y1={0} x2={W / 2} y2={H} stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
        <Polyline
          points={pointsAttr}
          fill="none"
          stroke="#60A5FA"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={startPt.x} cy={startPt.y} r={4} fill={COCKPIT.green} />
        <Circle cx={peakPt.x} cy={peakPt.y} r={5.5} fill={COCKPIT.red} stroke={COLORS.white} strokeWidth={1.5} />
        <Circle cx={endPt.x} cy={endPt.y} r={4} fill={COCKPIT.ink} />
        <SvgText
          x={Math.min(W - 44, peakPt.x + 8)}
          y={Math.max(12, peakPt.y - 6)}
          fill={COCKPIT.ink}
          fontSize="10"
          fontWeight="700"
        >
          {peakPt.mph.toFixed(1)}
        </SvgText>
      </Svg>
      <View style={styles.trackLegendRow}>
        <Text style={styles.trackLegendTxt}>● Green: Start</Text>
        <Text style={[styles.trackLegendTxt, { color: '#FCA5A5' }]}>● Red: Peak MPH</Text>
        <Text style={styles.trackLegendTxt}>● White: Finish</Text>
      </View>
    </View>
  );
}

function SpeedCurveSvg({ samples, durationSec }: { samples: number[]; durationSec: number }) {
  if (samples.length < 2) {
    return (
      <View style={styles.emptyChartBox}>
        <Ionicons name="pulse-outline" size={20} color={COCKPIT.muted} />
        <Text style={styles.emptyChartText}>
          Speed telemetry curve appears as soon as recording starts.
        </Text>
      </View>
    );
  }
  const W = 280;
  const H = 112;
  const padL = 26;
  const padR = 14;
  const padT = 16;
  const padB = 22;
  const maxVal = Math.max(85, Math.ceil(Math.max(...samples) / 5) * 5);
  const midVal = Math.round(maxVal / 2);

  let peakIdx = 0;
  const ptsArr = samples.map((v, i) => {
    if (v > samples[peakIdx]) peakIdx = i;
    const x = padL + (i / (samples.length - 1)) * (W - padL - padR);
    const y = H - padB - (v / maxVal) * (H - padT - padB);
    return { x, y, v };
  });

  const pts = ptsArr.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const peakPt = ptsArr[peakIdx];
  const durLabel = durationSec > 0 ? formatDuration(durationSec) : '0:10';
  const midDurLabel = durationSec > 0 ? formatDuration(Math.round(durationSec / 2)) : '0:05';

  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      <Line x1={padL} y1={padT} x2={W - padR} y2={padT} stroke="rgba(255,255,255,0.08)" strokeDasharray="3,3" strokeWidth={1} />
      <Line x1={padL} y1={(padT + H - padB) / 2} x2={W - padR} y2={(padT + H - padB) / 2} stroke="rgba(255,255,255,0.08)" strokeDasharray="3,3" strokeWidth={1} />
      <Line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="rgba(255,255,255,0.16)" strokeWidth={1} />

      <SvgText x={2} y={padT + 3} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        {maxVal}
      </SvgText>
      <SvgText x={2} y={(padT + H - padB) / 2 + 3} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        {midVal}
      </SvgText>
      <SvgText x={8} y={H - padB + 3} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        0
      </SvgText>

      <SvgText x={padL} y={H - 5} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        0:00
      </SvgText>
      <SvgText x={(padL + W - padR) / 2 - 10} y={H - 5} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        {midDurLabel}
      </SvgText>
      <SvgText x={W - padR - 22} y={H - 5} fill={COCKPIT.muted} fontSize="9" fontWeight="600">
        {durLabel}
      </SvgText>

      <Polyline
        points={pts}
        fill="none"
        stroke={COCKPIT.red}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={peakPt.x} cy={peakPt.y} r={4.5} fill={COCKPIT.voltBg} stroke={COCKPIT.red} strokeWidth={1.8} />
      <SvgText
        x={Math.min(W - padR - 28, Math.max(padL + 2, peakPt.x - 10))}
        y={Math.max(10, peakPt.y - 7)}
        fill={COCKPIT.voltBg}
        fontSize="9.5"
        fontWeight="700"
      >
        {peakPt.v.toFixed(1)}
      </SvgText>
    </Svg>
  );
}

export default function GpsTabScreen() {
  const {
    skis,
    activeSki,
    activePlatform,
    gpsRuns,
    saveGpsRun,
    deleteGpsRun,
    showToast,
  } = useAppState();

  const [session, setSession] = useState<LiveGpsSession>(() => getLiveGpsSession());
  const [keepRecordingWhenLocked, setKeepRecordingWhenLocked] = useState(true);
  const [chartTab, setChartTab] = useState<'speed' | 'track'>('speed');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [skiModalOpen, setSkiModalOpen] = useState(false);
  const [studioRun, setStudioRun] = useState<SpeedCardRunInput | null>(null);
  const [upgradeMap, setUpgradeMap] = useState<Record<string, ProductSummary>>({});

  // A run cut off when the app closed; the rider chooses to save or discard it.
  const [interrupted, setInterrupted] = useState<CompletedGpsRun | null>(null);

  useEffect(() => {
    hydrateGpsSession().then((s) => {
      setSession(s);
      setInterrupted(takeInterruptedRun());
    });
    return subscribeGpsSession(setSession);
  }, []);

  const resolveInterrupted = (save: boolean) => {
    if (!interrupted) return;
    if (save) {
      saveGpsRun(interrupted);
      const msg = `Saved the interrupted ${interrupted.peakMph.toFixed(1)} MPH run.`;
      setStatusMessage(msg);
      showToast(msg);
    } else {
      setStatusMessage('Interrupted run discarded.');
    }
    setInterrupted(null);
  };

  useEffect(() => {
    if (!session.active || session.paused || !session.startedAtMs) return;
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - session.startedAtMs) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session.active, session.paused, session.startedAtMs]);

  useEffect(() => {
    if (!activePlatform) return;
    let alive = true;
    const handles = activePlatform.upgradeHandles.map((u) => u.handle);
    fetchProductsByHandles(handles)
      .then((res) => {
        if (alive) setUpgradeMap(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activePlatform]);

  const signal = useMemo(() => gpsSignalQuality(session.lastAccuracyM), [session.lastAccuracyM]);
  const latestRun = gpsRuns[0];
  // Only real numbers are shown: the live session, or the last saved run. Never a target.
  const displayPeak: number | null = session.active ? session.peakMph : latestRun?.peakMph ?? null;
  const displaySamples = session.active ? session.samples : latestRun?.samples ?? [];
  const displayTrack = session.active ? session.track : latestRun?.track ?? [];
  const displayZ60 = session.active ? session.zeroTo60Sec : latestRun?.zeroTo60Sec ?? null;
  const displayZ75 = session.active ? session.zeroTo75Sec : latestRun?.zeroTo75Sec ?? null;
  const displayZ80 = session.active ? session.zeroTo80Sec : latestRun?.zeroTo80Sec ?? null;
  const displayDist = session.active ? session.distanceMiles : latestRun?.distanceMiles ?? 0;
  const displayDur = session.active ? elapsedSec : latestRun?.durationSec ?? 0;

  const hapticTap = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  };

  const runSkiName = skiLabel(activeSki) || 'Ski not set';

  const beginRecording = async () => {
    const res = await startLiveGpsRecording({
      skiId: activeSki?.id ?? '',
      skiName: runSkiName,
      keepRecordingWhenLocked,
    });
    setStatusMessage(res.message);
    if (!res.ok && res.needsSettings && Platform.OS !== 'web') {
      Alert.alert('Location is off', res.message, [
        { text: 'Not Now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
      ]);
    } else if (!res.ok) {
      showToast(res.message, 'error');
    }
  };

  const handleStartGps = async () => {
    hapticTap();
    setStatusMessage(null);
    // Explain why before the system asks, the first time only (native).
    if (Platform.OS !== 'web' && (await getLocationPermissionState()) === 'undetermined') {
      Alert.alert(
        'Measure your speed with GPS',
        "Dean Strong uses your phone's location only while you record a run, to measure speed and splits and draw your track. Runs are saved on this phone.",
        [
          { text: 'Not Now', style: 'cancel' },
          { text: 'Continue', onPress: () => beginRecording() },
        ]
      );
      return;
    }
    await beginRecording();
  };

  const handleStartDemo = async () => {
    hapticTap();
    setStatusMessage(null);
    const res = await startSimulatedWaterPull({
      skiId: activeSki?.id ?? '',
      skiName: runSkiName,
      targetPeakMph: activePlatform ? activePlatform.stage1TargetMph + 3 : 75,
    });
    setStatusMessage(res.message);
  };

  const handleStopAndSave = async (shouldSave: boolean) => {
    hapticTap();
    const wasDemo = session.mode === 'demo';
    const completed = await stopAndFinalizeGpsRecording(shouldSave);
    setElapsedSec(0);
    if (completed && (wasDemo || !completed.verifiedGps)) {
      setStatusMessage(
        `Demo finished: ${completed.peakMph.toFixed(1)} MPH simulated peak. Demo runs aren't saved.`
      );
    } else if (completed) {
      saveGpsRun(completed);
      const msg = `Saved ${completed.peakMph.toFixed(1)} MPH run (${completed.skiName}).`;
      setStatusMessage(msg);
      showToast(msg);
    } else if (shouldSave) {
      setStatusMessage('Run too short to save (needs at least 3 GPS readings and 5 MPH).');
    } else {
      setStatusMessage('Recording discarded.');
    }
  };

  const openSpeedCard = (run: GpsRunRecord) => {
    if (run.verifiedGps !== true) return;
    setStudioRun({
      peakMph: run.peakMph,
      zeroTo60Sec: run.zeroTo60Sec,
      zeroTo75Sec: run.zeroTo75Sec,
      distanceMiles: run.distanceMiles,
      skiName: skiLabel(skis.find((s) => s.id === run.skiId)) || run.skiName,
      timestamp: run.timestamp,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <CommandHeader dark showSearch={false} showPromo={false} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Dedicated Dark Motorsport Instrument Cluster Band */}
        <View style={styles.cockpitBand}>
          {/* Active Ski Strip */}
          <Pressable
            onPress={() => setSkiModalOpen(true)}
            style={({ pressed }) => [styles.skiBar, pressed && { opacity: 0.88 }]}
          >
            <Ionicons name="water" size={18} color="#60A5FA" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.skiBarLbl} numberOfLines={1}>
                {activeSki ? skiLabel(activeSki) : 'No ski selected'}
              </Text>
              <Text style={styles.skiBarSub} numberOfLines={1}>
                {activePlatform ? activePlatform.name : 'Add your ski so runs are saved to it'}
              </Text>
            </View>
            <Text style={styles.skiBarChange}>{activeSki ? 'Switch Ski →' : 'Add Ski →'}</Text>
          </Pressable>

          {/* Telemetry Cockpit */}
          <View style={styles.cockpit}>
            <View style={styles.pillRow}>
              <View
                style={[
                  styles.statusPill,
                  session.active && {
                    backgroundColor: session.paused ? 'rgba(180,83,9,0.2)' : 'rgba(224,58,36,0.16)',
                    borderColor: session.paused ? COLORS.amber : COCKPIT.red,
                  },
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: session.active
                        ? session.paused
                          ? COLORS.amber
                          : COCKPIT.red
                        : COCKPIT.green,
                    },
                  ]}
                />
                <Text style={styles.statusPillText}>
                  {session.active
                    ? session.paused
                      ? 'PAUSED'
                      : session.mode === 'demo'
                      ? 'DEMO · SIMULATED'
                      : 'RECORDING'
                    : 'READY'}
                </Text>
              </View>

              <View style={styles.statusPill}>
                <Ionicons
                  name="radio-outline"
                  size={12}
                  color={
                    signal.tier === 'great'
                      ? COCKPIT.green
                      : signal.tier === 'good'
                      ? '#60A5FA'
                      : signal.tier === 'weak'
                      ? COLORS.amber
                      : COCKPIT.green
                  }
                />
                <Text style={styles.statusPillText}>
                  {session.active
                    ? session.mode === 'demo'
                      ? 'No GPS in demo'
                      : signal.label
                    : 'GPS off until you start'}
                </Text>
              </View>
            </View>

            <View style={styles.speedHero}>
              <View style={{ flex: 1 }}>
                <Text style={styles.speedNumber}>
                  {(session.active ? session.currentMph : 0).toFixed(1)}
                </Text>
                <Text style={styles.speedUnit}>
                  {session.active ? (session.mode === 'demo' ? 'DEMO MPH' : 'LIVE GPS MPH') : 'LIVE MPH'}
                </Text>
              </View>
              <View style={styles.peakCol}>
                <Text style={styles.peakLabel}>
                  {session.active ? 'SESSION PEAK' : 'LAST RUN PEAK'}
                </Text>
                <Text style={styles.peakValue}>
                  {displayPeak !== null ? displayPeak.toFixed(1) : '—'}
                </Text>
                <Text style={styles.peakSub}>
                  {session.active
                    ? session.launchStartMs !== null
                      ? 'Launch clock running'
                      : session.launchArmed
                      ? 'Ready for a standing start'
                      : 'Come to a stop to time 0–60'
                    : latestRun
                    ? latestRun.timestamp
                    : 'No runs yet'}
                </Text>
              </View>
            </View>

            <View style={styles.metricsGrid}>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>0–60 MPH</Text>
                <Text style={styles.metricVal}>{displayZ60 !== null ? `${displayZ60}s` : '—'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>0–75 MPH</Text>
                <Text style={styles.metricVal}>{displayZ75 !== null ? `${displayZ75}s` : '—'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>0–80 MPH</Text>
                <Text style={styles.metricVal}>{displayZ80 !== null ? `${displayZ80}s` : '—'}</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>DISTANCE</Text>
                <Text style={styles.metricVal}>{displayDist.toFixed(2)} mi</Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={styles.metricLabel}>DURATION</Text>
                <Text style={styles.metricVal}>{formatDuration(displayDur)}</Text>
              </View>
            </View>

            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <View style={styles.chartTabs}>
                  <Pressable
                    onPress={() => setChartTab('speed')}
                    style={[styles.chartTab, chartTab === 'speed' && styles.chartTabActive]}
                  >
                    <Text style={[styles.chartTabTxt, chartTab === 'speed' && styles.chartTabTxtActive]}>
                      Speed Curve
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setChartTab('track')}
                    style={[styles.chartTab, chartTab === 'track' && styles.chartTabActive]}
                  >
                    <Text style={[styles.chartTabTxt, chartTab === 'track' && styles.chartTabTxtActive]}>
                      Lake Track ({displayTrack.length})
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.spikeText}>
                  {session.rejectedSpikes > 0
                    ? `${session.rejectedSpikes} spike${session.rejectedSpikes === 1 ? '' : 's'} filtered`
                    : 'Anti-spike ON'}
                </Text>
              </View>
              {chartTab === 'speed' ? (
                <SpeedCurveSvg samples={displaySamples} durationSec={displayDur} />
              ) : (
                <TrackPathSvg track={displayTrack} />
              )}
            </View>

            <View style={styles.bgToggleRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <View style={styles.bgTitleRow}>
                  <Ionicons name="lock-closed" size={14} color={COCKPIT.green} />
                  <Text style={styles.bgTitle}>Keep Recording When Locked</Text>
                </View>
                <Text style={styles.bgSub}>
                  {Platform.OS === 'ios'
                    ? 'Keeps recording with the screen off. iOS shows a blue location indicator while it records.'
                    : Platform.OS === 'android'
                    ? 'Keeps recording with the screen off. Android shows a notification while it records.'
                    : 'Phones only. In a browser, keep this tab open while recording.'}
                </Text>
              </View>
              <Switch
                value={keepRecordingWhenLocked}
                onValueChange={setKeepRecordingWhenLocked}
                disabled={session.active}
                trackColor={{ false: COCKPIT.border, true: COCKPIT.green }}
                thumbColor={COLORS.white}
              />
            </View>

            {interrupted ? (
              <View style={styles.statusBanner}>
                <Ionicons name="alert-circle" size={15} color="#FCD34D" />
                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={styles.statusBannerText}>
                    Your last run stopped recording when the app closed. It reached{' '}
                    {interrupted.peakMph.toFixed(1)} MPH over{' '}
                    {interrupted.distanceMiles.toFixed(2)} mi before it was cut off.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable
                      onPress={() => resolveInterrupted(true)}
                      style={({ pressed }) => [styles.interruptBtn, pressed && { opacity: 0.85 }]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.interruptBtnText}>Save Run</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => resolveInterrupted(false)}
                      style={({ pressed }) => [
                        styles.interruptBtn,
                        styles.interruptBtnGhost,
                        pressed && { opacity: 0.85 },
                      ]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.interruptBtnText}>Discard</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            {statusMessage ? (
              <View style={styles.statusBanner}>
                <Ionicons name="information-circle" size={15} color="#93C5FD" />
                <Text style={styles.statusBannerText}>{statusMessage}</Text>
              </View>
            ) : null}

            {!session.active ? (
              <View style={styles.btnCol}>
                <Pressable
                  onPress={handleStartGps}
                  style={({ pressed }) => [styles.startBtn, pressed && { opacity: 0.88 }]}
                >
                  <Ionicons name="radio-button-on" size={18} color={COLORS.white} />
                  <Text style={styles.startBtnText}>Start GPS Recording</Text>
                </Pressable>
                <View style={styles.secondaryRow}>
                  <Pressable
                    onPress={handleStartDemo}
                    style={({ pressed }) => [styles.simBtn, pressed && { opacity: 0.85 }]}
                    accessibilityHint="Plays a simulated run. Demo runs are not saved."
                  >
                    <Ionicons name="flash-outline" size={15} color={COCKPIT.ink} />
                    <Text style={styles.simBtnText}>Try a Demo Run</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.btnCol}>
                <View style={styles.secondaryRow}>
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      const p = togglePauseGpsRecording();
                      setStatusMessage(p ? 'Recording paused.' : 'Recording resumed.');
                    }}
                    style={({ pressed }) => [styles.simBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Ionicons name={session.paused ? 'play' : 'pause'} size={15} color={COCKPIT.ink} />
                    <Text style={styles.simBtnText}>{session.paused ? 'Resume' : 'Pause'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleStopAndSave(true)}
                    style={({ pressed }) => [styles.stopSaveBtn, pressed && { opacity: 0.88 }]}
                  >
                    <Ionicons name="checkmark-circle" size={17} color="#052E16" />
                    <Text style={styles.stopSaveText}>
                      {session.mode === 'demo' ? 'End Demo' : 'Stop & Save Run'}
                    </Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => handleStopAndSave(false)} style={styles.discardBtn}>
                  <Text style={styles.discardText}>Discard Recording</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* Below-Fold Light OEM+ Canvas */}
        <View style={styles.lightBand}>
          {/* Saved GPS Runs */}
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Saved GPS Runs ({gpsRuns.length})</Text>
              <Text style={styles.sectionSub}>Saved on this phone. Make a Speed Card to share a run.</Text>
            </View>

            {gpsRuns.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="speedometer-outline" size={26} color={COLORS.muted} />
                <Text style={styles.emptyTitle}>No runs saved yet</Text>
                <Text style={styles.emptySub}>
                  Tap Start GPS Recording on the water. Try a Demo Run to see how it works first.
                </Text>
              </View>
            ) : (
              gpsRuns.map((run) => (
                <View key={run.id} style={styles.runCard}>
                  <View style={styles.runTop}>
                    <View style={styles.runSpeedBadge}>
                      <Text style={styles.runSpeedVal}>{run.peakMph.toFixed(1)}</Text>
                      <Text style={styles.runSpeedUnit}>MPH</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.runTitleRow}>
                        <Text style={styles.runSki} numberOfLines={1}>
                          {run.skiName}
                        </Text>
                        {run.verifiedGps === true ? (
                          <View style={styles.verifiedPill}>
                            <Ionicons name="navigate" size={11} color={COLORS.green} />
                            <Text style={styles.verifiedText}>GPS</Text>
                          </View>
                        ) : (
                          <View style={[styles.verifiedPill, styles.demoPill]}>
                            <Text style={[styles.verifiedText, styles.demoText]}>SIMULATED</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.runMeta}>
                        {run.timestamp} · {run.distanceMiles.toFixed(2)} mi
                        {run.durationSec ? ` · ${formatDuration(run.durationSec)}` : ''}
                      </Text>
                      <Text style={styles.runSplits}>
                        0–60: {run.zeroTo60Sec !== null ? `${run.zeroTo60Sec}s` : '—'} · 0–75:{' '}
                        {run.zeroTo75Sec !== null ? `${run.zeroTo75Sec}s` : '—'}
                        {run.zeroTo80Sec !== undefined && run.zeroTo80Sec !== null
                          ? ` · 0–80: ${run.zeroTo80Sec}s`
                          : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.runActions}>
                    {run.verifiedGps === true ? (
                      <Pressable onPress={() => openSpeedCard(run)} style={styles.runShareBtn}>
                        <Ionicons name="image-outline" size={15} color={COLORS.white} />
                        <Text style={styles.runShareText}>Create Speed Card</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.runDemoNote}>Simulated runs can&apos;t be shared.</Text>
                    )}
                    <Pressable
                      onPress={() => deleteGpsRun(run.id)}
                      style={styles.runDeleteBtn}
                      hitSlop={4}
                      accessibilityLabel="Delete GPS run"
                    >
                      <Ionicons name="trash-outline" size={17} color={COLORS.muted} />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Popular upgrades for the active ski's platform */}
          {activePlatform ? (
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>Popular Upgrades for {activePlatform.shortName}</Text>
                <Text style={styles.sectionSub}>
                  Dean Strong&apos;s picks for {activePlatform.name}. Gains are typical, not guaranteed.
                </Text>
              </View>
              {activePlatform.upgradeHandles.map((u) => {
                const prod = upgradeMap[u.handle];
                if (!prod) return null;
                return <PartCard key={prod.handle} product={prod} highlightGain={u.gainLabel} />;
              })}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <SkiFitmentModal visible={skiModalOpen} onClose={() => setSkiModalOpen(false)} />
      {studioRun ? (
        <SpeedCardStudioModal
          visible
          run={studioRun}
          onClose={() => setStudioRun(null)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  demoPill: {
    backgroundColor: '#FEF3C7',
    borderColor: COLORS.amber,
  },
  demoText: {
    color: COLORS.amberDark,
  },
  runDemoNote: {
    flex: 1,
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  safe: { flex: 1, backgroundColor: COLORS.carbon },
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingBottom: 0 },
  cockpitBand: {
    backgroundColor: COCKPIT.bg,
    padding: 14,
    paddingBottom: 16,
    gap: 12,
    borderBottomWidth: 2,
    borderBottomColor: COCKPIT.red,
  },
  skiBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    backgroundColor: COCKPIT.surface,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  skiBarLbl: {
    color: COCKPIT.ink,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  skiBarSub: {
    color: COCKPIT.muted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  skiBarChange: {
    color: '#93C5FD',
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '700',
  },
  cockpit: {
    backgroundColor: COCKPIT.surface,
    borderRadius: RADIUS.sm,
    padding: 14,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    gap: 12,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    backgroundColor: COCKPIT.bg,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusPillText: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.monoBold,
    fontSize: 10.5,
    fontWeight: '700',
  },
  speedHero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  speedNumber: {
    color: COCKPIT.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 54,
    fontWeight: '700',
    lineHeight: 58,
    fontVariant: ['tabular-nums'],
  },
  speedUnit: {
    color: COCKPIT.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginTop: 2,
  },
  peakCol: {
    backgroundColor: COCKPIT.bg,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'flex-end',
    minWidth: 126,
  },
  peakLabel: {
    color: COCKPIT.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  peakValue: {
    color: COCKPIT.green,
    fontFamily: FONTS.monoBold,
    fontSize: 27,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  peakSub: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    marginTop: 2,
  },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricCell: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: COCKPIT.bg,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COCKPIT.border,
  },
  metricLabel: {
    color: COCKPIT.muted,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  metricVal: {
    color: COCKPIT.ink,
    fontFamily: FONTS.monoBold,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    backgroundColor: COCKPIT.bg,
    borderRadius: RADIUS.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    gap: 8,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartTabs: { flexDirection: 'row', gap: 6 },
  chartTab: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COCKPIT.surfaceElevated,
  },
  chartTabActive: { backgroundColor: COCKPIT.red },
  chartTabTxt: {
    color: COCKPIT.inkSoft,
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    fontWeight: '700',
  },
  chartTabTxtActive: { color: COLORS.white },
  spikeText: {
    color: COCKPIT.muted,
    fontFamily: FONTS.mono,
    fontSize: 10,
  },
  trackLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  trackLegendTxt: {
    color: COCKPIT.muted,
    fontFamily: FONTS.mono,
    fontSize: 9.5,
  },
  emptyChartBox: {
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  emptyChartText: {
    color: COCKPIT.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    textAlign: 'center',
  },
  bgToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    backgroundColor: 'rgba(34,197,94,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.32)',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bgTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bgTitle: {
    color: COCKPIT.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  bgSub: {
    color: '#A7F3D0',
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 1,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(29,52,154,0.28)',
    borderWidth: 1,
    borderColor: COCKPIT.blue,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  interruptBtn: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COCKPIT.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  interruptBtnGhost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COCKPIT.border,
  },
  interruptBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  statusBannerText: {
    flex: 1,
    color: '#DBEAFE',
    fontFamily: FONTS.semi,
    fontSize: 12,
  },
  btnCol: { gap: 8 },
  startBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COCKPIT.red,
    borderRadius: RADIUS.sm,
  },
  startBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryRow: { flexDirection: 'row', gap: 8 },
  simBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COCKPIT.surfaceElevated,
    borderWidth: 1,
    borderColor: COCKPIT.border,
    borderRadius: RADIUS.sm,
  },
  simBtnText: {
    color: COCKPIT.ink,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  cardBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
  },
  cardBtnText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  stopSaveBtn: {
    flex: 1.5,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COCKPIT.green,
    borderRadius: RADIUS.sm,
  },
  stopSaveText: {
    color: '#052E16',
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    fontWeight: '700',
  },
  discardBtn: { alignItems: 'center', paddingVertical: 8 },
  discardText: {
    color: COCKPIT.muted,
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  lightBand: {
    backgroundColor: COLORS.bg,
    padding: 14,
    paddingBottom: 38,
    gap: 16,
  },
  section: { gap: 10 },
  sectionHead: { gap: 2 },
  sectionTitle: {
    color: COLORS.ink,
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
  },
  sectionSub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { color: COLORS.ink, fontFamily: FONTS.bold, fontSize: 14 },
  emptySub: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
  },
  runCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  runTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  runSpeedBadge: {
    width: 70,
    height: 62,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runSpeedVal: {
    color: COLORS.white,
    fontFamily: FONTS.monoBold,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  runSpeedUnit: {
    color: COLORS.voltBg,
    fontFamily: FONTS.monoBold,
    fontSize: 9.5,
    fontWeight: '700',
  },
  runTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  runSki: {
    color: COLORS.ink,
    fontFamily: FONTS.bold,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.greenSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  verifiedText: {
    color: COLORS.green,
    fontFamily: FONTS.monoBold,
    fontSize: 10,
    fontWeight: '700',
  },
  runMeta: {
    color: COLORS.muted,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
  runSplits: {
    color: COLORS.inkSoft,
    fontFamily: FONTS.mono,
    fontSize: 11,
    marginTop: 2,
  },
  runActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  runShareBtn: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.sm,
  },
  runShareText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    fontWeight: '700',
  },
  runDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
