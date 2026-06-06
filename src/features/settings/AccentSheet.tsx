import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { C, ACCENTS } from '@/constants/theme';

interface Props {
  open: boolean;
  onClose: () => void;
  value: string;
  onSelect: (accent: string) => void;
}

export function AccentSheet({ open, onClose, value, onSelect }: Props) {
  const handleSelect = (accent: string) => {
    onSelect(accent);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Accent Color</Text>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        <View style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {ACCENTS.map((acc) => {
            const selected = acc === value;
            return (
              <Pressable key={acc} onPress={() => handleSelect(acc)}
                style={[
                  styles.colorBtn,
                  { backgroundColor: acc },
                  selected && { borderWidth: 3, borderColor: C.onSurface }
                ]}>
                {selected && <Icon name="check" size={22} color="#fff" strokeWidth={3} />}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  colorBtn: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
