import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';

export type WeekStart = 'Monday' | 'Sunday';

interface Props {
  open: boolean;
  onClose: () => void;
  value: WeekStart;
  onSelect: (scheme: WeekStart) => void;
}

const OPTIONS: { id: WeekStart; label: string }[] = [
  { id: 'Monday', label: 'Monday' },
  { id: 'Sunday', label: 'Sunday' },
];

export function WeekStartSheet({ open, onClose, value, onSelect }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();

  const handleSelect = (id: WeekStart) => {
    onSelect(id);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Week starts on</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={{ marginTop: 14, gap: 9 }}>
          {OPTIONS.map((o) => {
            const selected = o.id === value;
            return (
              <Pressable key={o.id} onPress={() => handleSelect(o.id)}
                style={[cardStyle(theme), styles.row, selected && { borderColor: theme.accent, borderWidth: 1.5 }]}>
                <Text style={[styles.name, selected && { color: theme.accent }]}>{o.label}</Text>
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
