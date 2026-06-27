import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as LocalAuthentication from 'expo-local-authentication';
import { useStyles, useTheme } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';
import { readLockState, clearLockStateSync } from '@/hooks/use-lock';
import { PinPad } from './PinPad';

type LockStatus = 'unlocked' | 'biometrics' | 'pin' | 'locked_out';

function deriveInitialStatus(isEnabled: boolean, isBiometricsEnabled: boolean): LockStatus {
  if (!isEnabled) return 'unlocked';
  return isBiometricsEnabled ? 'biometrics' : 'pin';
}

export function LockGate({ children }: { children: React.ReactNode }) {
  const [lockInit] = useState(() => {
    const s = readLockState();
    // Corrupted state: lock marked enabled but no PIN stored — self-heal to avoid permanent lockout
    if (s.isEnabled && s.pin === '') {
      clearLockStateSync();
      return { isEnabled: false, isBiometricsEnabled: false, pin: '' };
    }
    return s;
  });
  const [status, setStatus] = useState<LockStatus>(() =>
    deriveInitialStatus(lockInit.isEnabled, lockInit.isBiometricsEnabled)
  );
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState<string | undefined>();
  const [attempts, setAttempts] = useState(0);
  const [countdown, setCountdown] = useState(30);
  const lockoutEndRef = useRef<number | null>(null);

  const overlayOpacity = useSharedValue(lockInit.isEnabled ? 1 : 0);
  const [overlayMounted, setOverlayMounted] = useState(lockInit.isEnabled);
  const overlayStyle = useAnimatedStyle(() => ({ opacity: overlayOpacity.value }));

  const styles = useStyles(createStyles);
  const theme = useTheme();

  const unlockCalledRef = useRef(false);
  const [hideOverlay, setHideOverlay] = useState(false);

  useEffect(() => {
    if (!hideOverlay) return;
    // eslint-disable-next-line react-hooks/immutability
    overlayOpacity.value = withTiming(0, { duration: 300 }, () => {
      scheduleOnRN(setOverlayMounted, false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hideOverlay]);

  const unlock = useCallback(() => {
    if (unlockCalledRef.current) return;
    unlockCalledRef.current = true;
    setStatus('unlocked');
    setHideOverlay(true);
  }, []);

  // Trigger biometrics whenever status enters 'biometrics'.
  // The 400ms delay is required on Android: calling authenticateAsync before the window
  // is fully attached causes the system dialog to immediately dismiss with failure.
  useEffect(() => {
    if (status !== 'biometrics') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Unlock Rallx Aware',
          cancelLabel: 'Use PIN',
          disableDeviceFallback: true,
        });
        if (cancelled) return;
        if (result.success) { unlock(); } else { setStatus('pin'); }
      } catch {
        if (!cancelled) setStatus('pin');
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // 30-second lockout countdown; Date-based so it survives re-renders
  useEffect(() => {
    if (status !== 'locked_out') return;
    const interval = setInterval(() => {
      const end = lockoutEndRef.current;
      if (end === null) return;
      const remaining = Math.ceil((end - Date.now()) / 1000);
      if (remaining <= 0) {
        clearInterval(interval);
        setStatus('pin');
        setAttempts(0);
        setPinValue('');
        setPinError(undefined);
      } else {
        setCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const handlePinChange = (v: string) => {
    setPinValue(v);
    if (pinError) setPinError(undefined);
  };

  const handlePinComplete = (entered: string) => {
    if (entered === lockInit.pin) {
      unlock();
    } else {
      const next = attempts + 1;
      setAttempts(next);
      setPinValue('');
      if (next >= 5) {
        lockoutEndRef.current = Date.now() + 30_000;
        setCountdown(30);
        setStatus('locked_out');
      } else {
        setPinError(
          `Incorrect PIN. ${5 - next} attempt${5 - next === 1 ? '' : 's'} remaining.`
        );
      }
    }
  };

  return (
    <>
      {children}
      {overlayMounted && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.overlay, hideOverlay ? overlayStyle : { opacity: 1 }]}>
          <View style={styles.content}>
            <Text style={styles.appName}>Rallx Aware</Text>

            {status === 'biometrics' && (
              <Text style={styles.subtitle}>Verifying biometrics…</Text>
            )}

            {status === 'locked_out' && (
              <Text style={[styles.subtitle, { color: theme.colors.error }]}>
                Too many attempts. Try again in {countdown}s.
              </Text>
            )}

            {status === 'pin' && (
              <PinPad
                value={pinValue}
                onChange={handlePinChange}
                onComplete={handlePinComplete}
                error={pinError}
              />
            )}

            {status === 'pin' && lockInit.isBiometricsEnabled && (
              <Pressable
                style={styles.bioBtn}
                onPress={() => setStatus('biometrics')}
                accessibilityRole="button"
                accessibilityLabel="Use biometric authentication"
              >
                <Text style={[styles.bioBtnTxt, { color: theme.accent }]}>
                  Use Fingerprint / Face
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  overlay: { backgroundColor: C.bg, zIndex: 9999 },
  content: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    gap: 28, paddingHorizontal: 24,
  },
  appName: { fontSize: 28, fontWeight: '800', color: C.onSurface, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: C.onVar, marginTop: -12, textAlign: 'center' },
  bioBtn: { paddingVertical: 8 },
  bioBtnTxt: { fontSize: 15, fontWeight: '600' },
});
