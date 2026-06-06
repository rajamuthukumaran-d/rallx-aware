import { Donut } from "@/components/Donut";
import { Header } from "@/components/Header";
import { Icon } from "@/components/Icon";
import { BottomTabInset, C, cardStyle } from "@/constants/theme";
import { getCatMap } from "@/data/mock-data";
import { useCategories } from "@/db/CategoryContext";
import { useStats } from "@/hooks/use-stats";
import { useTheme } from "@/hooks/use-theme";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export function StatsScreen() {
  const theme = useTheme();
  const { cats } = useCategories();
  const CAT = getCatMap(cats);
  const [range, setRange] = useState<"today" | "week" | "month">("week");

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
                    style={[styles.toggleTxt, { color: on ? "#fff" : C.onVar }]}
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
                        color={delta >= 0 ? C.green : C.red}
                      />
                      <Text
                        style={[
                          styles.deltaNum,
                          { color: delta >= 0 ? C.green : C.red },
                        ]}
                      >
                        {Math.abs(delta).toFixed(1)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <View style={[cardStyle(theme), styles.summaryCard]}>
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
              </View>
            </View>

            <View style={[cardStyle(theme), { overflow: "hidden" }]}>
              <View style={styles.tableHeader}>
                {["Category", "Hours", "%", "Avg."].map((h, i) => (
                  <Text
                    key={h}
                    style={[styles.tableHead, i > 0 && { textAlign: "right" }]}
                  >
                    {h}
                  </Text>
                ))}
              </View>
              {tableData.map((d, i) => (
                <View
                  key={d.cat}
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor:
                        i % 2 ? "transparent" : "rgba(255,255,255,0.025)",
                    },
                  ]}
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
                      { fontWeight: "700", color: d.avg > 3 ? C.green : C.red },
                    ]}
                  >
                    {d.avg.toFixed(1)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
    paddingVertical: 10,
  },
  tableHead: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: C.onFaint,
    textTransform: "uppercase",
    letterSpacing: 0.4,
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
});
