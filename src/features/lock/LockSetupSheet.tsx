import { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { Toggle } from '@/components/Toggle';
import { PinPad } from './PinPad';
import { useLock, readLockState } from '@/hooks/use-lock';
import { ThemeColors, cardStyle } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

type Step = 'enter' | 'confirm' | 'bio' | 'verify' | 'manage' | 'change_enter' | 'change_confirm';

interface Props { open: boolean; onClose: () => void; }

export function LockSetupSheet({ open, onClose }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { isBiometricsEnabled, pin, setPin, setEnabled, setBiometrics, clearAll } = useLock();

  const pinRef = useRef(pin);
  useEffect(() => { pinRef.current = pin; });

  const [form, setForm] = useState({
    step: 'enter' as Step,
    pinValue: '',
    firstPin: '',
    enableBio: false,
    error: undefined as string | undefined,
  });
  const { step, pinValue, firstPin, enableBio, error } = form;
  const [deviceHasBio, setDeviceHasBio] = useState(false);
  const verifyAttemptsRef = useRef(0);
  const [verifyLockoutEnd, setVerifyLockoutEnd] = useState<number | null>(null);
  const [verifyCountdown, setVerifyCountdown] = useState(30);

  // Reset form state when the sheet re-opens (render-phase update — React discards and immediately retries)
  // Read lock state directly from MMKV so the step is correct even if the reactive `isEnabled` hasn't settled yet.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      const { isEnabled: currentIsEnabled } = readLockState();
      setForm({ step: currentIsEnabled ? 'verify' : 'enter', pinValue: '', firstPin: '', enableBio: false, error: undefined });
      setVerifyLockoutEnd(null);
    }
  }

  // Reset verify attempt counter when the sheet opens (ref mutation must happen in an effect, not during render)
  useEffect(() => {
    if (!open) return;
    verifyAttemptsRef.current = 0;
  }, [open]);

  // Check biometrics hardware when the sheet opens (external system sync — correct use of effect)
  useEffect(() => {
    if (!open) return;
    (async () => {
      const has = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setDeviceHasBio(has && enrolled);
    })();
  }, [open]);

  // 30-second lockout after 5 wrong verify attempts (mirrors LockGate's lockout policy)
  useEffect(() => {
    if (!verifyLockoutEnd) return;
    const interval = setInterval(() => {
      const remaining = Math.ceil((verifyLockoutEnd - Date.now()) / 1000);
      if (remaining <= 0) {
        clearInterval(interval);
        setVerifyLockoutEnd(null);
        verifyAttemptsRef.current = 0;
        setForm(f => ({ ...f, pinValue: '', error: undefined }));
      } else {
        setVerifyCountdown(remaining);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [verifyLockoutEnd]);

  const handlePinChange = (v: string) => {
    setForm(f => ({ ...f, pinValue: v, ...(f.error ? { error: undefined } : {}) }));
  };

  const handlePinComplete = (entered: string) => {
    if (step === 'verify') {
      if (entered === pinRef.current) {
        setForm(f => ({ ...f, step: 'manage', pinValue: '', firstPin: '', error: undefined }));
      } else {
        const next = verifyAttemptsRef.current + 1;
        verifyAttemptsRef.current = next;
        if (next >= 5) {
          setVerifyLockoutEnd(Date.now() + 30_000);
          setVerifyCountdown(30);
          setForm(f => ({ ...f, pinValue: '', error: undefined }));
        } else {
          setForm(f => ({ ...f, pinValue: '', error: `Incorrect PIN. ${5 - next} attempt${5 - next === 1 ? '' : 's'} remaining.` }));
        }
      }
      return;
    }

    if (step === 'enter') {
      setForm(f => ({ ...f, firstPin: entered, pinValue: '', step: 'confirm' }));
      return;
    }

    if (step === 'confirm') {
      if (entered !== firstPin) {
        setForm(f => ({ ...f, pinValue: '', firstPin: '', step: 'enter', error: "PINs don't match. Try again." }));
        return;
      }
      if (deviceHasBio) {
        setForm(f => ({ ...f, pinValue: '', step: 'bio' }));
      } else {
        setPin(entered);
        setBiometrics(false);
        setEnabled(true);
        onClose();
      }
      return;
    }

    if (step === 'change_enter') {
      setForm(f => ({ ...f, firstPin: entered, pinValue: '', step: 'change_confirm' }));
      return;
    }

    if (step === 'change_confirm') {
      if (entered !== firstPin) {
        setForm(f => ({ ...f, pinValue: '', firstPin: '', step: 'change_enter', error: "PINs don't match. Try again." }));
        return;
      }
      setForm(f => ({ ...f, pinValue: '', firstPin: '', error: undefined }));
      setPin(entered);
      onClose();
    }
  };

  const handleEnableLock = () => {
    setPin(firstPin);
    setBiometrics(enableBio);
    setEnabled(true);
    setForm(f => ({ ...f, firstPin: '' }));
    onClose();
  };

  const TITLES: Record<Step, string> = {
    enter: 'Set PIN',
    confirm: 'Confirm PIN',
    bio: 'Biometric Unlock',
    verify: 'Manage App Lock',
    manage: 'App Lock',
    change_enter: 'Change PIN',
    change_confirm: 'Change PIN',
  };
  const SUBTITLES: Record<Step, string> = {
    enter: 'Choose a 4-digit PIN to lock the app.',
    confirm: 'Re-enter your PIN to confirm.',
    bio: 'Optionally enable fingerprint or face unlock.',
    verify: 'Enter your PIN to continue.',
    manage: 'Manage your PIN and biometric settings.',
    change_enter: 'Enter a new 4-digit PIN.',
    change_confirm: 'Re-enter your new PIN to confirm.',
  };

  return (
    <Sheet open={open} onClose={onClose} maxH={640}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{TITLES[step]}</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>
        <Text style={styles.subtitle}>{SUBTITLES[step]}</Text>

        {step !== 'bio' && step !== 'manage' && (
          <View style={styles.padWrap}>
            <PinPad
              value={pinValue}
              onChange={handlePinChange}
              onComplete={handlePinComplete}
              disabled={!!verifyLockoutEnd}
              error={verifyLockoutEnd ? `Too many attempts. Try again in ${verifyCountdown}s.` : error}
            />
          </View>
        )}

        {step === 'bio' && (
          <View style={styles.bioSection}>
            <View style={[cardStyle(theme), styles.bioRow]}>
              <Text style={styles.bioLabel}>Use fingerprint / face</Text>
              <Toggle
                on={enableBio}
                accent={theme.accent}
                onPress={() => setForm(f => ({ ...f, enableBio: !f.enableBio }))}
              />
            </View>
            <Text style={styles.bioHint}>
              {"If you forget your PIN, you'll need to reinstall the app to regain access."}
            </Text>
            <Pressable
              style={[styles.enableBtn, { backgroundColor: theme.accent }]}
              onPress={handleEnableLock}
              accessibilityRole="button"
              accessibilityLabel="Enable Lock"
            >
              <Text style={styles.enableBtnTxt}>Enable Lock</Text>
            </Pressable>
          </View>
        )}

        {step === 'manage' && (
          <View style={styles.bioSection}>
            {deviceHasBio && (
              <View style={[cardStyle(theme), styles.bioRow]}>
                <Text style={styles.bioLabel}>Fingerprint / Face</Text>
                <Toggle
                  on={isBiometricsEnabled}
                  accent={theme.accent}
                  onPress={() => setBiometrics(!isBiometricsEnabled)}
                />
              </View>
            )}
            <Pressable
              style={[cardStyle(theme), styles.bioRow]}
              onPress={() => setForm(f => ({ ...f, step: 'change_enter', pinValue: '', firstPin: '', error: undefined }))}
              accessibilityRole="button"
              accessibilityLabel="Change PIN"
            >
              <Text style={styles.bioLabel}>Change PIN</Text>
              <Icon name="chevR" size={20} color={theme.colors.onFaint} />
            </Pressable>
            <Text style={styles.bioHint}>
              {"If you forget your PIN, you'll need to reinstall the app to regain access."}
            </Text>
            <Pressable
              style={[styles.enableBtn, { backgroundColor: theme.colors.error }]}
              onPress={() => { clearAll(); onClose(); }}
              accessibilityRole="button"
              accessibilityLabel="Disable App Lock"
            >
              <Text style={styles.enableBtnTxt}>Disable App Lock</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { paddingHorizontal: 20, paddingBottom: 32 },
  header: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 4,
  },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: {
    width: 40, height: 40,
    alignItems: 'center', justifyContent: 'center', marginRight: -10,
  },
  subtitle: { fontSize: 14, color: C.onVar, marginBottom: 20 },
  padWrap: { alignItems: 'center', paddingTop: 8, paddingBottom: 16 },
  bioSection: { gap: 16, paddingTop: 8 },
  bioRow: {
    padding: 16, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  bioLabel: { fontSize: 15, fontWeight: '600', color: C.onSurface },
  bioHint: { fontSize: 12.5, color: C.onVar, lineHeight: 18 },
  enableBtn: {
    paddingVertical: 14, borderRadius: 14,
    alignItems: 'center', marginTop: 4,
  },
  enableBtnTxt: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
