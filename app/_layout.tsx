import React, { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import {
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { Teko_600SemiBold, Teko_700Bold } from '@expo-google-fonts/teko';
import {
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';
import { AppStateProvider, useAppState } from '../src/context/AppStateContext';
import { COLORS, FONTS, RADIUS } from '../src/theme/tokens';

// Keep the branded splash visible until fonts and the rider's saved data have loaded.
SplashScreen.preventAutoHideAsync().catch(() => {});

const TOAST_ICONS = {
  success: { name: 'checkmark-circle', color: '#22C55E' },
  info: { name: 'information-circle', color: '#93C5FD' },
  error: { name: 'alert-circle', color: '#F87171' },
} as const;

/**
 * Keeps the splash screen up until saved app state has loaded, so screens never flash an
 * empty garage or cart before the rider's data appears.
 */
function HydrationGate({ children }: { children: React.ReactNode }) {
  const { hydrated } = useAppState();
  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);
  if (!hydrated) return null;
  return <>{children}</>;
}

function GlobalToastOverlay() {
  const { toastMessage, toastTone, dismissToast } = useAppState();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  if (!toastMessage) return null;
  const icon = TOAST_ICONS[toastTone] ?? TOAST_ICONS.success;
  const isCartToast =
    toastTone === 'success' && toastMessage.toLowerCase().includes('cart') && pathname !== '/cart';
  return (
    <View
      style={[styles.toastWrap, { bottom: Math.max(78, insets.bottom + 70) }]}
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      <View
        style={[styles.toastCard, toastTone === 'error' && { borderLeftColor: icon.color }]}
        accessibilityRole="alert"
      >
        <Ionicons name={icon.name} size={18} color={icon.color} />
        <Text style={styles.toastText} numberOfLines={3}>
          {toastMessage}
        </Text>
        {isCartToast ? (
          <Pressable
            onPress={() => {
              dismissToast();
              router.push('/cart');
            }}
            style={styles.toastAction}
          >
            <Text style={styles.toastActionText}>View Cart →</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    Teko_600SemiBold,
    Teko_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  const ready = fontsLoaded || !!fontError;


  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('ds-web-polish')) return;
    const style = document.createElement('style');
    style.id = 'ds-web-polish';
    style.textContent = `
      * { scrollbar-width: thin; scrollbar-color: rgba(15, 23, 42, 0.22) transparent; }
      *::-webkit-scrollbar { width: 4px; height: 4px; }
      *::-webkit-scrollbar-track { background: transparent; }
      *::-webkit-scrollbar-thumb { background: rgba(15, 23, 42, 0.22); border-radius: 4px; }
      [data-testid]::-webkit-scrollbar { display: none; }
      *:focus:not(:focus-visible) { outline: none !important; }
      *:focus-visible { outline: 2px solid #1D349A; outline-offset: 2px; }
    `;
    document.head.appendChild(style);
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <AppStateProvider>
        <StatusBar style="dark" />
        <HydrationGate>
          <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: COLORS.bg },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="product/[handle]" options={{ headerShown: false }} />
              <Stack.Screen name="cart" options={{ headerShown: false }} />
              <Stack.Screen name="scanner" options={{ headerShown: false }} />
              <Stack.Screen name="custom-package" options={{ headerShown: false }} />
              <Stack.Screen name="packages" options={{ headerShown: false }} />
              <Stack.Screen name="estimator" options={{ headerShown: false }} />
              <Stack.Screen name="reflash" options={{ headerShown: false }} />
              <Stack.Screen name="build-list" options={{ headerShown: false }} />
              <Stack.Screen name="winners-circle" options={{ headerShown: false }} />
              <Stack.Screen name="garage" options={{ headerShown: false }} />
              <Stack.Screen name="rewards" options={{ headerShown: false }} />
              <Stack.Screen name="account" options={{ headerShown: false }} />
              <Stack.Screen name="gps" options={{ headerShown: false }} />
            </Stack>
            <GlobalToastOverlay />
          </View>
        </HydrationGate>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 78,
    alignItems: 'center',
    zIndex: 999,
  },
  toastCard: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.carbon,
    borderWidth: 1,
    borderColor: COLORS.carbonBorder,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.red,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 13,
    paddingVertical: 11,
    shadowColor: '#0F172A',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  toastText: {
    flex: 1,
    color: COLORS.white,
    fontFamily: FONTS.semi,
    fontSize: 12.5,
    fontWeight: '600',
  },
  toastAction: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  toastActionText: {
    color: COLORS.voltBg,
    fontFamily: FONTS.bold,
    fontSize: 12,
    fontWeight: '800',
  },
});
