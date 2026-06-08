import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle, ColorScheme , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

interface Props {
  open: boolean;
  onClose: () => void;
  value: ColorScheme;
  onSelect: (scheme: ColorScheme) => void;
}

const THEMES: { id: ColorScheme; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
  { id: 'black', label: 'Black' },
];

export function ThemeSheet({ open, onClose, value, onSelect }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();

  const handleSelect = (id: ColorScheme) => {
    onSelect(id);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Theme</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={{ marginTop: 14, gap: 9 }}>
          {THEMES.map((t) => {
            const selected = t.id === value;
            return (
              <Pressable key={t.id} onPress={() => handleSelect(t.id)}
                style={[cardStyle(theme), styles.row, selected && { borderColor: theme.accent, borderWidth: 1.5 }]}>
                <Text style={[styles.name, selected && { color: theme.accent }]}>{t.label}</Text>
                {selected && <Icon name="check" size={18} color={theme.accent} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  row: { padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { fontSize: 15, fontWeight: '600', color: C.onSurface },
});
