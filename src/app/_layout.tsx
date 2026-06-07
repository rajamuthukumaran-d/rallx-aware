import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, useColorScheme, PlatformColor } from 'react-native';
import { Tabs } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { ThemeContext, useTheme, useStyles } from '@/hooks/use-theme';
import { CategoryProvider } from '@/db/CategoryContext';
import { EntryProvider } from '@/db/EntryContext';
import { Theme, DEFAULT_ACCENT, ColorScheme, darkColors, lightColors, blackColors } from '@/constants/theme';
import { usePreference } from '@/hooks/use-preference';
import { Icon, IconName } from '@/components/Icon';
type NavBarProps = {
  state: { index: number };
  navigation: { navigate: (name: string) => void };
};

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

  return (
    <View style={navStyles.bar}>
      {TABS.map((tab, i) => {
        const on = state.index === i;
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

const createNavStyles = (C: any) => StyleSheet.create({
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
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, paddingTop: insets.top }}>
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <NavBar {...props} />}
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

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const { prefs } = usePreference(['theme_accent', 'theme_colorScheme', 'theme_systemAccent']);
  
  const systemColorScheme = useColorScheme();
  
  const themeAccent = (prefs['theme_accent'] as string) ?? DEFAULT_ACCENT;
  const colorScheme = (prefs['theme_colorScheme'] as ColorScheme) ?? 'dark';
  const useSystemAccent = (prefs['theme_systemAccent'] as boolean) ?? true;

  const resolvedScheme = colorScheme === 'system' ? (systemColorScheme ?? 'dark') : colorScheme;
  let colors = darkColors;
  if (resolvedScheme === 'light') colors = lightColors;
  if (resolvedScheme === 'black') colors = blackColors;

  let finalAccent = themeAccent;
  let finalAccentBg = themeAccent + '33';
  let finalAccentFaint = themeAccent + '20';

  if (useSystemAccent && Platform.OS === 'android') {
    finalAccent = PlatformColor('@android:color/system_accent1_500') as unknown as string;
    finalAccentBg = PlatformColor(resolvedScheme === 'light' ? '@android:color/system_accent1_100' : '@android:color/system_accent1_800') as unknown as string;
    finalAccentFaint = PlatformColor(resolvedScheme === 'light' ? '@android:color/system_accent1_50' : '@android:color/system_accent1_900') as unknown as string;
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
          <CategoryProvider>
            <EntryProvider>
              <AppShell />
            </EntryProvider>
          </CategoryProvider>
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
