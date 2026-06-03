/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { CategoryChip } from '@/components/CategoryChip';
import { RatioEditor } from '@/components/RatioEditor';
import { ProdSlider } from '@/components/ProdSlider';
import { Icon } from '@/components/Icon';
import { Activity, getCatMap } from '@/data/mock-data';
import { useCategories } from '@/db/CategoryContext';
import { C } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  open: boolean;
  onClose: () => void;
  slot: string;
}

export function NewEntrySheet({ open, onClose, slot }: Props) {
  const theme = useTheme();
  const { cats } = useCategories();
  const defaultCatId = cats[0] ? String(cats[0].id) : '';
  const equalize = (list: Activity[]) => list.map((a) => ({ ...a, ratio: 1 / list.length }));

  const [acts, setActs] = useState<Activity[]>(
    defaultCatId ? [{ cat: defaultCatId, ratio: 1 }] : []
  );
  const [prod, setProd] = useState(4);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setActs(defaultCatId ? [{ cat: defaultCatId, ratio: 1 }] : []);
      setProd(4);
      setNote('');
    }
  }, [open, defaultCatId]);

  const toggleCat = (id: string) => {
    const idx = acts.findIndex((a) => a.cat === id);
    if (idx >= 0) {
      if (acts.length === 1) return;
      setActs(equalize(acts.filter((a) => a.cat !== id)));
    } else {
      setActs(equalize([...acts, { cat: id, ratio: 0 }]));
    }
  };

  const catMap = getCatMap(cats);
  const multi = acts.length > 1;

  return (
    <Sheet open={open} onClose={onClose} maxH={680}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.logging, { color: theme.accent }]}>LOGGING</Text>
            <Text style={styles.slot}>{slot}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={C.onVar} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Activities</Text>
            <Text style={styles.hint}>{multi ? 'Drag dividers to split' : 'Tap more than one to split'}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}
            contentContainerStyle={{ gap: 9, paddingHorizontal: 20 }}>
            {cats.map((c) => (
              <CategoryChip key={c.id} catObj={c}
                selected={acts.some((a) => a.cat === String(c.id))}
                onPress={() => toggleCat(String(c.id))} />
            ))}
          </ScrollView>
          {multi && (
            <View style={{ marginTop: 16 }}>
              <RatioEditor acts={acts} cats={catMap} onChange={setActs} />
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Productivity</Text>
            <Text style={[styles.prodNum, { color: theme.accent }]}>
              {prod}<Text style={styles.prodOf}> / 5</Text>
            </Text>
          </View>
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
        </View>

        <Text style={[styles.label, { marginTop: 18, marginBottom: 10 }]}>Note (optional)</Text>
        <TextInput
          value={note} onChangeText={setNote} multiline numberOfLines={3}
          placeholder="What did you work on?" placeholderTextColor={C.onFaint}
          style={[styles.textInput, { borderColor: C.outline }]}
        />

        <Pressable onPress={onClose}
          style={[styles.saveBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.saveTxt}>Save Entry</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  logging: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.5 },
  slot: { fontSize: 21, fontWeight: '800', color: C.onSurface, marginTop: 1 },
  closeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  section: { marginTop: 18 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  label: { fontSize: 12.5, fontWeight: '700', color: C.onVar, letterSpacing: 0.2 },
  hint: { fontSize: 11.5, color: C.onFaint, fontWeight: '600' },
  chips: { marginHorizontal: -20 },
  prodNum: { fontSize: 15, fontWeight: '800' },
  prodOf: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
  textInput: { backgroundColor: C.surfaceLow, borderWidth: 1, borderRadius: 16,
    padding: 13, color: C.onSurface, fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  saveBtn: { marginTop: 18, paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveTxt: { fontSize: 15.5, fontWeight: '700', color: '#fff' },
});
