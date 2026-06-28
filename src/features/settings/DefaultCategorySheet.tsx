import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { cardStyle , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { useCategories } from '@/db/CategoryContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function DefaultCategorySheet({ open, onClose }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats, defaultCatId, setDefault, clearDefault } = useCategories();

  const handleSelect = (id: number) => {
    if (defaultCatId === id) clearDefault();
    else setDefault(id);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} maxH={560}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Default Activity</Text>
            <Text style={styles.sub}>Pre-selected when logging a new entry</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        {defaultCatId !== null && (
          <Pressable onPress={() => { clearDefault(); onClose(); }}
            style={styles.clearBtn}>
            <Icon name="close" size={15} color={theme.colors.onVar} />
            <Text style={styles.clearTxt}>Clear default</Text>
          </Pressable>
        )}

        <View style={{ marginTop: 14, gap: 9 }}>
          {cats.map((c) => {
            const selected = c.id === defaultCatId;
            return (
              <Pressable key={c.id} onPress={() => handleSelect(c.id)}
                style={[cardStyle(theme), styles.row, selected && { borderColor: theme.accent, borderWidth: 1.5 }]}>
                <Text style={styles.icon}>{c.icon}</Text>
                <View style={[styles.colorDot, { backgroundColor: c.color }]} />
                <Text style={[styles.name, selected && { color: theme.accent }]}>{c.name}</Text>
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
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  sub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  row: { padding: 13, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { fontSize: 18 },
  colorDot: { width: 10, height: 10, borderRadius: 999 },
  name: { flex: 1, fontSize: 14.5, fontWeight: '600', color: C.onSurface },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, alignSelf: 'flex-start', padding: 6 },
  clearTxt: { fontSize: 13, fontWeight: '600', color: C.onVar },
});
