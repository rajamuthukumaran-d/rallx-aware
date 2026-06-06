import { Icon } from "@/components/Icon";
import { C } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface Props {
  count: number;
  onCancel: () => void;
  onLog: () => void;
}

export function SelectionBar({ count, onCancel, onLog }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { bottom: 12, backgroundColor: C.surface }]}>
      <Pressable onPress={onCancel} style={styles.iconBtn}>
        <Icon name="close" size={22} color={C.onVar} />
      </Pressable>
      <Text style={styles.label}>
        {count} slot{count === 1 ? "" : "s"} selected
      </Text>
      <Pressable
        onPress={onLog}
        style={[styles.logBtn, { backgroundColor: theme.accent }]}
      >
        <Text style={styles.logTxt}>Log Activity</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 14, fontWeight: "700", color: C.onSurface },
  logBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12 },
  logTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
});
