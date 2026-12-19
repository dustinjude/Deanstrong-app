export const MPS_TO_MPH = 2.23693629;
export const MAX_ACCURACY_METERS = 18;
export const MAX_PLAUSIBLE_MPH = 125;
export const MAX_ACCEL_MPH_PER_SEC = 32; // catches sudden single-ping GPS bounces
export const LAUNCH_ARM_MPH = 3.5;
export const LAUNCH_TRIGGER_MPH = 5.0;
/** Split clocks start when the ski crosses this speed (estimated between fixes). */
export const LAUNCH_START_MPH = 0.5;
/** A launch only counts as a standing start if the last slow fix is this recent. */
export const MAX_LAUNCH_GAP_MS = 3000;
export const MAX_TRACK_POINTS = 180;
/** Top speed is the median of the fixes inside this window, so one noisy fix can't set it. */
export const PEAK_WINDOW_MS = 2500;
/** Points kept for a saved run's speed chart, spread over the whole run. */
export const SAVED_CURVE_POINTS = 60;

export interface GpsTrackPoint {
  lat: number;
  lon: number;
  mph: number;
  t: number; // unix ms
}

export interface RawGpsFix {
  latitude: number;
  longitude: number;
  speedMps: number | null;
  accuracyM: number | null;
  timestampMs: number;
}

export interface LiveGpsSession {
  active: boolean;
  paused: boolean;
  mode: 'idle' | 'gps' | 'demo';
  backgroundActive: boolean;
  skiId: string;
  skiName: string;
  startedAtMs: number;
  currentMph: number;
  peakMph: number;
  avgMovingMph: number;
  movingSumMph: number;
  movingCount: number;
  zeroTo60Sec: number | null;
  zeroTo75Sec: number | null;
  zeroTo80Sec: number | null;
  distanceMiles: number;
  lastAccuracyM: number | null;
  accuracySumM: number;
  accuracyCount: number;
  rejectedSpikes: number;
  /** True once a near-stop has been seen, so rolling starts never produce 0–60 times. */
  launchArmed: boolean;
  launchStartMs: number | null;
  /** Most recent fix at or below LAUNCH_ARM_MPH (absent in sessions saved by older builds). */
  lastSlowFix?: { mph: number; t: number } | null;
  launchHit60: boolean;
  launchHit75: boolean;
  launchHit80: boolean;
  lastFix: { lat: number; lon: number; mph: number; t: number } | null;
  /** Fixes from the last PEAK_WINDOW_MS, used to smooth the top speed. */
  peakWindow?: { mph: number; t: number }[];
  samples: number[];
  track: GpsTrackPoint[];
}

export function createEmptySession(
  skiId = '',
  skiName = '',
  mode: 'idle' | 'gps' | 'demo' = 'idle',
  backgroundActive = false
): LiveGpsSession {
  return {
    active: mode !== 'idle',
    paused: false,
    mode,
    backgroundActive,
    skiId,
    skiName,
    startedAtMs: mode !== 'idle' ? Date.now() : 0,
    currentMph: 0,
    peakMph: 0,
    avgMovingMph: 0,
    movingSumMph: 0,
    movingCount: 0,
    zeroTo60Sec: null,
    zeroTo75Sec: null,
    zeroTo80Sec: null,
    distanceMiles: 0,
    lastAccuracyM: null,
    accuracySumM: 0,
    accuracyCount: 0,
    rejectedSpikes: 0,
    launchArmed: false,
    launchStartMs: null,
    lastSlowFix: null,
    launchHit60: false,
    launchHit75: false,
    launchHit80: false,
    lastFix: null,
    peakWindow: [],
    samples: [],
    track: [],
  };
}

export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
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

/** Evenly thins a track, always keeping its fastest point so the chart shows the peak. */
export function downsampleTrack(points: GpsTrackPoint[], maxPoints = MAX_TRACK_POINTS): GpsTrackPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const picks: number[] = [];
  for (let i = 0; i < maxPoints; i++) picks.push(Math.round(i * step));
  let peakIdx = 0;
  for (let i = 1; i < points.length; i++) if (points[i].mph > points[peakIdx].mph) peakIdx = i;
  if (!picks.includes(peakIdx)) {
    let nearest = 0;
    for (let i = 1; i < picks.length; i++) {
      if (Math.abs(picks[i] - peakIdx) < Math.abs(picks[nearest] - peakIdx)) nearest = i;
    }
    picks[nearest] = peakIdx;
  }
  return picks.map((i) => points[i]);
}

/** Speeds for a saved run's chart: the whole run, thinned, with its fastest point kept. */
export function runSpeedCurve(track: GpsTrackPoint[], fallback: number[]): number[] {
  if (track.length < 3) return fallback.slice(-SAVED_CURVE_POINTS);
  return downsampleTrack(track, SAVED_CURVE_POINTS).map((p) => p.mph);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function gpsSignalQuality(accuracyM: number | null): {
  label: string;
  tier: 'great' | 'good' | 'weak' | 'none';
} {
  if (accuracyM === null || !Number.isFinite(accuracyM)) {
    return { label: 'Searching GPS…', tier: 'none' };
  }
  if (accuracyM <= 6) return { label: `Strong Lock (±${Math.round(accuracyM)}m)`, tier: 'great' };
  if (accuracyM <= 14) return { label: `Good Lock (±${Math.round(accuracyM)}m)`, tier: 'good' };
  return { label: `Weak Signal (±${Math.round(accuracyM)}m)`, tier: 'weak' };
}

/** Time (ms) at which speed crossed `target` between two fixes, by linear interpolation. */
function crossingTime(
  prev: { mph: number; t: number } | null | undefined,
  mph: number,
  t: number,
  target: number
): number {
  if (!prev || prev.mph >= target || mph <= prev.mph || t <= prev.t) return t;
  const frac = Math.min(1, Math.max(0, (target - prev.mph) / (mph - prev.mph)));
  return prev.t + frac * (t - prev.t);
}

/**
 * Pure telemetry reducer: filters noisy fixes, rejects impossible speed spikes,
 * detects standing-start launches for 0-60 / 0-75 / 0-80 splits, accumulates distance,
 * and records the breadcrumb track.
 *
 * Splits are timed from the moment the ski left rest (estimated between the last
 * near-stopped fix and the next one) to the moment it crossed each target speed, so
 * they aren't shortened by starting the clock at the 5 MPH trigger.
 */
export function processGpsFix(session: LiveGpsSession, fix: RawGpsFix): LiveGpsSession {
  if (!session.active || session.paused) return session;
  // The foreground watcher and the background task can both deliver the same fix, and
  // background batches can arrive late: ignore anything not newer than the last fix.
  if (session.lastFix && fix.timestampMs <= session.lastFix.t) return session;

  const next: LiveGpsSession = {
    ...session,
    samples: [...session.samples],
    track: [...session.track],
  };

  if (fix.accuracyM !== null && Number.isFinite(fix.accuracyM)) {
    next.lastAccuracyM = fix.accuracyM;
    if (fix.accuracyM > MAX_ACCURACY_METERS) {
      next.rejectedSpikes += 1;
      return next;
    }
    next.accuracySumM += fix.accuracyM;
    next.accuracyCount += 1;
  }

  let segmentMiles = 0;
  let dtSec = 0;
  if (next.lastFix) {
    dtSec = Math.max(0.05, (fix.timestampMs - next.lastFix.t) / 1000);
    segmentMiles = haversineMiles(
      next.lastFix.lat,
      next.lastFix.lon,
      fix.latitude,
      fix.longitude
    );
  }

  // Prefer hardware Doppler speed; fall back to distance/dt when speed is unavailable.
  let rawMph: number;
  if (fix.speedMps !== null && Number.isFinite(fix.speedMps) && fix.speedMps >= 0) {
    rawMph = fix.speedMps * MPS_TO_MPH;
  } else if (next.lastFix && dtSec > 0.1) {
    rawMph = (segmentMiles / dtSec) * 3600;
  } else {
    rawMph = 0;
  }

  // Reject physically impossible top speed or single-ping teleport spike.
  if (rawMph > MAX_PLAUSIBLE_MPH) {
    next.rejectedSpikes += 1;
    return next;
  }
  if (next.lastFix && dtSec <= 2.5) {
    const deltaMph = rawMph - next.lastFix.mph;
    const accelRate = deltaMph / Math.max(0.5, dtSec);
    if (accelRate > MAX_ACCEL_MPH_PER_SEC) {
      next.rejectedSpikes += 1;
      return next;
    }
  }

  const mph = Number(Math.max(0, rawMph).toFixed(1));
  next.currentMph = mph;

  if (next.lastFix && segmentMiles < 0.25) {
    next.distanceMiles = Number((next.distanceMiles + segmentMiles).toFixed(3));
  }

  if (mph >= 3) {
    next.movingSumMph += mph;
    next.movingCount += 1;
    next.avgMovingMph = Number((next.movingSumMph / next.movingCount).toFixed(1));
  }

  // Top speed: the median of the fixes in the last PEAK_WINDOW_MS, and only once at least
  // three fixes agree, so a single noisy reading can't set a record.
  const windowFixes = [...(session.peakWindow ?? []), { mph, t: fix.timestampMs }].filter(
    (f) => fix.timestampMs - f.t <= PEAK_WINDOW_MS
  );
  next.peakWindow = windowFixes;
  if (windowFixes.length >= 3) {
    const sorted = windowFixes.map((f) => f.mph).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    if (median > next.peakMph) next.peakMph = Number(median.toFixed(1));
  }

  // Launch detection: arms only after the ski is seen (nearly) stopped, so a recording
  // started while already moving never produces a 0–60 time.
  const prevFix = session.lastFix;
  if (mph <= LAUNCH_ARM_MPH) {
    next.launchArmed = true;
    next.launchStartMs = null;
    next.launchHit60 = false;
    next.launchHit75 = false;
    next.launchHit80 = false;
    next.lastSlowFix = { mph, t: fix.timestampMs };
  } else if (next.launchArmed && next.launchStartMs === null && mph >= LAUNCH_TRIGGER_MPH) {
    next.launchArmed = false;
    const slow = next.lastSlowFix;
    if (slow && fix.timestampMs - slow.t <= MAX_LAUNCH_GAP_MS) {
      next.launchStartMs = crossingTime(slow, mph, fix.timestampMs, LAUNCH_START_MPH);
    }
  }

  if (next.launchStartMs !== null) {
    const startMs = next.launchStartMs;
    const splitAt = (target: number) =>
      Number(
        Math.max(0.1, (crossingTime(prevFix, mph, fix.timestampMs, target) - startMs) / 1000).toFixed(2)
      );
    if (!next.launchHit60 && mph >= 60) {
      next.launchHit60 = true;
      const splitSec = splitAt(60);
      if (next.zeroTo60Sec === null || splitSec < next.zeroTo60Sec) {
        next.zeroTo60Sec = splitSec;
      }
    }
    if (!next.launchHit75 && mph >= 75) {
      next.launchHit75 = true;
      const splitSec = splitAt(75);
      if (next.zeroTo75Sec === null || splitSec < next.zeroTo75Sec) {
        next.zeroTo75Sec = splitSec;
      }
    }
    if (!next.launchHit80 && mph >= 80) {
      next.launchHit80 = true;
      const splitSec = splitAt(80);
      if (next.zeroTo80Sec === null || splitSec < next.zeroTo80Sec) {
        next.zeroTo80Sec = splitSec;
      }
    }
  }

  next.lastFix = { lat: fix.latitude, lon: fix.longitude, mph, t: fix.timestampMs };
  next.samples.push(mph);
  if (next.samples.length > 60) {
    next.samples = next.samples.slice(-60);
  }

  next.track.push({ lat: fix.latitude, lon: fix.longitude, mph, t: fix.timestampMs });
  if (next.track.length > MAX_TRACK_POINTS + 40) {
    next.track = downsampleTrack(next.track, MAX_TRACK_POINTS);
  }

  return next;
}
