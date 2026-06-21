import { useState, useRef } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Platform } from 'react-native';
import { Header } from '@/components/Header';
import { Toggle } from '@/components/Toggle';
import { Icon } from '@/components/Icon';
import { CategoryManageSheet } from './CategoryManageSheet';
import { DefaultCategorySheet } from './DefaultCategorySheet';
import { ReminderSheet, ReminderValue } from './ReminderSheet';
import { ThemeSheet } from './ThemeSheet';
import { AccentSheet } from './AccentSheet';
import { WeekStartSheet, type WeekStart } from './WeekStartSheet';
import { BackupSheet } from './BackupSheet';
import { LockSetupSheet } from '@/features/lock/LockSetupSheet';
import { PomoInfoDialog } from '@/features/pomodoro/PomoInfoDialog';
import { useLock } from '@/hooks/use-lock';
import { useCategories } from '@/db/CategoryContext';
import { cardStyle, BottomTabInset, ColorScheme, ACCENT_NAMES, DEFAULT_ACCENT , ThemeColors } from '@/constants/theme';
import { useTheme, useStyles } from '@/hooks/use-theme';
import { usePreference } from '@/hooks/use-preference';
import { scheduleReminders, cancelAllReminders } from '@/notifications/reminderService';
import type { ReminderSettings } from '@/notifications/reminderService';
import { formatHour } from '@/components/HourRangeSlider';

export function SettingsScreen() {
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { cats, defaultCatId } = useCategories();
  const { prefs: reminderPrefs, set: setReminderPref } = usePreference([
    'reminder_on',
    'reminder_start_hour',
    'reminder_end_hour',
    'reminder_repeat',
  ]);

  const reminderOn = (reminderPrefs['reminder_on'] as boolean) ?? false;
  const reminder: ReminderValue = {
    startHour: (reminderPrefs['reminder_start_hour'] as number) ?? 8,
    endHour: (reminderPrefs['reminder_end_hour'] as number) ?? 20,
    repeat: (reminderPrefs['reminder_repeat'] as string) ?? 'Every day',
  };
  const [catSheet, setCatSheet] = useState(false);
  const [defaultCatSheet, setDefaultCatSheet] = useState(false);
  const [reminderSheet, setReminderSheet] = useState(false);
  const [themeSheet, setThemeSheet] = useState(false);
  const [accentSheet, setAccentSheet] = useState(false);
  const [weekStartSheet, setWeekStartSheet] = useState(false);
  const [backupSheet, setBackupSheet] = useState(false);
  const [lockSheet, setLockSheet] = useState(false);
  const { isEnabled: lockEnabled, isBiometricsEnabled: lockBio } = useLock();

  const { prefs, set } = usePreference(['theme_colorScheme', 'theme_accent', 'theme_systemAccent', 'theme_weekStart', 'pomo_enabled', 'pomo_intro_seen']);
  const weekStartsOn = (prefs['theme_weekStart'] as WeekStart) || 'Monday';
  const pomoEnabled = (prefs['pomo_enabled'] as boolean) ?? false;
  const pomoIntroSeen = (prefs['pomo_intro_seen'] as boolean) ?? false;
  const [pomoIntroVisible, setPomoIntroVisible] = useState(false);

  const dataTapCount = useRef(0);
  const dataTapLastMs = useRef(0);

  function handleDataLabelTap() {
    const now = Date.now();
    if (now - dataTapLastMs.current > 1500) {
      dataTapCount.current = 0;
    }
    dataTapLastMs.current = now;
    dataTapCount.current += 1;
    if (dataTapCount.current >= 6) {
      dataTapCount.current = 0;
      const next = !pomoEnabled;
      set('pomo_enabled', next);
      if (next && !pomoIntroSeen) {
        setPomoIntroVisible(true);
      }
    }
  }

  const themeLabelCapitalized = theme.colorScheme.charAt(0).toUpperCase() + theme.colorScheme.slice(1);
  const storedAccent = (prefs['theme_accent'] as string) ?? DEFAULT_ACCENT;
  const accentDotColor = (theme.useSystemAccent && Platform.OS === 'android') ? theme.accent : storedAccent;

  const fmtTime = `${formatHour(reminder.startHour)} – ${formatHour(reminder.endHour)}`;
  const defLabel = cats.find((c) => c.id === defaultCatId)?.name ?? 'None';
  const lockLabel = !lockEnabled ? 'Off' : lockBio ? 'PIN + Fingerprint' : 'PIN';

  return (
    <View style={styles.container}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: BottomTabInset + 40 }}>
        {/* <View style={[cardStyle(theme), styles.profile]}>
          <View style={[styles.avatar, { backgroundColor: theme.accentBg }]}>
            <Text style={styles.avatarTxt}>JM</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Jordan Maker</Text>
            <Text style={styles.email}>jordan@rallx.app · 142-day journal</Text>
          </View>
        </View> */}

        <SectionLabel accent={theme.accent}>Notifications</SectionLabel>
        <View style={[cardStyle(theme), styles.row]}>
          <RowText label="Daily reminder" sub={reminderOn ? 'On' : 'Off'} />
          <Toggle
            on={reminderOn}
            accent={theme.accent}
            onPress={() => {
              const next = !reminderOn;
              setReminderPref('reminder_on', next);
              if (next) {
                scheduleReminders(reminder as ReminderSettings).catch(console.error);
              } else {
                cancelAllReminders().catch(console.error);
              }
            }}
          />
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

        <Pressable onPress={() => setAccentSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Accent Color" sub={theme.useSystemAccent && Platform.OS === 'android' ? 'Match System' : (ACCENT_NAMES[storedAccent] || 'Custom')} />
          <View style={[styles.accentDot, { backgroundColor: accentDotColor }]} />
        </Pressable>
        <Pressable onPress={() => setWeekStartSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Week starts on" sub={weekStartsOn} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent}>Security</SectionLabel>
        <Pressable onPress={() => setLockSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="App Lock" sub={lockLabel} />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>

        <SectionLabel accent={theme.accent} onPress={handleDataLabelTap}>Data</SectionLabel>
        <Pressable onPress={() => setBackupSheet(true)} style={[cardStyle(theme), styles.row, styles.rowBtn]}>
          <RowText label="Backup & Restore" sub="Export or restore your data" />
          <Icon name="chevR" size={20} color={theme.colors.onFaint} />
        </Pressable>
      </ScrollView>
      <CategoryManageSheet open={catSheet} onClose={() => setCatSheet(false)} />
      <DefaultCategorySheet open={defaultCatSheet} onClose={() => setDefaultCatSheet(false)} />
      <ReminderSheet
        open={reminderSheet}
        onClose={() => setReminderSheet(false)}
        value={reminder}
        onApply={(v) => {
          setReminderPref('reminder_start_hour', v.startHour);
          setReminderPref('reminder_end_hour', v.endHour);
          setReminderPref('reminder_repeat', v.repeat);
          if (reminderOn) {
            scheduleReminders(v as ReminderSettings).catch(console.error);
          }
        }}
      />
      <ThemeSheet open={themeSheet} onClose={() => setThemeSheet(false)}
        value={(prefs['theme_colorScheme'] as ColorScheme) ?? 'system'} onSelect={(v) => set('theme_colorScheme', v)} />
      <AccentSheet open={accentSheet} onClose={() => setAccentSheet(false)}
        value={storedAccent} onSelect={(v) => { set('theme_accent', v); set('theme_systemAccent', false); }}
        useSystemAccent={theme.useSystemAccent} onSelectSystemAccent={() => set('theme_systemAccent', true)} />
      <WeekStartSheet open={weekStartSheet} onClose={() => setWeekStartSheet(false)}
        value={weekStartsOn} onSelect={(v) => set('theme_weekStart', v)} />
      <BackupSheet open={backupSheet} onClose={() => setBackupSheet(false)} />
      <LockSetupSheet open={lockSheet} onClose={() => setLockSheet(false)} />
      <PomoInfoDialog
        visible={pomoIntroVisible}
        onDismiss={() => {
          set('pomo_intro_seen', true);
          setPomoIntroVisible(false);
        }}
      />
    </View>
  );
}

function SectionLabel({ children, accent, onPress }: { children: string; accent: string; onPress?: () => void }) {
  const styles = useStyles(createStyles);
  const label = <Text style={[styles.sectionLabel, { color: accent }]}>{children}</Text>;
  if (onPress) {
    return <Pressable onPress={onPress} hitSlop={10}>{label}</Pressable>;
  }
  return label;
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

const createStyles = (C: ThemeColors) => StyleSheet.create({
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
