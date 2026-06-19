import { useRef, useEffect, useMemo } from 'react';
import { View, StyleSheet, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/hooks/use-theme';
import { formatHour } from '@/utils/slotUtils';

export { formatHour };

const THUMB_SIZE = 20;
const TRACK_HEIGHT = 4;
const MAX_HOUR_INDEX = 23;

interface HourRangeSliderProps {
  startHour: number;
  endHour: number;
  disabled?: boolean;
  onChange: (start: number, end: number) => void;
}

export function HourRangeSlider({
  startHour,
  endHour,
  disabled = false,
  onChange,
}: HourRangeSliderProps) {
  const theme = useTheme();

  // trackWidth stored in a ref so gesture-only shared values don't get tied to useEffect
  const trackWidthRef = useRef(0);
  const trackWidthSv = useSharedValue(0);

  // leftXSv / rightXSv are the authoritative pixel positions for rendering
  const leftXSv = useSharedValue(0);
  const rightXSv = useSharedValue(0);

  // captured at gesture start to support incremental translation
  const leftStartX = useSharedValue(0);
  const rightStartX = useSharedValue(0);

  // Last committed (snapped) hour values — read by the opposite gesture's onEnd
  // so a simultaneous multi-touch drag doesn't pass an intermediate pixel position
  // to onChange as the peer thumb's committed hour.
  const snappedStartHour = useSharedValue(startHour);
  const snappedEndHour = useSharedValue(endHour);

  const handleTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    trackWidthRef.current = w;
    trackWidthSv.value = w;
    leftXSv.value = (startHour / MAX_HOUR_INDEX) * w;
    rightXSv.value = (endHour / MAX_HOUR_INDEX) * w;
    snappedStartHour.value = startHour;
    snappedEndHour.value = endHour;
  };

  // Re-sync positions when props change after mount (e.g. MMKV loads a persisted value)
  useEffect(() => {
    const w = trackWidthRef.current;
    if (w === 0) return;
    leftXSv.value = (startHour / MAX_HOUR_INDEX) * w;
    rightXSv.value = (endHour / MAX_HOUR_INDEX) * w;
    snappedStartHour.value = startHour;
    snappedEndHour.value = endHour;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startHour, endHour]);

  // Memoize gesture objects so RNGH doesn't reinstall native handlers on every
  // render — only recreate when disabled or onChange changes.
  const leftGesture = useMemo(() =>
    Gesture.Pan()
      .enabled(!disabled)
      .hitSlop({ top: 14, bottom: 14, left: 14, right: 14 })
      .onBegin(() => {
        leftStartX.value = leftXSv.value;
      })
      .onChange((e) => {
        const minGap = trackWidthSv.value / MAX_HOUR_INDEX;
        // eslint-disable-next-line react-hooks/immutability
        leftXSv.value = Math.max(
          0,
          Math.min(leftStartX.value + e.translationX, rightXSv.value - minGap),
        );
      })
      .onEnd(() => {
        const tw = trackWidthSv.value;
        if (tw === 0) return;
        // Read live pixel position of right thumb — snappedEndHour is only updated
        // in rightGesture.onEnd, so it lags during a simultaneous two-finger drag.
        const liveEnd = Math.max(1, Math.round((rightXSv.value / tw) * MAX_HOUR_INDEX));
        const raw = Math.round((leftXSv.value / tw) * MAX_HOUR_INDEX);
        const snapped = Math.max(0, Math.min(raw, liveEnd - 1));
        // eslint-disable-next-line react-hooks/immutability
        leftXSv.value = (snapped / MAX_HOUR_INDEX) * tw;
        // eslint-disable-next-line react-hooks/immutability
        snappedStartHour.value = snapped;
        scheduleOnRN(onChange, snapped, liveEnd);
      }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [disabled, onChange]);

  const rightGesture = useMemo(() =>
    Gesture.Pan()
      .enabled(!disabled)
      .hitSlop({ top: 14, bottom: 14, left: 14, right: 14 })
      .onBegin(() => {
        rightStartX.value = rightXSv.value;
      })
      .onChange((e) => {
        const minGap = trackWidthSv.value / MAX_HOUR_INDEX;
        // eslint-disable-next-line react-hooks/immutability
        rightXSv.value = Math.min(
          trackWidthSv.value,
          Math.max(rightStartX.value + e.translationX, leftXSv.value + minGap),
        );
      })
      .onEnd(() => {
        const tw = trackWidthSv.value;
        if (tw === 0) return;
        // Read live pixel position of left thumb — snappedStartHour is only updated
        // in leftGesture.onEnd, so it lags during a simultaneous two-finger drag.
        const liveStart = Math.round((leftXSv.value / tw) * MAX_HOUR_INDEX);
        const raw = Math.round((rightXSv.value / tw) * MAX_HOUR_INDEX);
        const snapped = Math.max(liveStart + 1, Math.min(raw, MAX_HOUR_INDEX));
        // eslint-disable-next-line react-hooks/immutability
        rightXSv.value = (snapped / MAX_HOUR_INDEX) * tw;
        // eslint-disable-next-line react-hooks/immutability
        snappedEndHour.value = snapped;
        scheduleOnRN(onChange, liveStart, snapped);
      }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [disabled, onChange]);

  const leftThumbStyle = useAnimatedStyle(() => ({
    left: leftXSv.value - THUMB_SIZE / 2,
  }));

  const rightThumbStyle = useAnimatedStyle(() => ({
    left: rightXSv.value - THUMB_SIZE / 2,
  }));

  const fillStyle = useAnimatedStyle(() => ({
    left: leftXSv.value,
    width: Math.max(0, rightXSv.value - leftXSv.value),
  }));

  const trackCenter = THUMB_SIZE / 2 - TRACK_HEIGHT / 2;

  return (
    <View
      style={styles.trackContainer}
      onLayout={handleTrackLayout}
    >
      {/* Inactive track */}
      <View
        style={[
          styles.track,
          { top: trackCenter, backgroundColor: theme.colors.surfaceHi2 },
        ]}
      />
      {/* Active fill */}
      <Animated.View
        style={[
          styles.fill,
          { top: trackCenter, backgroundColor: theme.accent },
          fillStyle,
        ]}
      />
      {/* Left thumb */}
      <GestureDetector gesture={leftGesture}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: theme.accent, borderColor: theme.colors.bg },
            leftThumbStyle,
          ]}
        />
      </GestureDetector>
      {/* Right thumb */}
      <GestureDetector gesture={rightGesture}>
        <Animated.View
          style={[
            styles.thumb,
            { backgroundColor: theme.accent, borderColor: theme.colors.bg },
            rightThumbStyle,
          ]}
        />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  trackContainer: {
    height: THUMB_SIZE,
    position: 'relative',
  },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
  },
  fill: {
    position: 'absolute',
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    borderWidth: 2,
  },
});
