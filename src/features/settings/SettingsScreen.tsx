import { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import { Header } from '@/components/Header';
import { Toggle } from '@/components/Toggle';
import { Icon } from '@/components/Icon';
import { CategoryManageSheet } from './CategoryManageSheet';
import { DefaultCategorySheet } from './DefaultCategorySheet';
import { ReminderSheet, ReminderValue } from './ReminderSheet';
import { ThemeSheet } from './ThemeSheet';
import { AccentSheet } from './AccentSheet';
import { useCategories } from '@/db/CategoryContext';
import { cardStyle, BottomTabInset, ColorScheme } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { usePreference } from '@/hooks/use-preference';

export function SettingsScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats, defaultCatId } = useCategories();
  const [reminderOn, setReminderOn] = useState(true);
  const [reminder, setReminder] = useState<ReminderValue>({ h: 8, m: 0, ampm: 'PM', repeat: 'Every day' });
  const [catSheet, setCatSheet] = useState(false);
  const [defaultCatSheet, setDefaultCatSheet] = useState(false);
  const [reminderSheet, setReminderSheet] = useState(false);
  const [themeSheet, setThemeSheet] = useState(false);
  const [accentSheet, setAccentSheet] = useState(false);

  const { prefs, set } = usePreference(['theme_colorScheme', 'theme_accent', 'theme_systemAccent']);

  const themeLabel = (prefs['theme_colorScheme'] as string) ?? 'dark';
  const themeLabelCapitalized = themeLabel.charAt(0).toUpperCase() + themeLabel.slice(1);
  const currentAccent = (prefs['theme_accent'] as string) ?? theme.accent;
  const useSystemAccent = (prefs['theme_systemAccent'] as boolean) ?? true;

  const fmtTime = `${reminder.h}:${String(reminder.m).padStart(2, '0')} ${reminder.ampm}`;
  const defLabel = cats.find((c) => c.id === defaultCatId)?.name ?? 'None';

  return (
    <View style={styles.container}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        <View style={[cardStyle(theme), styles.profile]}>
          <View style={[styles.avatar, { backgroundColor: theme.accent + '33' }]}>
            <Text style={styles.avatarTxt}>JM</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Jordan Maker</Text>
            <Text style={styles.email}>jordan@rallx.app · 142-day journal</Text>
          </View>
        </View>

        <SectionLabel accent={theme.accent}>Notifications</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Daily reminder" sub={reminderOn ? 'On' : 'Off'} />
          <Toggle on={reminderOn} accent={theme.accent} onPress={() => setReminderOn(!reminderOn)} />
        </View>
        <Pressable onPress={() => reminderOn && setReminderSheet(true)}
          style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Reminder time" sub={`${fmtTime} · ${reminder.repeat}`} dim={!reminderOn} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent}>Journaling</SectionLabel>
        <Pressable onPress={() => setCatSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Manage categories" sub={`${cats.length} categories`} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>
        <Pressable onPress={() => setDefaultCatSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Default category" sub={defLabel} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent}>Appearance</SectionLabel>
        <Pressable onPress={() => setThemeSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Theme" sub={themeLabelCapitalized} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <Pressable onPress={() => !(useSystemAccent && Platform.OS === 'android') && setAccentSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Accent Color" sub={useSystemAccent && Platform.OS === 'android' ? 'Disabled by System Accent' : 'Custom'} dim={useSystemAccent && Platform.OS === 'android'} />
          <View style={[styles.accentDot, { backgroundColor: currentAccent }, useSystemAccent && Platform.OS === 'android' && { opacity: 0.45 }]} />
        </Pressable>

        {Platform.OS === 'android' && (
          <View style={[cardStyle(theme), styles.row]}>
            <RowText label="Match System Colors" sub="Use Android material you accent" />
            <Toggle on={useSystemAccent} accent={theme.accent} onPress={() => set('theme_systemAccent', !useSystemAccent)} />
          </View>
        )}
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Week starts on" sub="Monday" />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </View>

        <SectionLabel accent={theme.accent}>Data</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Backup & sync" sub="Connected" />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </View>
      </ScrollView>
      <CategoryManageSheet open={catSheet} onClose={() => setCatSheet(false)} />
      <DefaultCategorySheet open={defaultCatSheet} onClose={() => setDefaultCatSheet(false)} />
      <ReminderSheet open={reminderSheet} onClose={() => setReminderSheet(false)}
        value={reminder} onApply={setReminder} />
      <ThemeSheet open={themeSheet} onClose={() => setThemeSheet(false)}
        value={(prefs['theme_colorScheme'] as ColorScheme) ?? 'dark'} onSelect={(v) => set('theme_colorScheme', v)} />
      <AccentSheet open={accentSheet} onClose={() => setAccentSheet(false)}
        value={currentAccent} onSelect={(v) => set('theme_accent', v)} />
    </View>
  );
}

function SectionLabel({ children, accent }: { children: string; accent: string }) {
  const styles = useStyles(createStyles);
  return <Text style={[styles.sectionLabel, { color: accent }]}>{children}</Text>;
}
function RowText({ label, sub, dim }: { label: string; sub?: string; dim?: boolean }) {
  const styles = useStyles(createStyles);
  return (
    <View style={[{ flex: 1 }, dim && { opacity: 0.45 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      {sub && <Text style={styles.rowSub}>{sub}</Text>}
    </View>
  );
}

const createStyles = (C: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  profile: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  avatar: { width: 50, height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 20, fontWeight: '800', color: '#fff' },
  name: { fontSize: 16, fontWeight: '700', color: C.onSurface },
  email: { fontSize: 12.5, color: C.onVar },
  sectionLabel: { fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 18, marginBottom: 8, marginHorizontal: 6 },
  row: { padding: 13, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  rowBtn: { width: '100%' },
  rowLabel: { fontSize: 14.5, fontWeight: '600', color: C.onSurface },
  rowSub: { fontSize: 12.5, color: C.onVar, marginTop: 1 },
  accentDot: { width: 16, height: 16, borderRadius: 8, marginRight: 4 },
});
