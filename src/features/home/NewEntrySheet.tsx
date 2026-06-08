import { ThemeColors } from "@/constants/theme";
import { CategoryChip } from "@/components/CategoryChip";
import { Icon } from "@/components/Icon";
import { ProdSlider } from "@/components/ProdSlider";
import { RatioEditor } from "@/components/RatioEditor";
import { Sheet } from "@/components/Sheet";
import type { Activity } from "@/data/mock-data";
import { getCatMap } from "@/data/mock-data";
import { useCategories } from "@/db/CategoryContext";
import { useEntryMutations } from "@/db/EntryContext";
import type { EntryWithActivities } from "@/db/entryRepository";
import { getByEntryTime } from "@/db/entryRepository";
import { usePreference } from "@/hooks/use-preference";
import { useTheme, useStyles } from "@/hooks/use-theme";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const CAT_LAYOUT_KEY = "new-activity-cat-layout";

function buildInitActs(
  existing: EntryWithActivities | undefined,
  defId: number | null,
): Activity[] {
  if (existing && existing.activities.length > 0) {
    return existing.activities.map((a) => ({
      cat: String(a.categoryId),
      ratio: a.ratio,
    }));
  }
  return defId !== null ? [{ cat: String(defId), ratio: 1 }] : [];
}

function buildInitProd(
  existing: EntryWithActivities | undefined,
  cats: { id: number; defaultProd?: number | null }[],
  defId: number | null,
): number {
  if (existing) return existing.productivity;
  const cat = cats.find((c) => c.id === defId);
  return cat?.defaultProd ?? 3;
}

interface Props {
  open: boolean;
  onClose: () => void;
  entryTime: string;
  slotLabel: string;
  existingEntry?: EntryWithActivities;
  onSaved: () => Promise<void>;
  entryTimes?: string[];
}

export function NewEntrySheet({
  open,
  onClose,
  entryTime,
  slotLabel,
  existingEntry,
  onSaved,
  entryTimes,
}: Props) {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats, defaultCatId } = useCategories();
  const { addEntry, updateEntry, removeEntry } = useEntryMutations();
  const { prefs, set } = usePreference([CAT_LAYOUT_KEY]);
  const isGrid = Boolean(prefs[CAT_LAYOUT_KEY] ?? false);

  const isEdit = !!existingEntry;
  const isBulk = (entryTimes?.length ?? 0) > 0;

  const [form, setForm] = useState({
    acts: [] as Activity[],
    prod: 3,
    note: "",
  });
  const acts = form.acts;
  const prod = form.prod;
  const note = form.note;
  const setActs = (acts: Activity[]) => setForm((f) => ({ ...f, acts }));
  const setProd = (prod: number) => setForm((f) => ({ ...f, prod }));
  const setNote = (note: string) => setForm((f) => ({ ...f, note }));
  const [saving, setSaving] = useState(false);

  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      const existing = isBulk ? undefined : existingEntry;
      setForm({
        acts: buildInitActs(existing, defaultCatId),
        prod: buildInitProd(existing, cats, defaultCatId),
        note: existing?.note ?? "",
      });
    }
  }

  const equalize = (list: Activity[]) =>
    list.map((a) => ({ ...a, ratio: 1 / list.length }));

  const toggleCat = (id: string) => {
    const idx = acts.findIndex((a) => a.cat === id);
    if (idx >= 0) {
      if (acts.length === 1) return;
      setActs(equalize(acts.filter((a) => a.cat !== id)));
    } else {
      setActs(equalize([...acts, { cat: id, ratio: 0 }]));
    }
  };

  const handleSave = async () => {
    if (acts.length === 0 || saving) return;
    setSaving(true);
    try {
      const activities = acts.map((a) => ({
        categoryId: parseInt(a.cat, 10),
        ratio: a.ratio,
      }));
      if (isBulk) {
        for (const time of entryTimes ?? []) {
          const clash = await getByEntryTime(time);
          if (clash) {
            await updateEntry(clash.id, {
              note,
              productivity: prod,
              activities,
            });
          } else {
            await addEntry({
              entryTime: time,
              note,
              productivity: prod,
              source: "manual",
              activities,
            });
          }
        }
      } else if (isEdit) {
        await updateEntry(existingEntry!.id, {
          note,
          productivity: prod,
          activities,
        });
      } else {
        const clash = await getByEntryTime(entryTime);
        if (clash) {
          await updateEntry(clash.id, { note, productivity: prod, activities });
        } else {
          await addEntry({
            entryTime,
            note,
            productivity: prod,
            source: "manual",
            activities,
          });
        }
      }
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert("Delete Entry", "Remove this entry permanently?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await removeEntry(existingEntry!.id);
          await onSaved();
          onClose();
        },
      },
    ]);
  };

  const catMap = getCatMap(cats);
  const multi = acts.length > 1;

  return (
    <Sheet open={open} onClose={onClose} maxH={680}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.logging, { color: theme.accent }]}>
              {isEdit ? "EDITING" : "LOGGING"}
            </Text>
            <Text style={styles.slot}>{slotLabel}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Activities</Text>
            <View style={styles.labelRight}>
              <Text style={styles.hint}>
                {multi
                  ? "Drag dividers to split"
                  : "Tap more than one to split"}
              </Text>
              <Pressable
                onPress={() => set(CAT_LAYOUT_KEY, !isGrid)}
                accessibilityLabel={
                  isGrid ? "Switch to scroll layout" : "Switch to grid layout"
                }
                style={[
                  styles.layoutToggle,
                  {
                    backgroundColor: theme.accentFaint,
                    borderColor: theme.accentBg,
                  },
                ]}
              >
                <Icon
                  name={isGrid ? "list" : "grid"}
                  size={15}
                  color={theme.accent}
                />
              </Pressable>
            </View>
          </View>
          {isGrid ? (
            <View style={styles.chipsGrid}>
              {cats.map((c) => (
                <CategoryChip
                  key={c.id}
                  catObj={c}
                  selected={acts.some((a) => a.cat === String(c.id))}
                  onPress={() => toggleCat(String(c.id))}
                />
              ))}
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chips}
              contentContainerStyle={{ gap: 9, paddingHorizontal: 20 }}
            >
              {cats.map((c) => (
                <CategoryChip
                  key={c.id}
                  catObj={c}
                  selected={acts.some((a) => a.cat === String(c.id))}
                  onPress={() => toggleCat(String(c.id))}
                />
              ))}
            </ScrollView>
          )}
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
              {prod}
              <Text style={styles.prodOf}> / 5</Text>
            </Text>
          </View>
          <ProdSlider value={prod} onChange={setProd} accent={theme.accent} />
        </View>

        <Text style={[styles.label, { marginTop: 18, marginBottom: 10 }]}>
          Note (optional)
        </Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          placeholder="What did you work on?"
          placeholderTextColor={theme.colors.onFaint}
          style={[styles.textInput, { borderColor: theme.colors.outline }]}
        />

        <Pressable
          onPress={handleSave}
          disabled={acts.length === 0 || saving}
          style={[
            styles.saveBtn,
            {
              backgroundColor:
                acts.length === 0 || saving ? theme.colors.surfaceHi : theme.accent,
            },
          ]}
        >
          <Text style={styles.saveTxt}>
            {saving
              ? "Saving…"
              : isBulk
                ? `Save to ${entryTimes!.length} Slot${entryTimes!.length === 1 ? "" : "s"}`
                : isEdit
                  ? "Update Entry"
                  : "Save Entry"}
          </Text>
        </Pressable>

        {isEdit && !isBulk && (
          <Pressable onPress={handleDelete} style={styles.deleteBtn}>
            <Icon name="trash" size={16} color="#F45B8B" />
            <Text style={[styles.deleteTxt, { color: theme.colors.error }]}>
              Delete entry
            </Text>
          </Pressable>
        )}
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  inner: { paddingHorizontal: 20, paddingBottom: 24 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  logging: { fontSize: 11.5, fontWeight: "700", letterSpacing: 0.5 },
  slot: { fontSize: 21, fontWeight: "800", color: C.onSurface, marginTop: 1 },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  section: { marginTop: 18 },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  label: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.onVar,
    letterSpacing: 0.2,
  },
  hint: { fontSize: 11.5, color: C.onFaint, fontWeight: "600" },
  labelRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  layoutToggle: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  chips: { marginHorizontal: -20 },
  prodNum: { fontSize: 15, fontWeight: "800" },
  prodOf: { fontSize: 13, color: C.onFaint, fontWeight: "600" },
  textInput: {
    backgroundColor: C.surfaceLow,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    color: C.onSurface,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  saveBtn: {
    marginTop: 18,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
  },
  saveTxt: { fontSize: 15.5, fontWeight: "700", color: "#fff" },
  deleteBtn: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  deleteTxt: { fontSize: 13.5, fontWeight: "600" },
});
