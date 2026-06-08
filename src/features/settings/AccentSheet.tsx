import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { ACCENTS , ThemeColors } from "@/constants/theme";
import { useStyles, useTheme } from "@/hooks/use-theme";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

interface Props {
  open: boolean;
  onClose: () => void;
  value: string;
  onSelect: (accent: string) => void;
  useSystemAccent: boolean;
  onSelectSystemAccent: () => void;
}

export function AccentSheet({
  open,
  onClose,
  value,
  onSelect,
  useSystemAccent,
  onSelectSystemAccent,
}: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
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
            <Icon name="close" size={22} color={theme.colors.onVar} />
          </Pressable>
        </View>

        <View
          style={{
            marginTop: 14,
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          {Platform.OS === "android" && (
            <Pressable
              onPress={() => {
                onSelectSystemAccent();
                onClose();
              }}
              style={[
                styles.colorBtn,
                useSystemAccent && {
                  borderWidth: 3,
                  borderColor: theme.colors.onSurface,
                },
              ]}
            >
              <View style={styles.mixBg}>
                <View style={[styles.mixQ, { backgroundColor: ACCENTS[0] }]} />
                <View style={[styles.mixQ, { backgroundColor: ACCENTS[1] }]} />
                <View style={[styles.mixQ, { backgroundColor: ACCENTS[2] }]} />
                <View style={[styles.mixQ, { backgroundColor: ACCENTS[3] }]} />
              </View>
              {!useSystemAccent && <Text style={styles.mixTxt}>U</Text>}
              {useSystemAccent && (
                <Icon
                  name="check"
                  size={22}
                  color="#fff"
                  strokeWidth={3}
                  style={{ position: "absolute" }}
                />
              )}
            </Pressable>
          )}

          {ACCENTS.map((acc) => {
            const selected = !useSystemAccent && acc === value;
            return (
              <Pressable
                key={acc}
                onPress={() => handleSelect(acc)}
                style={[
                  styles.colorBtn,
                  { backgroundColor: acc },
                  selected && {
                    borderWidth: 3,
                    borderColor: theme.colors.onSurface,
                  },
                ]}
              >
                {selected && (
                  <Icon name="check" size={22} color="#fff" strokeWidth={3} />
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    title: { fontSize: 21, fontWeight: "800", color: C.onSurface },
    closeBtn: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      marginRight: -10,
    },
    colorBtn: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
    },
    mixBg: {
      position: "absolute",
      width: "100%",
      height: "100%",
      borderRadius: 30,
      overflow: "hidden",
      flexDirection: "row",
      flexWrap: "wrap",
    },
    mixQ: { width: "50%", height: "50%" },
    mixTxt: {
      fontSize: 24,
      fontWeight: "900",
      color: "#fff",
      textShadowColor: "rgba(0,0,0,0.4)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 3,
    },
  });
