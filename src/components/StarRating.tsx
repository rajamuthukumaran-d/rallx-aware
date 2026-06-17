import { Spacing, ThemeColors } from "@/constants/theme";
import { useStyles, useTheme } from "@/hooks/use-theme";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const STAR_PATH =
  "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

interface StarRatingProps {
  value: number;
  onChange: (v: number) => void;
  accent: string;
}

export function StarRating({ value, onChange, accent }: StarRatingProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        return (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            style={styles.starBtn}
            accessibilityLabel={`Rate ${n} out of 5`}
            accessibilityRole="button"
            accessibilityState={{ selected: filled }}
          >
            <Svg width={42} height={42} viewBox="0 0 24 24">
              <Path
                d={STAR_PATH}
                fill={filled ? accent : "transparent"}
                stroke={filled ? accent : theme.colors.onFaint}
                strokeWidth={1.5}
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (_C: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      justifyContent: "center",
      gap: Spacing.sm,
      marginTop: Spacing.sm,
    },
    starBtn: {
      padding: 5,
    },
  });
