import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {
  createEmptySession,
  downsampleTrack,
  LiveGpsSession,
  MAX_TRACK_POINTS,
  processGpsFix,
  RawGpsFix,
  runSpeedCurve,
} from './gpsTelemetry';

export const DEANSTRONG_GPS_TASK = 'deanstrong-gps-background-recorder';
const ACTIVE_SESSION_KEY = 'deanstrong_gps_active_session_v1';

type SessionListener = (session: LiveGpsSession) => void;

let currentSession: LiveGpsSession = createEmptySession();
let foregroundSub: Location.LocationSubscription | null = null;
let demoTimer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<SessionListener>();

function emit() {
  for (const fn of listeners) {
    try {
      fn(currentSession);
    } catch {
      // ignore subscriber errors
    }
  }
}

async function persistActiveSession(session: LiveGpsSession) {
  try {
    if (session.active) {
      await AsyncStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    } else {
      await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function ingestLocationObjects(locations: Location.LocationObject[]) {
  if (!currentSession.active || currentSession.paused) return;
  let updated = currentSession;
  for (const loc of locations) {
    const fix: RawGpsFix = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      speedMps: typeof loc.coords.speed === 'number' ? loc.coords.speed : null,
      accuracyM: typeof loc.coords.accuracy === 'number' ? loc.coords.accuracy : null,
      timestampMs: loc.timestamp || Date.now(),
    };
    updated = processGpsFix(updated, fix);
  }
  currentSession = updated;
  emit();
  persistActiveSession(currentSession);
}

// Register background location task at module scope on native iOS/Android.
if (Platform.OS !== 'web') {
  try {
    if (!TaskManager.isTaskDefined(DEANSTRONG_GPS_TASK)) {
      TaskManager.defineTask(DEANSTRONG_GPS_TASK, async ({ data, error }) => {
        if (error || !data) return;
        const { locations } = data as { locations?: Location.LocationObject[] };
        if (!locations || locations.length === 0) return;

        // If JS context was woken in background, hydrate active session first.
        if (!currentSession.active) {
          try {
            const raw = await AsyncStorage.getItem(ACTIVE_SESSION_KEY);
            if (raw) {
              const parsed = JSON.parse(raw) as LiveGpsSession;
              if (parsed?.active) currentSession = parsed;
            }
          } catch {
            // ignore
          }
        }
        ingestLocationObjects(locations);
      });
    }
  } catch {
    // TaskManager unavailable in certain dev environments
  }
}

export function getLiveGpsSession(): LiveGpsSession {
  return currentSession;
}

export function subscribeGpsSession(listener: SessionListener): () => void {
  listeners.add(listener);
  listener(currentSession);
  return () => {
    listeners.delete(listener);
  };
}

let interruptedRun: LiveGpsSession | null = null;

/**
 * Restores a run that was recording when the app was closed or reloaded.
 *
 * - A demo run is never restored.
 * - A real run whose location updates are still running (Android's foreground service can
 *   outlive the screen) is picked up again, with the live watcher reattached.
 * - A real run whose updates stopped can't continue: nothing is feeding it. It is kept as an
 *   interrupted run (see takeInterruptedRun) so the rider can save or discard what was recorded,
 *   instead of showing "recording" with frozen numbers.
 */
export async function hydrateGpsSession(): Promise<LiveGpsSession> {
  if (currentSession.active) return currentSession;
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return currentSession;
    const parsed = JSON.parse(raw) as LiveGpsSession;
    if (!parsed?.active || parsed.mode !== 'gps') {
      await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
      return currentSession;
    }
    let stillRecording = false;
    if (Platform.OS !== 'web') {
      try {
        stillRecording = await Location.hasStartedLocationUpdatesAsync(DEANSTRONG_GPS_TASK);
      } catch {
        stillRecording = false;
      }
    }
    if (stillRecording) {
      currentSession = parsed;
      emit();
      try {
        foregroundSub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 500, distanceInterval: 1 },
          (loc) => ingestLocationObjects([loc])
        );
      } catch {
        // The background task keeps feeding the run.
      }
    } else {
      interruptedRun = parsed;
      await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // ignore
  }
  return currentSession;
}

/**
 * The run cut off when the app last closed, if any, as a finished run ready to save.
 * Returns it once; later calls return null.
 */
export function takeInterruptedRun(): CompletedGpsRun | null {
  const snap = interruptedRun;
  interruptedRun = null;
  if (!snap) return null;
  return finalizeSnapshot(snap, true);
}

export interface StartGpsResult {
  ok: boolean;
  backgroundActive: boolean;
  message: string;
  /** True when the rider turned location off and has to re-enable it in Settings. */
  needsSettings?: boolean;
}

export type LocationPermissionState = 'granted' | 'undetermined' | 'denied' | 'blocked';

/** Current "While Using" location permission, without prompting. */
export async function getLocationPermissionState(): Promise<LocationPermissionState> {
  try {
    const res = await Location.getForegroundPermissionsAsync();
    if (res.status === 'granted') return 'granted';
    if (res.status === 'undetermined') return 'undetermined';
    return res.canAskAgain ? 'denied' : 'blocked';
  } catch {
    return 'undetermined';
  }
}

/**
 * Starts recording a run. Only "While Using the App" location permission is requested.
 * Recording keeps going with the screen locked because updates are started while the app
 * is open: iOS shows the blue location indicator and Android shows a notification for the
 * whole recording. The app never asks for "Always" (background) location access.
 */
export async function startLiveGpsRecording(opts: {
  skiId: string;
  skiName: string;
  keepRecordingWhenLocked: boolean;
}): Promise<StartGpsResult> {
  await stopTimersAndWatchers();

  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return {
        ok: false,
        backgroundActive: false,
        needsSettings: !fg.canAskAgain,
        message: fg.canAskAgain
          ? 'Location is needed to measure speed. Tap Start again to allow it.'
          : 'Location is turned off for Dean Strong. Turn it on in Settings to record runs.',
      };
    }

    let backgroundActive = false;
    if (opts.keepRecordingWhenLocked && Platform.OS !== 'web') {
      try {
        await Location.startLocationUpdatesAsync(DEANSTRONG_GPS_TASK, {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,
          distanceInterval: 1,
          activityType: Location.ActivityType.OtherNavigation,
          showsBackgroundLocationIndicator: true,
          pausesUpdatesAutomatically: false,
          foregroundService: {
            notificationTitle: 'Dean Strong is recording a run',
            notificationBody: 'Speed and track are being recorded. Open the app to stop.',
            notificationColor: '#DC2626',
          },
        });
        backgroundActive = true;
      } catch {
        // Not available here (for example in Expo Go): record while the app is open instead.
        backgroundActive = false;
      }
    }

    currentSession = createEmptySession(opts.skiId, opts.skiName, 'gps', backgroundActive);
    emit();
    await persistActiveSession(currentSession);

    // Foreground high-frequency watcher for smooth live MPH readout while screen is awake.
    foregroundSub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 500,
        distanceInterval: 1,
      },
      (loc) => {
        ingestLocationObjects([loc]);
      }
    );

    const message =
      Platform.OS === 'web'
        ? "Recording with your browser's location. Keep this tab open until you stop."
        : backgroundActive
        ? Platform.OS === 'ios'
          ? 'Recording. You can lock your phone; the blue location indicator shows while it records.'
          : 'Recording. You can lock your phone; a notification shows while it records.'
        : 'Recording. Keep the app open until you stop the run.';

    return { ok: true, backgroundActive, message };
  } catch {
    return {
      ok: false,
      backgroundActive: false,
      message: "Couldn't start GPS on this device.",
    };
  }
}

export async function startSimulatedWaterPull(opts: {
  skiId: string;
  skiName: string;
  targetPeakMph: number;
}): Promise<StartGpsResult> {
  await stopTimersAndWatchers();

  currentSession = createEmptySession(opts.skiId, opts.skiName, 'demo', false);
  emit();
  await persistActiveSession(currentSession);

  // Realistic standing-start PWC pull curve around Lake Virginia (Winter Park, FL)
  const target = Math.max(68, Math.min(92, opts.targetPeakMph || 78));
  const profile = [
    0, 2.2, 6.4, 21.5, 38.2, 51.8, 61.4, 68.5, 73.2,
    Number((target - 2.1).toFixed(1)),
    Number((target - 0.8).toFixed(1)),
    Number(target.toFixed(1)),
    Number((target + 0.4).toFixed(1)),
    Number((target - 1.2).toFixed(1)),
    Number((target - 8.5).toFixed(1)),
    44.0,
    22.0,
  ];

  let idx = 0;
  let lat = 28.5912;
  let lon = -81.3484;
  let headingRad = 0.65;

  demoTimer = setInterval(() => {
    if (!currentSession.active || currentSession.paused) return;
    if (idx >= profile.length) {
      if (demoTimer) {
        clearInterval(demoTimer);
        demoTimer = null;
      }
      return;
    }

    const mph = profile[idx];
    // Move ~1 sec of distance along a gentle lake sweep
    const milesStep = (mph / 3600) * 0.7;
    headingRad += idx > 11 ? 0.14 : 0.03;
    lat += (milesStep / 69) * Math.cos(headingRad);
    lon += (milesStep / 60.5) * Math.sin(headingRad);

    const fix: RawGpsFix = {
      latitude: lat,
      longitude: lon,
      speedMps: mph / 2.23693629,
      accuracyM: 4.2,
      timestampMs: Date.now(),
    };
    currentSession = processGpsFix(currentSession, fix);
    emit();
    idx += 1;
  }, 550);

  return {
    ok: true,
    backgroundActive: false,
    message: "Demo running with made-up speeds. Demo runs aren't saved or shareable.",
  };
}

export function togglePauseGpsRecording(): boolean {
  if (!currentSession.active) return false;
  currentSession = { ...currentSession, paused: !currentSession.paused };
  emit();
  persistActiveSession(currentSession);
  return currentSession.paused;
}

/** Stops any recording and deletes the in-progress session from storage. */
export async function clearGpsLocalData(): Promise<void> {
  await stopTimersAndWatchers();
  currentSession = createEmptySession();
  emit();
  try {
    await AsyncStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

async function stopTimersAndWatchers() {
  if (foregroundSub) {
    try {
      foregroundSub.remove();
    } catch {
      // ignore
    }
    foregroundSub = null;
  }
  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }
  if (Platform.OS !== 'web') {
    try {
      const running = await Location.hasStartedLocationUpdatesAsync(DEANSTRONG_GPS_TASK);
      if (running) {
        await Location.stopLocationUpdatesAsync(DEANSTRONG_GPS_TASK);
      }
    } catch {
      // ignore
    }
  }
}

export interface CompletedGpsRun {
  skiId: string;
  skiName: string;
  timestamp: string;
  recordedAt: string;
  peakMph: number;
  zeroTo60Sec: number | null;
  zeroTo75Sec: number | null;
  zeroTo80Sec: number | null;
  distanceMiles: number;
  durationSec: number;
  avgAccuracyM: number | null;
  verifiedGps: boolean;
  backgroundRecorded: boolean;
  samples: number[];
  track: Array<{ lat: number; lon: number; mph: number; t: number }>;
  note: string;
}

export async function stopAndFinalizeGpsRecording(
  shouldSave = true
): Promise<CompletedGpsRun | null> {
  const snapshot = currentSession;
  await stopTimersAndWatchers();

  currentSession = createEmptySession();
  emit();
  await persistActiveSession(currentSession);

  if (!shouldSave || !snapshot.active) return null;
  return finalizeSnapshot(snapshot, false);
}

function finalizeSnapshot(snapshot: LiveGpsSession, interrupted: boolean): CompletedGpsRun | null {
  if (snapshot.samples.length < 3 || snapshot.peakMph < 5) return null;

  // An interrupted run ends at its last fix, not when the app was reopened.
  const endMs = interrupted ? snapshot.lastFix?.t ?? snapshot.startedAtMs : Date.now();
  const durationSec = Math.max(1, Math.round((endMs - (snapshot.startedAtMs || endMs)) / 1000));
  const avgAccuracyM =
    snapshot.accuracyCount > 0
      ? Number((snapshot.accuracySumM / snapshot.accuracyCount).toFixed(1))
      : null;
  const endedAt = new Date(endMs || Date.now());

  return {
    skiId: snapshot.skiId,
    skiName: snapshot.skiName,
    timestamp: endedAt.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }),
    recordedAt: endedAt.toISOString(),
    peakMph: Number(snapshot.peakMph.toFixed(1)),
    zeroTo60Sec: snapshot.zeroTo60Sec,
    zeroTo75Sec: snapshot.zeroTo75Sec,
    zeroTo80Sec: snapshot.zeroTo80Sec,
    distanceMiles: Number(snapshot.distanceMiles.toFixed(2)),
    durationSec,
    avgAccuracyM,
    verifiedGps: snapshot.mode === 'gps',
    backgroundRecorded: snapshot.backgroundActive,
    samples: runSpeedCurve(snapshot.track, snapshot.samples),
    track: downsampleTrack(snapshot.track, MAX_TRACK_POINTS),
    note:
      snapshot.mode === 'demo'
        ? 'Demo run (simulated speeds)'
        : interrupted
          ? 'Recorded by phone GPS · cut off when the app closed'
          : snapshot.backgroundActive
            ? 'Recorded by phone GPS · screen lock allowed'
            : 'Recorded by phone GPS',
  };
}
