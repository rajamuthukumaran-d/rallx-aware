import { useState } from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import type { Category } from '@/db/schema';

const DOT_BORDER = 'rgba(255,255,255,0.12)' as const;

interface Props {
  categoryToDelete: Category;
  otherCats: Category[];
  onConfirm: (targetId: number) => void;
  onCancel: () => void;
}

export function MigrateCategoryDialog({ categoryToDelete, otherCats, onConfirm, onCancel }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const canConfirm = selectedId !== null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onCancel}>
      <Pressable style={[StyleSheet.absoluteFill, styles.overlay]} onPress={onCancel}>
      <Pressable onPress={() => {}} style={styles.dialog}>
        <View style={styles.headerRow}>
          <View style={[styles.catDot, { backgroundColor: categoryToDelete.color }]}>
            <Text style={styles.catIcon}>{categoryToDelete.icon}</Text>
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.colors.red }]}>
              Delete &quot;{categoryToDelete.name}&quot;?
            </Text>
            <Text style={styles.subtitle}>
              Entries linked — migrate to another category
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <ScrollView style={styles.list} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {otherCats.map((cat) => {
            const selected = cat.id === selectedId;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedId(cat.id)}
                style={[
                  styles.catRow,
                  selected
                    ? { backgroundColor: theme.accentFaint, borderColor: theme.accentBg }
                    : styles.catRowIdle,
                ]}
              >
                <View style={[styles.dot, { backgroundColor: cat.color }]} />
                <Text style={[styles.catName, { color: selected ? theme.colors.onSurface : theme.colors.onVar }]}>
                  {cat.icon}  {cat.name}
                </Text>
                {selected && (
                  <View style={[styles.check, { backgroundColor: theme.accent }]}>
                    <Text style={styles.checkMark}>✓</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.buttons}>
          <Pressable onPress={onCancel} style={styles.cancelBtn}>
            <Text style={[styles.cancelTxt, { color: theme.colors.onVar }]}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={() => { if (canConfirm) onConfirm(selectedId!); }}
            style={[styles.confirmBtn, { backgroundColor: theme.colors.red, opacity: canConfirm ? 1 : 0.4 }]}
          >
            <Text style={styles.confirmTxt}>Delete & Migrate</Text>
          </Pressable>
        </View>
      </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  overlay: {
    backgroundColor: C.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialog: {
    width: '84%',
    backgroundColor: C.surface,
    borderRadius: 22,
    padding: 18,
    paddingBottom: 16,
    borderWidth: 1,
    borderColor: C.outline,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catDot: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: DOT_BORDER,
  },
  catIcon: { fontSize: 17 },
  headerText: { flex: 1 },
  title: { fontSize: 13, fontWeight: '800' },
  subtitle: { fontSize: 10.5, color: C.onFaint, marginTop: 1 },
  divider: { height: 1, backgroundColor: C.outlineDim, marginVertical: 11 },
  list: { maxHeight: 200 },
  listContent: { gap: 6 },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  catRowIdle: { backgroundColor: C.surfaceCon, borderColor: C.outlineDim },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: DOT_BORDER,
  },
  catName: { flex: 1, fontSize: 13, fontWeight: '600' },
  check: {
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 10, color: '#fff', fontWeight: '800' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    backgroundColor: C.surfaceCon,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.outline,
  },
  cancelTxt: { fontSize: 13, fontWeight: '600' },
  confirmBtn: { flex: 2, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  confirmTxt: { fontSize: 13, fontWeight: '700', color: '#fff' },
});
