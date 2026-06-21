import React, { useCallback, useEffect, useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, useColorScheme, PlatformColor } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { ThemeContext, useTheme, useStyles } from '@/hooks/use-theme';
import { CategoryProvider } from '@/db/CategoryContext';
import { EntryProvider } from '@/db/EntryContext';
import { Theme, ThemeColors, DEFAULT_ACCENT, ColorScheme, darkColors, lightColors, blackColors } from '@/constants/theme';
import { usePreference } from '@/hooks/use-preference';
import { Icon, IconName } from '@/components/Icon';
import * as Notifications from 'expo-notifications';
import { NotificationProvider, useNotification } from '@/notifications/NotificationContext';
import { requestPermissions, scheduleReminders } from '@/notifications/reminderService';
import { storage } from '@/storage';
import { LockGate } from '@/features/lock/LockGate';
type NavBarProps = {
  state: { index: number };
  navigation: { navigate: (name: string) => void };
};

// Stable module-level PlatformColor references — evaluated once at load time so
// useMemo dependency comparison (Object.is) stays stable across renders.
const SYS_ACCENT = Platform.OS === 'android'
  ? PlatformColor('@android:color/system_accent1_500') as unknown as string
  : DEFAULT_ACCENT;
const SYS_ACCENT_BG_LIGHT = Platform.OS === 'android'
  ? PlatformColor('@android:color/system_accent1_100') as unknown as string
  : DEFAULT_ACCENT + '33';
const SYS_ACCENT_BG_DARK = Platform.OS === 'android'
  ? PlatformColor('@android:color/system_accent1_800') as unknown as string
  : DEFAULT_ACCENT + '33';
const SYS_ACCENT_FAINT_LIGHT = Platform.OS === 'android'
  ? PlatformColor('@android:color/system_accent1_50') as unknown as string
  : DEFAULT_ACCENT + '20';
const SYS_ACCENT_FAINT_DARK = Platform.OS === 'android'
  ? PlatformColor('@android:color/system_accent1_900') as unknown as string
  : DEFAULT_ACCENT + '20';

const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'index',    icon: 'home',     label: 'Home' },
  { name: 'stats',    icon: 'stats',    label: 'Stats' },
  { name: 'pomodoro', icon: 'timer',    label: 'Pomodoro' },
  { name: 'calendar', icon: 'cal',      label: 'Calendar' },
  { name: 'settings', icon: 'settings', label: 'Settings' },
];

function NavBar({ state, navigation }: NavBarProps) {
  const navStyles = useStyles(createNavStyles);
  const theme = useTheme();
  const { prefs } = usePreference(['pomo_enabled']);
  const pomoEnabled = (prefs['pomo_enabled'] as boolean) ?? false;

  const visibleTabs = TABS.filter((tab) => tab.name !== 'pomodoro' || pomoEnabled);

  return (
    <View style={navStyles.bar}>
      {visibleTabs.map((tab) => {
        // Use original TABS index so active highlight matches the real route index.
        const originalIndex = TABS.findIndex((t) => t.name === tab.name);
        const on = state.index === originalIndex;
        return (
          <Pressable key={tab.name} style={navStyles.tab}
            onPress={() => navigation.navigate(tab.name)}>
            <View style={[navStyles.pill, on && { backgroundColor: theme.accentBg }]}>
              <Icon name={tab.icon} size={23} color={on ? '#fff' : theme.colors.onVar} strokeWidth={on ? 2.3 : 2} />
            </View>
            <Text style={[navStyles.label, { color: on ? theme.colors.onSurface : theme.colors.onVar, fontWeight: on ? '700' : '500' }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createNavStyles = (C: ThemeColors) => StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around',
    paddingTop: 10, paddingBottom: 14, paddingHorizontal: 6,
    backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.outlineDim },
  tab: { flex: 1, alignItems: 'center', gap: 5 },
  pill: { width: 58, height: 32, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11 },
});

function AppShell() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const renderTabBar = useCallback((props: any) => <NavBar {...props} />, []);
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top }}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={renderTabBar}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="stats" />
        <Tabs.Screen name="pomodoro" />
        <Tabs.Screen name="calendar" />
        <Tabs.Screen name="settings" />
      </Tabs>
    </View>
  );
}

function NotificationSetup() {
  const { setPendingEntryTime } = useNotification();
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const granted = await requestPermissions();

      const on = storage.getString('reminder_on');
      const isOn = on === undefined ? false : JSON.parse(on) as boolean;
      if (isOn && granted) {
        const startHour = JSON.parse(storage.getString('reminder_start_hour') ?? '8') as number;
        const endHour   = JSON.parse(storage.getString('reminder_end_hour') ?? '20') as number;
        const repeat    = JSON.parse(storage.getString('reminder_repeat') ?? '"Every day"') as 'Every day' | 'Weekdays' | 'Weekends';
        await scheduleReminders({ startHour, endHour, repeat });
      }
    })().catch(console.error);
  }, []);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const entryTime = response.notification.request.content.data?.entryTime as string | undefined;
      if (!entryTime) return;
      setPendingEntryTime(entryTime);
      router.replace('/');
    });
    return () => sub.remove();
  }, [router, setPendingEntryTime]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const { prefs } = usePreference(['theme_accent', 'theme_colorScheme', 'theme_systemAccent']);
  
  const systemColorScheme = useColorScheme();
  
  const themeAccent = (prefs['theme_accent'] as string) ?? DEFAULT_ACCENT;
  const colorScheme = (prefs['theme_colorScheme'] as ColorScheme) ?? 'system';
  const useSystemAccent = (prefs['theme_systemAccent'] as boolean) ?? true;

  const resolvedScheme = colorScheme === 'system' ? (systemColorScheme ?? 'light') : colorScheme;
  let colors = darkColors;
  if (resolvedScheme === 'light') colors = lightColors;
  if (resolvedScheme === 'black') colors = blackColors;

  let finalAccent = themeAccent;
  let finalAccentBg = themeAccent + '33';
  let finalAccentFaint = themeAccent + '20';

  if (useSystemAccent && Platform.OS === 'android') {
    finalAccent = SYS_ACCENT;
    finalAccentBg = resolvedScheme === 'light' ? SYS_ACCENT_BG_LIGHT : SYS_ACCENT_BG_DARK;
    finalAccentFaint = resolvedScheme === 'light' ? SYS_ACCENT_FAINT_LIGHT : SYS_ACCENT_FAINT_DARK;
  }

  const theme = useMemo<Theme>(() => ({
    accent: finalAccent,
    accentBg: finalAccentBg,
    accentFaint: finalAccentFaint,
    colorScheme,
    useSystemAccent,
    colors,
    cardStyle: 'filled',
    density: 'comfortable',
  }), [finalAccent, finalAccentBg, finalAccentFaint, colorScheme, useSystemAccent, colors]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeContext.Provider value={theme}>
          <NotificationProvider>
            <CategoryProvider>
              <EntryProvider>
                <LockGate>
                  <NotificationSetup />
                  <AppShell />
                </LockGate>
              </EntryProvider>
            </CategoryProvider>
          </NotificationProvider>
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
