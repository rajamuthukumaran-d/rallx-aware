import { useEffect, useRef } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { CAT_PALETTE } from '@/data/mock-data';
import { C, cardStyle } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCategories } from '@/db/CategoryContext';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultCat: number | null;
  setDefaultCat: (id: number) => void;
}

export function CategoryManageSheet({ open, onClose, defaultCat, setDefaultCat }: Props) {
  const theme = useTheme();
  const { cats, addCat, updateCat, removeCat } = useCategories();

  const handleClose = () => {
    cats.filter((c) => !c.name.trim()).forEach((c) => removeCat(c.id));
    onClose();
  };

  const nameRefs = useRef<Record<number, TextInput | null>>({});
  const shouldFocusNew = useRef(false);

  useEffect(() => {
    if (!shouldFocusNew.current || cats.length === 0) return;
    shouldFocusNew.current = false;
    nameRefs.current[cats[cats.length - 1].id]?.focus();
  }, [cats]);

  const rename = (id: number, name: string) => updateCat(id, { name });

  const cycleColor = (id: number) => {
    const cur = cats.find((c) => c.id === id);
    if (!cur) return;
    const idx = CAT_PALETTE.indexOf(cur.color);
    const next = CAT_PALETTE[(idx + 1) % CAT_PALETTE.length];
    updateCat(id, { color: next });
  };

  const remove = (id: number) => {
    if (cats.length <= 1) return;
    removeCat(id);
    if (defaultCat === id) {
      const next = cats.find((c) => c.id !== id);
      if (next) setDefaultCat(next.id);
    }
  };

  const add = async () => {
    await addCat({
      icon: '✨',
      name: '',
      color: CAT_PALETTE[cats.length % CAT_PALETTE.length],
      defaultProd: 3,
    });
    shouldFocusNew.current = true;
  };

  return (
    <Sheet open={open} onClose={handleClose} maxH={700}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Categories</Text>
            <Text style={styles.sub}>Tap the dot to recolor · star sets the default</Text>
          </View>
          <Pressable onPress={handleClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>
        <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 9 }} showsVerticalScrollIndicator={false}>
          {cats.map((c) => {
            const isDefault = c.id === defaultCat;
            return (
              <View key={c.id} style={[cardStyle(theme), styles.catRow]}>
                <Pressable onPress={() => cycleColor(c.id)}
                  style={[styles.colorDot, { backgroundColor: c.color }]} />
                <TextInput
                  value={c.icon}
                  onChangeText={(v) => updateCat(c.id, { icon: v })}
                  style={styles.emojiInput}
                />
                <TextInput
                  ref={(r) => { nameRefs.current[c.id] = r; }}
                  value={c.name}
                  onChangeText={(v) => rename(c.id, v)}
                  onBlur={() => { if (!c.name.trim()) remove(c.id); }}
                  placeholder="Category name"
                  placeholderTextColor={C.onFaint}
                  style={styles.nameInput}
                />
                <Pressable onPress={() => setDefaultCat(c.id)}
                  style={[styles.iconBtn, { backgroundColor: isDefault ? theme.accent + '26' : 'transparent' }]}>
                  <Icon name="check" size={18} color={isDefault ? theme.accent : C.onFaint} />
                </Pressable>
                <Pressable onPress={() => remove(c.id)} style={styles.iconBtn}>
                  <Icon name="trash" size={18} color={C.onFaint} />
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
        <Pressable onPress={add} style={[styles.addBtn, { borderColor: C.outline }]}>
          <Icon name="plus" size={18} color={theme.accent} />
          <Text style={[styles.addTxt, { color: theme.accent }]}>Add category</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  title: { fontSize: 21, fontWeight: '800', color: C.onSurface },
  sub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  catRow: { padding: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  colorDot: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)' },
  emojiInput: { width: 28, textAlign: 'center', fontSize: 18, backgroundColor: 'transparent' },
  nameInput: { flex: 1, backgroundColor: 'transparent', color: C.onSurface, fontSize: 14.5, fontWeight: '600' },
  iconBtn: { width: 34, height: 34, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  addBtn: { marginTop: 14, paddingVertical: 13, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  addTxt: { fontSize: 14.5, fontWeight: '700' },
});
