import { ThemeColors } from "@/constants/theme";
import { useStyles } from "@/hooks/use-theme";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from 'react-native-worklets';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxH?: number;
}

export function Sheet({ open, onClose, children, maxH = 560 }: SheetProps) {
  const styles = useStyles(createStyles);
  const [mounted, setMounted] = useState(open);
  const translateY = useSharedValue(900);
  const opacity = useSharedValue(0);
  const onCloseRef = useRef(onClose);
  const openRef = useRef(open);
  useLayoutEffect(() => { onCloseRef.current = onClose; openRef.current = open; });

  // React "derived state from props" pattern — safe to call during render
  if (open && !mounted) {
    setMounted(true);
  }

  // Empty dep array: callback never changes, so cleanup only runs on actual navigation blur.
  // open is read via ref to avoid stale closure without re-registering on every toggle.
  useFocusEffect(useCallback(() => {
    return () => { if (openRef.current) onCloseRef.current(); };
  }, []));

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onCloseRef.current();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/immutability
      translateY.value = withTiming(0, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
      // eslint-disable-next-line react-hooks/immutability
      opacity.value = withTiming(1, { duration: 200 });
    } else {
      translateY.value = withTiming(900, { duration: 280 });
      opacity.value = withTiming(0, { duration: 250 }, (done) => {
        if (done) scheduleOnRN(setMounted, false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!mounted) return null;

  return (
    <KeyboardAvoidingView
      style={StyleSheet.absoluteFill}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, backdropStyle, styles.backdrop]}
      />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View
        style={[styles.sheet, sheetStyle, { maxHeight: maxH }]}
        onStartShouldSetResponder={() => true}
      >
        <View style={styles.handle} />
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (C: ThemeColors) =>
  StyleSheet.create({
    backdrop: { backgroundColor: C.backdrop },
    sheet: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: C.surface,
      // borderTopWidth: 1,
      // borderColor: C.outlineDim,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingTop: 10,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: -8 },
      shadowOpacity: 0.5,
      shadowRadius: 40,
      elevation: 24,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: 999,
      backgroundColor: C.outline,
      alignSelf: "center",
      marginBottom: 6,
    },
  });
