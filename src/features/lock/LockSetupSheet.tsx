import { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { Toggle } from '@/components/Toggle';
import { PinPad } from './PinPad';
import { useLock } from '@/hooks/use-lock';
import { ThemeColors, cardStyle } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

type Step = 'enter' | 'confirm' | 'bio' | 'verify';

interface Props { open: boolean; onClose: () => void; }

export function LockSetupSheet({ open, onClose }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { isEnabled, pin, setPin, setEnabled, setBiometrics, clearAll } = useLock();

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

  // Reset form state when the sheet re-opens (render-phase update — React discards and immediately retries)
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      setForm({ step: isEnabled ? 'verify' : 'enter', pinValue: '', firstPin: '', enableBio: false, error: undefined });
    }
  }

  // Check biometrics hardware when the sheet opens (external system sync — correct use of effect)
  useEffect(() => {
    if (!open) return;
    (async () => {
      const has = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setDeviceHasBio(has && enrolled);
    })();
  }, [open]);

  const handlePinChange = (v: string) => {
    setForm(f => ({ ...f, pinValue: v, ...(f.error ? { error: undefined } : {}) }));
  };

  const handlePinComplete = (entered: string) => {
    if (step === 'verify') {
      if (entered === pinRef.current) {
        clearAll();
        onClose();
      } else {
        setForm(f => ({ ...f, pinValue: '', error: 'Incorrect PIN.' }));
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
    verify: 'Disable App Lock',
  };
  const SUBTITLES: Record<Step, string> = {
    enter: 'Choose a 4-digit PIN to lock the app.',
    confirm: 'Re-enter your PIN to confirm.',
    bio: 'Optionally enable fingerprint or face unlock.',
    verify: 'Enter your current PIN to disable app lock.',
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

        {step !== 'bio' && (
          <View style={styles.padWrap}>
            <PinPad
              value={pinValue}
              onChange={handlePinChange}
              onComplete={handlePinComplete}
              error={error}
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
