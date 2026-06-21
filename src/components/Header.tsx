import { ThemeColors } from "@/constants/theme";
import { useStyles } from "@/hooks/use-theme";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

interface HeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  titleAddon?: React.ReactNode;
}

export function Header({ title, subtitle, action, titleAddon }: HeaderProps) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.row}>
      <View>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          {titleAddon}
        </View>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 18,
      paddingTop: Platform.OS === "ios" ? 0 : 10,
      paddingBottom: 8,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    title: {
      fontSize: 26,
      fontWeight: "800",
      letterSpacing: -0.5,
      color: C.onSurface,
    },
    subtitle: {
      fontSize: 12.5,
      color: C.onVar,
      fontWeight: "500",
      marginTop: 1,
    },
  });
