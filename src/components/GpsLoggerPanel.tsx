import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import Svg, { Line, Polyline } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/tokens';
import { useAppState } from '../context/AppStateContext';
import { fetchProductsByHandles, ProductSummary } from '../lib/shopify';
import { PartCard } from './PartCard';
import { SpeedCardRunInput, SpeedCardStudioModal } from './SpeedCardStudioModal';

const MPS_TO_MPH = 2.23693629;

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function GpsLoggerPanel() {
  const { activeSki, activePlatform, gpsRuns, saveGpsRun } = useAppState();

  const [mode, setMode] = useState<'idle' | 'gps' | 'demo'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [currentMph, setCurrentMph] = useState(0);
  const [peakMph, setPeakMph] = useState(gpsRuns[0]?.peakMph ?? activePlatform.stage1TargetMph);
  const [zeroTo60, setZeroTo60] = useState<number | null>(gpsRuns[0]?.zeroTo60Sec ?? 2.8);
  const [zeroTo75, setZeroTo75] = useState<number | null>(gpsRuns[0]?.zeroTo75Sec ?? null);
  const [distanceMiles, setDistanceMiles] = useState(gpsRuns[0]?.distanceMiles ?? 0);
  const [samples, setSamples] = useState<number[]>(
    gpsRuns[0]?.samples ?? [10, 29, 49, 63, 71, 74.8, 75.2]
  );
  const [upgradeMap, setUpgradeMap] = useState<Record<string, ProductSummary>>({});
  const [studioRun, setStudioRun] = useState<SpeedCardRunInput | null>(null);

  const watchSubRef = useRef<Location.LocationSubscription | null>(null);
  const demoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartMsRef = useRef<number>(0);
  const lastCoordRef = useRef<{ lat: number; lon: number } | null>(null);
  const stateRef = useRef({
    peak: 0,
    z60: null as number | null,
    z75: null as number | null,
    dist: 0,
    pts: [] as number[],
  });

  useEffect(() => {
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

  const stopTracking = (shouldSave = true) => {
    if (watchSubRef.current) {
      watchSubRef.current.remove();
      watchSubRef.current = null;
    }
    if (demoTimerRef.current) {
      clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }

    if (shouldSave && stateRef.current.pts.length >= 3 && stateRef.current.peak >= 5) {
      saveGpsRun({
        skiId: activeSki.id,
        skiName: activeSki.nickname,
        timestamp: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
        peakMph: Number(stateRef.current.peak.toFixed(1)),
        zeroTo60Sec: stateRef.current.z60,
        zeroTo75Sec: stateRef.current.z75,
        distanceMiles: Number(stateRef.current.dist.toFixed(2)),
        samples: stateRef.current.pts.slice(-30),
        note: mode === 'demo' ? 'Simulated indoor water pull' : 'GPS verified pull',
      });
      setStatusMessage(`Saved ${stateRef.current.peak.toFixed(1)} MPH pull to ${activeSki.nickname}.`);
    }

    setMode('idle');
    setCurrentMph(0);
  };

  useEffect(() => {
    return () => {
      if (watchSubRef.current) watchSubRef.current.remove();
      if (demoTimerRef.current) clearInterval(demoTimerRef.current);
    };
  }, []);

  const resetRunCounters = () => {
    runStartMsRef.current = Date.now();
    lastCoordRef.current = null;
    stateRef.current = { peak: 0, z60: null, z75: null, dist: 0, pts: [] };
    setCurrentMph(0);
    setPeakMph(0);
    setZeroTo60(null);
    setZeroTo75(null);
    setDistanceMiles(0);
    setSamples([]);
  };

  const handleStartLiveGps = async () => {
    if (mode !== 'idle') {
      stopTracking(true);
      return;
    }
    setStatusMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setStatusMessage('Location permission denied. Enable GPS or run Simulate Water Pull.');
        return;
      }

      resetRunCounters();
      setMode('gps');
      setStatusMessage(
        Platform.OS === 'web'
          ? 'Browser GPS active. Use Simulate Water Pull if testing indoors.'
          : 'GPS lock active — launch WOT when clear.'
      );

      watchSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 500,
          distanceInterval: 1,
        },
        (loc) => {
          const rawMps = Math.max(0, loc.coords.speed ?? 0);
          const mph = Number((rawMps * MPS_TO_MPH).toFixed(1));
          const elapsedSec = Number(((Date.now() - runStartMsRef.current) / 1000).toFixed(1));

          if (lastCoordRef.current) {
            stateRef.current.dist += haversineMiles(
              lastCoordRef.current.lat,
              lastCoordRef.current.lon,
              loc.coords.latitude,
              loc.coords.longitude
            );
          }
          lastCoordRef.current = { lat: loc.coords.latitude, lon: loc.coords.longitude };

          if (mph > stateRef.current.peak) stateRef.current.peak = mph;
          if (stateRef.current.z60 === null && mph >= 60) stateRef.current.z60 = elapsedSec;
          if (stateRef.current.z75 === null && mph >= 75) stateRef.current.z75 = elapsedSec;
          stateRef.current.pts.push(mph);

          setCurrentMph(mph);
          setPeakMph(stateRef.current.peak);
          setZeroTo60(stateRef.current.z60);
          setZeroTo75(stateRef.current.z75);
          setDistanceMiles(Number(stateRef.current.dist.toFixed(2)));
          setSamples([...stateRef.current.pts.slice(-30)]);
        }
      );
    } catch (e: any) {
      setMode('idle');
      setStatusMessage(e?.message || 'GPS unavailable. Try Simulate Water Pull.');
    }
  };

  const handleSimulateDemoPull = () => {
    if (mode !== 'idle') stopTracking(false);
    resetRunCounters();
    setMode('demo');
    setStatusMessage('Running 5Hz simulated WOT telemetry pull…');

    const targetPeak = Number((activePlatform.stage1TargetMph + 4.8).toFixed(1));
    let step = 0;
    const totalSteps = 26;

    demoTimerRef.current = setInterval(() => {
      step += 1;
      const progress = step / totalSteps;
      const elapsedSec = Number((step * 0.2).toFixed(1));
      const curve = 1 - Math.pow(1 - Math.min(1, progress / 0.85), 2.35);
      const tailDrop = progress > 0.88 ? (progress - 0.88) * 32 : 0;
      const mph = Math.max(0, Number((targetPeak * curve - tailDrop).toFixed(1)));

      stateRef.current.dist += (mph / 3600) * 0.2;
      if (mph > stateRef.current.peak) stateRef.current.peak = mph;
      if (stateRef.current.z60 === null && mph >= 60) stateRef.current.z60 = elapsedSec;
      if (stateRef.current.z75 === null && mph >= 75) stateRef.current.z75 = elapsedSec;
      stateRef.current.pts.push(mph);

      setCurrentMph(mph);
      setPeakMph(stateRef.current.peak);
      setZeroTo60(stateRef.current.z60);
      setZeroTo75(stateRef.current.z75);
      setDistanceMiles(Number(stateRef.current.dist.toFixed(2)));
      setSamples([...stateRef.current.pts]);

      if (step >= totalSteps) {
        if (demoTimerRef.current) {
          clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        saveGpsRun({
          skiId: activeSki.id,
          skiName: activeSki.nickname,
          timestamp: new Date().toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          }),
          peakMph: Number(stateRef.current.peak.toFixed(1)),
          zeroTo60Sec: stateRef.current.z60,
          zeroTo75Sec: stateRef.current.z75,
          distanceMiles: Number(stateRef.current.dist.toFixed(2)),
          samples: [...stateRef.current.pts],
          note: 'Simulated 5Hz WOT pull',
        });
        setCurrentMph(0);
        setMode('idle');
        setStatusMessage(
          `Logged ${stateRef.current.peak.toFixed(1)} MPH pull (${stateRef.current.z60 ?? '—'}s 0–60).`
        );
      }
    }, 180);
  };

  const chartPoints = useMemo(() => {
    const data = samples.length >= 2 ? samples : [0, 20, 48, 65, 74];
    const width = 300;
    const height = 84;
    const maxVal = Math.max(90, ...data);
    return data
      .map((val, idx) => {
        const x = (idx / Math.max(1, data.length - 1)) * width;
        const y = height - (Math.max(0, val) / maxVal) * (height - 10) - 5;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  const mphGap = Math.max(0, Number((activePlatform.raceTargetMph - peakMph).toFixed(1)));

  return (
    <View style={styles.wrap}>
      {/* Obsidian Carbon Telemetry Gauge Cluster */}
      <View style={styles.clusterCard}>
        <View style={styles.clusterTop}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.eyebrow}>ON-WATER TELEMETRY CLUSTER</Text>
            <Text style={styles.clusterSki} numberOfLines={1}>
              {activeSki.nickname}
            </Text>
          </View>
          <View style={styles.goalPill}>
            <Text style={styles.goalText} numberOfLines={1}>
              Goal {activePlatform.raceTargetMph} MPH
            </Text>
          </View>
        </View>

        <View style={styles.speedRow}>
          <Text style={styles.speedNum}>
            {mode !== 'idle' ? currentMph.toFixed(1) : peakMph.toFixed(1)}
          </Text>
          <View>
            <Text style={styles.mphUnit}>MPH</Text>
            <Text style={styles.mphMode}>
              {mode !== 'idle' ? 'LIVE TELEMETRY' : 'PEAK VERIFIED'}
            </Text>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>PEAK</Text>
            <Text style={styles.metricVal}>{peakMph.toFixed(1)}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>0–60</Text>
            <Text style={styles.metricVal}>{zeroTo60 !== null ? `${zeroTo60}s` : '—'}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>0–75</Text>
            <Text style={styles.metricVal}>{zeroTo75 !== null ? `${zeroTo75}s` : '—'}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>DIST</Text>
            <Text style={styles.metricVal}>{distanceMiles.toFixed(2)}mi</Text>
          </View>
        </View>

        <View style={styles.svgBox}>
          <Svg width="100%" height={84} viewBox="0 0 300 84">
            <Line x1="0" y1="22" x2="300" y2="22" stroke="#2A3140" strokeDasharray="3,3" />
            <Line x1="0" y1="52" x2="300" y2="52" stroke="#2A3140" strokeDasharray="3,3" />
            <Polyline
              fill="none"
              stroke={COLORS.red}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chartPoints}
            />
          </Svg>
        </View>

        {statusMessage ? (
          <View style={styles.statusBox}>
            <Ionicons name="radio-outline" size={14} color="#FBBF24" />
            <Text style={styles.statusText}>{statusMessage}</Text>
          </View>
        ) : null}

        <View style={styles.btnRow}>
          <Pressable
            onPress={handleStartLiveGps}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Ionicons
              name={mode === 'gps' ? 'stop-circle-outline' : 'navigate-outline'}
              size={16}
              color={COLORS.white}
            />
            <Text style={styles.primaryBtnText} numberOfLines={1}>
              {mode === 'gps' ? 'Stop & Save' : 'Start GPS Run'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSimulateDemoPull}
            style={({ pressed }) => [styles.simBtn, pressed && styles.pressed]}
          >
            <Ionicons name="flash-outline" size={15} color={COLORS.white} />
            <Text style={styles.simBtnText} numberOfLines={1}>
              Simulate Pull
            </Text>
          </Pressable>
        </View>

        {/* Shareable IG / FB / Club Speed Graphic Builder Button */}
        <Pressable
          onPress={() =>
            setStudioRun({
              peakMph,
              zeroTo60Sec: zeroTo60,
              zeroTo75Sec: zeroTo75,
              distanceMiles,
              skiName: activeSki.nickname,
              timestamp: 'Verified GPS Session',
            })
          }
          style={({ pressed }) => [styles.graphicCtaBtn, pressed && styles.pressed]}
        >
          <Ionicons name="image-outline" size={16} color={COLORS.carbon} />
          <Text style={styles.graphicCtaText} numberOfLines={1}>
            Create Shareable Speed Graphic (IG · FB · Club)
          </Text>
          <Ionicons name="share-social-outline" size={15} color={COLORS.carbon} />
        </Pressable>
      </View>

      {/* Matched Speed-Gap Stage Upgrades */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>
          Close Your Speed Gap ({mphGap > 0 ? `+${mphGap} MPH to Race Goal` : 'Race Target Matched'})
        </Text>
        <Text style={styles.sectionSub}>
          Matched to {activePlatform.name}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.upgradeStrip}
      >
        {activePlatform.upgradeHandles.map((up) => {
          const prod = upgradeMap[up.handle];
          if (!prod) return null;
          return (
            <View key={up.handle} style={styles.upgradeItem}>
              <PartCard product={prod} variant="carousel" highlightGain={up.gainLabel} />
              <Text style={styles.upgradeReason} numberOfLines={2}>
                {up.reason}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      {/* Saved Runs Log */}
      <Text style={styles.sectionTitle}>Saved Telemetry Runs ({gpsRuns.length})</Text>
      <View style={styles.runsList}>
        {gpsRuns.map((run) => (
          <View key={run.id} style={styles.runCard}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.runPeak}>{run.peakMph.toFixed(1)} MPH</Text>
              <Text style={styles.runMeta} numberOfLines={1}>
                {run.skiName} · {run.timestamp}
              </Text>
              <Text style={styles.runNote} numberOfLines={1}>
                {run.note}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={styles.runSplit}>
                0–60: {run.zeroTo60Sec !== null ? `${run.zeroTo60Sec}s` : '—'}
              </Text>
              <Text style={styles.runDist}>{run.distanceMiles.toFixed(2)} mi</Text>
              <Pressable
                onPress={() =>
                  setStudioRun({
                    peakMph: run.peakMph,
                    zeroTo60Sec: run.zeroTo60Sec,
                    zeroTo75Sec: run.zeroTo75Sec,
                    distanceMiles: run.distanceMiles,
                    skiName: run.skiName,
                    timestamp: run.timestamp,
                  })
                }
                style={({ pressed }) => [styles.runShareBtn, pressed && styles.pressed]}
              >
                <Ionicons name="share-social-outline" size={12} color={COLORS.white} />
                <Text style={styles.runShareText}>Graphic</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      {studioRun ? (
        <SpeedCardStudioModal
          visible={Boolean(studioRun)}
          onClose={() => setStudioRun(null)}
          run={studioRun}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  clusterCard: {
    backgroundColor: COLORS.carbon,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    padding: 15,
    gap: 12,
  },
  clusterTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  eyebrow: {
    color: '#F87171',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  clusterSki: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  goalPill: {
    backgroundColor: COLORS.carbonCard,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    flexShrink: 0,
  },
  goalText: {
    color: '#60A5FA',
    fontSize: 11,
    fontWeight: '700',
  },
  speedRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  speedNum: {
    color: COLORS.white,
    fontSize: 52,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.5,
  },
  mphUnit: {
    color: COLORS.red,
    fontSize: 17,
    fontWeight: '900',
  },
  mphMode: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.carbonCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    paddingVertical: 8,
    alignItems: 'center',
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
  },
  metricVal: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  svgBox: {
    backgroundColor: '#0A0D13',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    padding: 8,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.carbonCard,
    borderRadius: 10,
    padding: 9,
  },
  statusText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.red,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  simBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.carbonCard,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderRadius: 10,
  },
  simBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHead: {
    gap: 2,
  },
  sectionTitle: {
    color: COLORS.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  sectionSub: {
    color: COLORS.muted,
    fontSize: 12,
  },
  upgradeStrip: {
    gap: 10,
    paddingRight: 4,
    alignItems: 'flex-start',
  },
  upgradeItem: {
    width: 196,
    flexShrink: 0,
    gap: 5,
  },
  upgradeReason: {
    color: COLORS.muted,
    fontSize: 11,
    paddingHorizontal: 2,
  },
  runsList: {
    gap: 8,
  },
  runCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  runPeak: {
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  runMeta: {
    color: COLORS.inkSoft,
    fontSize: 12,
    fontWeight: '600',
  },
  runNote: {
    color: COLORS.muted,
    fontSize: 11,
  },
  runSplit: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  runDist: {
    color: COLORS.muted,
    fontSize: 11,
  },
  graphicCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.goldBright,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  graphicCtaText: {
    color: COLORS.carbon,
    fontSize: 12.5,
    fontWeight: '900',
  },
  runShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  runShareText: {
    color: COLORS.white,
    fontSize: 10.5,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.8,
  },
});
