import { Donut } from "@/components/Donut";
import { Sheet } from "@/components/Sheet";
import { CategoryDetailSheet } from "./CategoryDetailSheet";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { BottomTabInset, cardStyle, Theme , ThemeColors } from "@/constants/theme";
import { getCatMap } from "@/data/mock-data";
import { useCategories } from "@/db/CategoryContext";
import { useStats } from "@/hooks/use-stats";
import { useTheme, useStyles } from "@/hooks/use-theme";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { storage } from "@/storage";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type SortState = {
  col: 'category' | 'hours' | 'pct' | 'avg' | null;
  dir: 'asc' | 'desc';
};

type FilterState = {
  minHours: string;
  maxHours: string;
  minAvg: string;
  maxAvg: string;
  cats: string[];
};

const EMPTY_FILTER: FilterState = {
  minHours: '', maxHours: '',
  minAvg: '',  maxAvg: '',
  cats: [],
};

export function StatsScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = useMemo(() => getCatMap(cats), [cats]);
  const [range, setRange] = useState<"today" | "week" | "month">("week");
  const [sort, setSort] = useState<SortState>(() => {
    const raw = storage.getString('stats-sort-state');
    if (!raw) return { col: null, dir: 'asc' };
    try { return JSON.parse(raw) as SortState; } catch { return { col: null, dir: 'asc' }; }
  });
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  const handleSortPress = useCallback((col: SortState['col']) => {
    setSort(prev => {
      let next: SortState;
      if (prev.col === col) {
        next = prev.dir === 'asc'
          ? { col, dir: 'desc' }
          : { col: null, dir: 'asc' };
      } else {
        next = { col, dir: 'asc' };
      }
      storage.set('stats-sort-state', JSON.stringify(next));
      return next;
    });
  }, []);

  const {
    donutData,
    tableData,
    totalHours,
    avgProd,
    prevAvgProd,
    topCat,
    loading,
  } = useStats(range);

  const delta = prevAvgProd !== null ? avgProd - prevAvgProd : null;
  const topCatEntry = topCat ? CAT[String(topCat.categoryId)] : null;

  const hasActiveFilter =
    (filter.minHours !== '' && !isNaN(parseFloat(filter.minHours))) ||
    (filter.maxHours !== '' && !isNaN(parseFloat(filter.maxHours))) ||
    (filter.minAvg !== '' && !isNaN(parseFloat(filter.minAvg))) ||
    (filter.maxAvg !== '' && !isNaN(parseFloat(filter.maxAvg))) ||
    filter.cats.length > 0;

  const displayData = useMemo(() => {
    let result = [...tableData];

    if (filter.cats.length > 0) {
      result = result.filter(row => filter.cats.includes(row.cat));
    }
    const minH = filter.minHours !== '' ? parseFloat(filter.minHours) : NaN;
    const maxH = filter.maxHours !== '' ? parseFloat(filter.maxHours) : NaN;
    const minA = filter.minAvg   !== '' ? parseFloat(filter.minAvg)   : NaN;
    const maxA = filter.maxAvg   !== '' ? parseFloat(filter.maxAvg)   : NaN;
    if (!isNaN(minH)) result = result.filter(row => row.hours >= minH);
    if (!isNaN(maxH)) result = result.filter(row => row.hours <= maxH);
    if (!isNaN(minA)) result = result.filter(row => row.avg >= minA);
    if (!isNaN(maxA)) result = result.filter(row => row.avg <= maxA);

    if (sort.col !== null) {
      result = [...result].sort((a, b) => {
        let av: number | string = 0;
        let bv: number | string = 0;
        switch (sort.col) {
          case 'category':
            av = CAT[a.cat]?.name ?? '';
            bv = CAT[b.cat]?.name ?? '';
            break;
          case 'hours': av = a.hours; bv = b.hours; break;
          case 'pct':
            av = totalHours > 0 ? a.hours / totalHours : 0;
            bv = totalHours > 0 ? b.hours / totalHours : 0;
            break;
          case 'avg': av = a.avg; bv = b.avg; break;
        }
        if (typeof av === 'string') {
          return sort.dir === 'asc'
            ? av.localeCompare(bv as string)
            : (bv as string).localeCompare(av);
        }
        return sort.dir === 'asc' ? av - (bv as number) : (bv as number) - av;
      });
    }

    return result;
  }, [tableData, filter, sort, CAT, totalHours]);

  return (
    <View style={styles.container}>
      <Header title="Stats" subtitle="Insights" />
      <ScrollView
        stickyHeaderIndices={[0]}
        contentContainerStyle={{
          paddingBottom: BottomTabInset + 40,
        }}
      >
        <View style={styles.stickyHeader}>
          <View style={styles.toggle}>
            {(["today", "week", "month"] as const).map((k) => {
              const labels = {
                today: "Today",
                week: "This Week",
                month: "This Month",
              };
              const on = range === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setRange(k)}
                  style={[
                    styles.toggleBtn,
                    {
                      backgroundColor: on ? theme.accent : "transparent",
                      flex: 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.toggleTxt, { color: on ? "#fff" : theme.colors.onVar }]}
                  >
                    {labels[k]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.scrollContent}>
          {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : donutData.length === 0 ? (
          <View style={[cardStyle(theme), styles.emptyCard]}>
            <Text style={styles.emptyIcon}>📭</Text>
            <Text style={styles.emptyText}>No entries yet for this period</Text>
          </View>
        ) : (
          <>
            <View style={[cardStyle(theme), styles.donutCard]}>
              <View style={{ position: "relative" }}>
                <Donut data={donutData} cats={CAT} />
                <View style={styles.donutCenter}>
                  <Text style={styles.totalHours}>
                    {totalHours.toFixed(0)}h
                  </Text>
                  <Text style={styles.tracked}>tracked</Text>
                </View>
              </View>
              <ScrollView
                style={styles.legend}
                contentContainerStyle={styles.legendContent}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={false}
              >
                {donutData.map((d) => (
                  <View key={d.cat} style={styles.legendRow}>
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: CAT[d.cat]?.color ?? "#666" },
                      ]}
                    />
                    <Text style={styles.legendLabel} numberOfLines={1}>
                      {CAT[d.cat]?.icon ?? "❓"}{" "}
                      {CAT[d.cat]?.name ?? "Deleted Category"}
                    </Text>
                    <Text style={styles.legendPct}>
                      {totalHours > 0
                        ? Math.round((d.hours / totalHours) * 100)
                        : 0}
                      %
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            <View style={styles.summaryRow}>
              <View style={[cardStyle(theme), styles.summaryCard]}>
                <Text style={styles.summaryTitle}>Avg. Productivity</Text>
                <View style={styles.summaryVal}>
                  <Text style={styles.bigNum}>{avgProd.toFixed(1)}</Text>
                  {delta !== null && (
                    <View style={styles.delta}>
                      <Icon
                        name={delta >= 0 ? "chevU" : "chevD"}
                        size={14}
                        color={delta >= 0 ? theme.colors.green : theme.colors.red}
                      />
                      <Text
                        style={[
                          styles.deltaNum,
                          { color: delta >= 0 ? theme.colors.green : theme.colors.red },
                        ]}
                      >
                        {Math.abs(delta).toFixed(1)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <Pressable
                style={({ pressed }) => [cardStyle(theme), styles.summaryCard, pressed && { opacity: 0.7 }]}
                onPress={() => topCat && setSelectedCatId(String(topCat.categoryId))}
              >
                <Text style={styles.summaryTitle}>Top Category</Text>
                <View style={styles.topCat}>
                  {topCatEntry ? (
                    <>
                      <Text style={{ fontSize: 20 }}>{topCatEntry.icon}</Text>
                      <Text style={styles.topCatName}>{topCatEntry.name}</Text>
                    </>
                  ) : (
                    <Text style={styles.topCatName}>—</Text>
                  )}
                </View>
              </Pressable>
            </View>

            <View style={[cardStyle(theme), { overflow: "hidden" }]}>
              <View style={styles.tableHeader}>
                {(
                  [
                    { col: 'category' as const, label: 'Category', flex: 1.6, right: false },
                    { col: 'hours'    as const, label: 'Hours',    flex: 0.8, right: true  },
                    { col: 'pct'      as const, label: '%',         flex: 0.8, right: true  },
                    { col: 'avg'      as const, label: 'Avg.',      flex: 0.8, right: true  },
                  ] as const
                ).map(({ col, label, flex, right }) => {
                  const active = sort.col === col;
                  return (
                    <View
                      key={col}
                      style={[
                        styles.tableHeadCell,
                        { flex },
                        right && { justifyContent: 'flex-end' },
                      ]}
                    >
                      <Pressable
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}
                        onPress={() => handleSortPress(col)}
                      >
                        {right && active && (
                          <Icon
                            name={sort.dir === 'asc' ? 'chevU' : 'chevD'}
                            size={11}
                            color={theme.accent}
                          />
                        )}
                        <Text
                          style={[
                            styles.tableHead,
                            active && { color: theme.accent },
                          ]}
                        >
                          {label}
                        </Text>
                        {!right && active && (
                          <Icon
                            name={sort.dir === 'asc' ? 'chevU' : 'chevD'}
                            size={11}
                            color={theme.accent}
                          />
                        )}
                      </Pressable>
                      {col === 'category' && (
                        <Pressable
                          style={styles.filterBtn}
                          onPress={() => setFilterOpen(true)}
                          hitSlop={8}
                        >
                          <Icon
                            name="filter"
                            size={14}
                            color={hasActiveFilter ? theme.accent : theme.colors.onVar}
                          />
                          {hasActiveFilter && (
                            <View style={[styles.filterBadge, { backgroundColor: theme.accent }]} />
                          )}
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
              {displayData.map((d, i) => (
                <Pressable
                  key={d.cat}
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor:
                        i % 2 ? "transparent" : "rgba(255,255,255,0.025)",
                    },
                  ]}
                  onPress={() => setSelectedCatId(d.cat)}
                >
                  <View style={styles.catCell}>
                    <View
                      style={[
                        styles.catDot,
                        { backgroundColor: CAT[d.cat]?.color ?? "#666" },
                      ]}
                    />
                    <Text style={styles.catName} numberOfLines={1}>
                      {CAT[d.cat]?.name ?? "Deleted Category"}
                    </Text>
                  </View>
                  <Text style={styles.tableNum}>{d.hours.toFixed(1)}</Text>
                  <Text style={styles.tableNum}>
                    {totalHours > 0
                      ? Math.round((d.hours / totalHours) * 100)
                      : 0}
                  </Text>
                  <Text
                    style={[
                      styles.tableNum,
                      { fontWeight: "700", color: d.avg > 3 ? theme.colors.green : theme.colors.red },
                    ]}
                  >
                    {d.avg.toFixed(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
        </View>
      </ScrollView>
      <CategoryDetailSheet
        open={selectedCatId !== null}
        onClose={() => setSelectedCatId(null)}
        catId={selectedCatId}
        range={range}
        CAT={CAT}
      />
      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filter={filter}
        onApply={setFilter}
        CAT={CAT}
        theme={theme}
      />
    </View>
  );
}

function FilterSheet({
  open,
  onClose,
  filter,
  onApply,
  CAT,
  theme,
}: {
  open: boolean;
  onClose: () => void;
  filter: FilterState;
  onApply: (f: FilterState) => void;
  CAT: Record<string, { name: string; color: string; icon: string }>;
  theme: Theme;
}) {
  const fsStyles = useStyles(createFsStyles);
  const [draft, setDraft] = useState<FilterState>(filter);
  const [catSearch, setCatSearch] = useState('');

  const filterRef = useRef(filter);
  useEffect(() => { filterRef.current = filter; });

  useEffect(() => {
    if (open) {
      setDraft(filterRef.current);
      setCatSearch('');
    }
  }, [open]);

  const rangeError =
    (draft.minHours !== '' && draft.maxHours !== '' &&
      parseFloat(draft.minHours) > parseFloat(draft.maxHours)) ||
    (draft.minAvg !== '' && draft.maxAvg !== '' &&
      parseFloat(draft.minAvg) > parseFloat(draft.maxAvg));

  const catOptions = useMemo(() =>
    Object.entries(CAT)
      .filter(([id, cat]) =>
        catSearch.length > 0 &&
        cat.name.toLowerCase().includes(catSearch.toLowerCase()) &&
        !draft.cats.includes(id)
      )
      .slice(0, 6),
    [CAT, catSearch, draft.cats]
  );

  return (
    <Sheet open={open} onClose={onClose} maxH={600}>
      <View style={fsStyles.header}>
        <Text style={fsStyles.title}>Filter</Text>
        <Pressable onPress={() => setDraft(EMPTY_FILTER)}>
          <Text style={[fsStyles.reset, { color: theme.accent }]}>Reset</Text>
        </Pressable>
      </View>
      <View style={fsStyles.body}>
        <Text style={fsStyles.sectionTitle}>Hours</Text>
        <View style={fsStyles.rangeRow}>
          <TextInput
            style={fsStyles.rangeInput}
            keyboardType="decimal-pad"
            value={draft.minHours}
            onChangeText={v => setDraft(d => ({ ...d, minHours: v }))}
            placeholder="—"
            placeholderTextColor={theme.colors.onFaint}
          />
          <Text style={fsStyles.rangeSep}>to</Text>
          <TextInput
            style={fsStyles.rangeInput}
            keyboardType="decimal-pad"
            value={draft.maxHours}
            onChangeText={v => setDraft(d => ({ ...d, maxHours: v }))}
            placeholder="—"
            placeholderTextColor={theme.colors.onFaint}
          />
        </View>

        <Text style={fsStyles.sectionTitle}>Avg. Productivity</Text>
        <View style={fsStyles.rangeRow}>
          <TextInput
            style={fsStyles.rangeInput}
            keyboardType="decimal-pad"
            value={draft.minAvg}
            onChangeText={v => setDraft(d => ({ ...d, minAvg: v }))}
            placeholder="—"
            placeholderTextColor={theme.colors.onFaint}
          />
          <Text style={fsStyles.rangeSep}>to</Text>
          <TextInput
            style={fsStyles.rangeInput}
            keyboardType="decimal-pad"
            value={draft.maxAvg}
            onChangeText={v => setDraft(d => ({ ...d, maxAvg: v }))}
            placeholder="—"
            placeholderTextColor={theme.colors.onFaint}
          />
        </View>

        <Text style={fsStyles.sectionTitle}>Category</Text>
        <TextInput
          style={fsStyles.searchInput}
          value={catSearch}
          onChangeText={setCatSearch}
          placeholder="🔍  Search categories..."
          placeholderTextColor={theme.colors.onFaint}
        />
        {catOptions.length > 0 && (
          <View style={fsStyles.dropdown}>
            {catOptions.map(([id, cat]) => (
              <Pressable
                key={id}
                style={fsStyles.dropdownItem}
                onPress={() => {
                  setDraft(d => ({ ...d, cats: [...d.cats, id] }));
                  setCatSearch('');
                }}
              >
                <View style={[fsStyles.catDot, { backgroundColor: cat.color }]} />
                <Text style={fsStyles.dropdownLabel}>{cat.icon} {cat.name}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {draft.cats.length > 0 && (
          <View style={fsStyles.pillRow}>
            {draft.cats.map(id => (
              <View key={id} style={[fsStyles.pill, { borderColor: theme.accent }]}>
                <View style={[fsStyles.catDot, { backgroundColor: CAT[id]?.color ?? '#666' }]} />
                <Text style={[fsStyles.pillLabel, { color: theme.accent }]}>
                  {CAT[id]?.name ?? 'Deleted'}
                </Text>
                <Pressable
                  onPress={() =>
                    setDraft(d => ({ ...d, cats: d.cats.filter(c => c !== id) }))
                  }
                >
                  <Text style={[fsStyles.pillX, { color: theme.accent }]}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
      <Pressable
        style={[fsStyles.applyBtn, { backgroundColor: theme.accent }, rangeError && { opacity: 0.4 }]}
        onPress={() => { if (!rangeError) { onApply(draft); onClose(); } }}
        disabled={rangeError}
      >
        <Text style={fsStyles.applyLabel}>Apply Filters</Text>
      </Pressable>
    </Sheet>
  );
}

const createFsStyles = (C: ThemeColors) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.outline,
  },
  title: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  reset:  { fontSize: 13, fontWeight: '600' },
  body:   { paddingHorizontal: 20, paddingTop: 16, gap: 4 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: C.onFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 12,
  },
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  rangeInput: {
    flex: 1,
    backgroundColor: C.surfaceHi,
    borderRadius: 10,
    color: C.onSurface,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 9,
    paddingHorizontal: 12,
    textAlign: 'center',
  },
  rangeSep: { fontSize: 13, color: C.onFaint, fontWeight: '600' },
  searchInput: {
    backgroundColor: C.surfaceHi,
    borderRadius: 10,
    color: C.onSurface,
    fontSize: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  dropdown: {
    backgroundColor: C.surfaceLow,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.outline,
    overflow: 'hidden',
    marginBottom: 8,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.outlineDim,
  },
  dropdownLabel: { fontSize: 14, color: C.onSurface, fontWeight: '600' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  pillLabel: { fontSize: 12, fontWeight: '700' },
  pillX:     { fontSize: 16, fontWeight: '400', lineHeight: 20 },
  catDot:    { width: 8, height: 8, borderRadius: 2.5 },
  applyBtn: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 28,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  applyLabel: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

const createStyles = (C: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  stickyHeader: {
    backgroundColor: C.bg,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  toggle: {
    flexDirection: "row",
    backgroundColor: C.surfaceLow,
    borderRadius: 999,
    padding: 4,
  },
  toggleBtn: { paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  toggleTxt: { fontSize: 13, fontWeight: "700" },
  loadingBox: {
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: { padding: 40, alignItems: "center", gap: 10 },
  emptyIcon: { fontSize: 32 },
  emptyText: { fontSize: 14, color: C.onVar, fontWeight: "600" },
  donutCard: {
    padding: 18,
    flexDirection: "row",
    gap: 18,
    alignItems: "center",
    marginBottom: 13,
    minHeight: 236,
  },
  donutCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  totalHours: {
    fontSize: 27,
    fontWeight: "700",
    color: C.onSurface,
    lineHeight: 30,
  },
  tracked: { fontSize: 11, color: C.onVar, fontWeight: "600", marginTop: 3 },
  legend: { flex: 1, maxHeight: 200 },
  legendContent: { gap: 9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  legendLabel: {
    flex: 1,
    fontSize: 12.5,
    color: C.onSurface,
    fontWeight: "600",
  },
  legendPct: { fontSize: 12.5, color: C.onVar, fontWeight: "600" },
  summaryRow: { flexDirection: "row", gap: 13, marginBottom: 13 },
  summaryCard: { flex: 1, padding: 15 },
  summaryTitle: {
    fontSize: 11.5,
    color: C.onFaint,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  summaryVal: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 6,
  },
  bigNum: { fontSize: 28, fontWeight: "700", color: C.onSurface },
  delta: { flexDirection: "row", alignItems: "center", gap: 1 },
  deltaNum: { fontSize: 13, fontWeight: "700" },
  topCat: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 8 },
  topCatName: { fontSize: 16, fontWeight: "700", color: C.onSurface },
  tableHeader: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tableHead: {
    fontSize: 11,
    fontWeight: "700",
    color: C.onFaint,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  catCell: { flex: 1.6, flexDirection: "row", alignItems: "center", gap: 7 },
  catDot: { width: 8, height: 8, borderRadius: 2.5 },
  catName: { fontSize: 13, color: C.onSurface, fontWeight: "600", flex: 1 },
  tableNum: { flex: 0.8, textAlign: "right", fontSize: 13, color: C.onVar },
  tableHeadCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  filterBtn: {
    marginLeft: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: 0,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
