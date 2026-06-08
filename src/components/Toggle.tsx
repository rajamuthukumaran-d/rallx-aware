import { ThemeColors } from "@/constants/theme";
import { useTheme, useStyles } from "@/hooks/use-theme";
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

interface ToggleProps { on: boolean; accent: string; onPress: () => void; }

export function Toggle({ on, accent, onPress }: ToggleProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const left = useSharedValue(on ? 22 : 3);
  const thumbStyle = useAnimatedStyle(() => ({ left: left.value }));

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    left.value = withTiming(on ? 22 : 3, { duration: 180 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);

  return (
    <Pressable onPress={onPress}
      style={[styles.track, { backgroundColor: on ? accent : theme.colors.surfaceHi2 }]}>
      <Animated.View style={[styles.thumb, thumbStyle]} />
    </Pressable>
  );
}

const createStyles = (C: ThemeColors) => StyleSheet.create({
  track: { width: 46, height: 27, borderRadius: 999, position: 'relative' },
  thumb: { position: 'absolute', top: 3, width: 21, height: 21, borderRadius: 999, backgroundColor: '#fff' },
});
