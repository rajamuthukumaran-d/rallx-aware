import { useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, InteractionManager } from 'react-native';
import { Sheet } from '@/components/Sheet';
import { Icon } from '@/components/Icon';
import { DeleteButton } from '@/components/DeleteButton';
import { CAT_PALETTE } from '@/data/mock-data';
import { cardStyle , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { useCategories } from '@/db/CategoryContext';
import type { Category } from '@/db/schema';
import { countActivities } from '@/db/categoryRepository';
import { MigrateCategoryDialog } from './MigrateCategoryDialog';

interface Props {
  open: boolean;
  onClose: () => void;
}

type Draft = { icon: string; name: string; color: string };

export function CategoryManageSheet({ open, onClose }: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats, addCat, updateCat, removeCat, migrateCat } = useCategories();

  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [pending, setPending] = useState<{ icon: string; name: string } | null>(null);
  const [migrateFrom, setMigrateFrom] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const pendingNameRef = useRef<TextInput | null>(null);
  const shouldFocusPending = useRef(false);

  const handleClose = () => {
    setDrafts({});
    setPending(null);
    setMigrateFrom(null);
    onClose();
  };

  const display = (c: Category) => drafts[c.id] ?? c;

  const setDraft = (id: number, update: Partial<Draft>) => {
    setDrafts((prev) => {
      const cat = cats.find((c) => c.id === id)!;
      const base = prev[id] ?? { icon: cat.icon, name: cat.name, color: cat.color };
      return { ...prev, [id]: { ...base, ...update } };
    });
  };

  const confirmEdit = async (id: number) => {
    const draft = drafts[id];
    if (!draft) return;
    await updateCat(id, { ...draft, name: draft.name.trim() });
    setDrafts((prev) => { const next = { ...prev }; delete next[id]; return next; });
  };

  const cycleColor = (id: number) => {
    const cur = display(cats.find((c) => c.id === id)!);
    const idx = CAT_PALETTE.indexOf(cur.color);
    setDraft(id, { color: CAT_PALETTE[(idx + 1) % CAT_PALETTE.length] });
  };

  const remove = async (id: number) => {
    if (cats.length <= 1) return;
    if (removing) return;
    setRemoving(true);
    try {
      const linked = await countActivities(id);
      if (linked === 0) {
        await removeCat(id);
        setDrafts((prev) => { const next = { ...prev }; delete next[id]; return next; });
      } else {
        setMigrateFrom(id);
      }
    } finally {
      setRemoving(false);
    }
  };

  const handleMigrateConfirm = async (targetId: number) => {
    if (migrateFrom === null) return;
    try {
      await migrateCat(migrateFrom, targetId);
      setDrafts((prev) => { const next = { ...prev }; delete next[migrateFrom]; return next; });
      setMigrateFrom(null);
    } catch {
      // keep dialog open so user can retry
    }
  };

  const confirmPending = async () => {
    if (!pending?.name.trim()) return;
    await addCat({
      icon: pending.icon,
      name: pending.name.trim(),
      color: CAT_PALETTE[cats.length % CAT_PALETTE.length],
      defaultRating: 3,
    });
    setPending(null);
  };

  const add = () => {
    shouldFocusPending.current = true;
    setPending({ icon: '✨', name: '' });
  };

  return (
    <>
      <Sheet open={open} onClose={handleClose} maxH={700}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 22 }}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Activities</Text>
              <Text style={styles.sub}>Tap the dot to cycle color</Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeBtn}>
              <Icon name="close" size={22} color={theme.colors.onVar} />
            </Pressable>
          </View>
          <ScrollView style={{ marginTop: 14 }} contentContainerStyle={{ gap: 9 }} showsVerticalScrollIndicator={false}>
            {cats.map((c) => {
              const d = display(c);
              const isDirty = !!drafts[c.id];
              return (
                <View key={c.id} style={[cardStyle(theme), styles.catRow]}>
                  <Pressable onPress={() => cycleColor(c.id)}
                    style={[styles.colorDot, { backgroundColor: d.color }]} />
                  <TextInput
                    value={d.icon}
                    onChangeText={(v) => setDraft(c.id, { icon: v })}
                    style={styles.emojiInput}
                  />
                  <TextInput
                    value={d.name}
                    onChangeText={(v) => setDraft(c.id, { name: v })}
                    onSubmitEditing={() => confirmEdit(c.id)}
                    placeholder="Activity name"
                    placeholderTextColor={theme.colors.onFaint}
                    style={styles.nameInput}
                  />
                  {isDirty && (
                    <Pressable onPress={() => confirmEdit(c.id)}
                      style={[styles.iconBtn, { backgroundColor: theme.accentFaint }]}>
                      <Icon name="check" size={18} color={theme.accent} />
                    </Pressable>
                  )}
                  <DeleteButton onDelete={() => void remove(c.id)} />
                </View>
              );
            })}

            {pending !== null && (
              <View style={[cardStyle(theme), styles.catRow]}>
                <View style={[styles.colorDot, { backgroundColor: CAT_PALETTE[cats.length % CAT_PALETTE.length] }]} />
                <TextInput
                  value={pending.icon}
                  onChangeText={(v) => setPending((p) => p ? { ...p, icon: v } : p)}
                  style={styles.emojiInput}
                />
                <TextInput
                  ref={(r) => {
                    pendingNameRef.current = r;
                    if (r && shouldFocusPending.current) {
                      shouldFocusPending.current = false;
                      InteractionManager.runAfterInteractions(() => r.focus());
                    }
                  }}
                  value={pending.name}
                  onChangeText={(v) => setPending((p) => p ? { ...p, name: v } : p)}
                  onSubmitEditing={confirmPending}
                  placeholder="Activity name"
                  placeholderTextColor={theme.colors.onFaint}
                  style={styles.nameInput}
                />
                <Pressable onPress={confirmPending}
                  style={[styles.iconBtn, { backgroundColor: pending.name.trim() ? theme.accentFaint : 'transparent' }]}>
                  <Icon name="check" size={18} color={pending.name.trim() ? theme.accent : theme.colors.onFaint} />
                </Pressable>
              </View>
            )}
          </ScrollView>
          <Pressable onPress={add} style={[styles.addBtn, { borderColor: theme.colors.outline }]}>
            <Icon name="plus" size={18} color={theme.accent} />
            <Text style={[styles.addTxt, { color: theme.accent }]}>Add activity</Text>
          </Pressable>
        </View>
      </Sheet>
      {/* Sibling to Sheet — absoluteFill covers SettingsScreen's full-screen container */}
      {migrateFrom !== null && (
        <MigrateCategoryDialog
          categoryToDelete={cats.find((c) => c.id === migrateFrom)!}
          otherCats={cats.filter((c) => c.id !== migrateFrom)}
          onConfirm={handleMigrateConfirm}
          onCancel={() => setMigrateFrom(null)}
        />
      )}
    </>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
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
