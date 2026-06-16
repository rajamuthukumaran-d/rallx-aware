import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useStyles } from '@/hooks/use-theme';
import { ThemeColors } from '@/constants/theme';

interface PinPadProps {
  value: string;
  onChange: (v: string) => void;
  onComplete: (pin: string) => void;
  disabled?: boolean;
  error?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export function PinPad({ value, onChange, onComplete, disabled, error }: PinPadProps) {
  const styles = useStyles(createStyles);

  const handleKey = (key: string) => {
    if (disabled || key === '') return;
    if (key === '⌫') {
      if (value.length > 0) onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= 4) return;
    const next = value + key;
    onChange(next);
    if (next.length === 4) onComplete(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, i < value.length && styles.dotFilled]} />
        ))}
      </View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <View style={styles.errorPlaceholder} />
      )}
      <View style={styles.grid}>
        {KEYS.map((key, idx) => (
          <Pressable
            key={idx}
            style={({ pressed }) => [
              styles.key,
              key === '' && styles.keyInvisible,
              pressed && key !== '' && styles.keyPressed,
              (disabled || value.length === 4) && styles.keyDisabled,
            ]}
            onPress={() => handleKey(key)}
            disabled={key === ''}
            accessibilityRole={key === '' ? undefined : 'button'}
            accessibilityLabel={key === '⌫' ? 'Delete' : key === '' ? undefined : key}
          >
            <Text style={[styles.keyLabel, key === '⌫' && styles.keyBackspace]} allowFontScaling={false}>
              {key}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { alignItems: 'center', gap: 20 },
  dots: { flexDirection: 'row', gap: 18 },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: C.outline,
  },
  dotFilled: { backgroundColor: C.onSurface, borderColor: C.onSurface },
  error: { fontSize: 13, color: C.error, textAlign: 'center' },
  errorPlaceholder: { height: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: 252 },
  key: { width: 84, height: 70, alignItems: 'center', justifyContent: 'center' },
  keyInvisible: { opacity: 0 },
  keyPressed: { backgroundColor: C.surfaceHi, borderRadius: 12 },
  keyDisabled: { opacity: 0.45 },
  keyLabel: { fontSize: 26, fontWeight: '400', color: C.onSurface },
  keyBackspace: { fontSize: 22 },
});
