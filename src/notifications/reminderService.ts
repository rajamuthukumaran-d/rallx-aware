import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatHour, localDateISO } from '@/utils/slotUtils';
import { storage } from '@/storage';

const REMINDER_IDS_KEY = '_reminder_notification_ids';

// Show alerts when app is in foreground, but suppress banners for Pomodoro notifications
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const isPomodoro = notification.request.content.data?.type === 'pomodoro';
    return {
      shouldShowBanner: !isPomodoro,
      shouldShowList: !isPomodoro,
      shouldPlaySound: !isPomodoro,
      shouldSetBadge: false,
    };
  },
});

export interface ReminderSettings {
  startHour: number;
  endHour: number;
  repeat: 'Every day' | 'Weekdays' | 'Weekends';
}

const MESSAGES = [
  {
    title: "Yes, it's me again 👋",
    body: "What went down {slot}? I'll keep asking. You know how this works.",
  },
  {
    title: 'Hourly interruption. You\'re welcome. 🙃',
    body: "What went down {slot}? Log it and I'll leave you alone. For an hour.",
  },
  {
    title: 'Breaking news: an hour passed 📰',
    body: 'Witnesses report you were busy {slot}. Care to confirm?',
  },
  {
    title: 'Your journal misses you 🥺',
    body: "It's been exactly one hour. What happened {slot}? Don't leave it on read.",
  },
  {
    title: "Not gonna lie, I'll keep showing up ⏰",
    body: '{slot} needs a log. Future you will be grateful. Present you — just do it.',
  },
  {
    title: 'Plot twist: you have to log this 📝',
    body: "{slot} just happened. I know. You know. Let's make it official.",
  },
  {
    title: "I'm not mad. Just logging. 😐",
    body: '{slot} went unwatched by your journal. That ends now.',
  },
  {
    title: 'This is your conscience speaking 🎙️',
    body: 'What exactly were you doing {slot}? Be honest. It\'s just us.',
  },
  {
    title: 'You thought this hour would go unnoticed 😏',
    body: "It didn't. Log {slot}. I've got nowhere else to be.",
  },
];

function isAllowedDay(date: Date, repeat: string): boolean {
  const day = date.getDay(); // 0=Sun, 6=Sat
  if (repeat === 'Weekdays') return day >= 1 && day <= 5;
  if (repeat === 'Weekends') return day === 0 || day === 6;
  return true;
}

// Creates the Android channel (idempotent) then requests permission.
// Channel creation is unconditional so it exists even when the user grants
// permission via system settings after an initial denial.
export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminder-channel', {
      name: 'Hourly Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// Generation counter prevents interleaved cancel/schedule sequences when
// scheduleReminders is called concurrently (e.g. app mount + settings toggle).
let scheduleGen = 0;

export async function scheduleReminders(settings: ReminderSettings): Promise<void> {
  const gen = ++scheduleGen;

  // Cancel only previously-scheduled reminder notifications by stored ID so
  // future features (Pomodoro, etc.) are not affected.
  await cancelAllReminders();
  if (gen !== scheduleGen) return;

  const start24 = settings.startHour;
  const end24 = settings.endHour;
  if (end24 <= start24) return;

  const now = new Date();
  const pending: { content: Notifications.NotificationContentInput; trigger: Notifications.DateTriggerInput }[] = [];

  for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);
    if (!isAllowedDay(day, settings.repeat)) continue;

    // Fires at (start24+1) through end24.
    // Fire at H logs the slot [H-1, H] (previous hour).
    for (let fireHour = start24 + 1; fireHour <= end24; fireHour++) {
      const fireTime = new Date(day);
      fireTime.setHours(fireHour, 0, 0, 0);
      if (fireTime <= now) continue;

      const entryHour = fireHour - 1;
      const entryTime = `${localDateISO(day)}T${String(entryHour).padStart(2, '0')}:00:00`;
      const slotText = `${formatHour(entryHour)}–${formatHour(fireHour)}`;
      const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)]!;

      pending.push({
        content: {
          title: msg.title,
          body: msg.body.replace('{slot}', slotText),
          data: { entryTime },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fireTime,
          ...(Platform.OS === 'android' && { channelId: 'reminder-channel' }),
        },
      });
    }
  }

  if (gen !== scheduleGen) return;

  // Schedule all notifications in parallel instead of sequentially.
  const results = await Promise.allSettled(
    pending.map(({ content, trigger }) =>
      Notifications.scheduleNotificationAsync({ content, trigger })
    )
  );

  if (gen !== scheduleGen) return;

  const ids: string[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') ids.push(r.value);
    else console.error('[reminderService] Failed to schedule notification:', r.reason);
  }
  storage.set(REMINDER_IDS_KEY, JSON.stringify(ids));
}

// Cancels only the notifications scheduled by this service, leaving any other
// app notifications (e.g. Pomodoro) untouched.
export async function cancelAllReminders(): Promise<void> {
  const raw = storage.getString(REMINDER_IDS_KEY);
  if (!raw) return;
  const ids: string[] = JSON.parse(raw) as string[];
  // Clear stored IDs before cancelling so a crash mid-cancel doesn't leave stale IDs.
  storage.set(REMINDER_IDS_KEY, '[]');
  await Promise.allSettled(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}
