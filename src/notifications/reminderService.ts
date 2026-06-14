import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatHour } from '@/utils/slotUtils';

// Show alerts when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface ReminderSettings {
  startH: number;
  startAmpm: 'AM' | 'PM';
  endH: number;
  endAmpm: 'AM' | 'PM';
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

function to24h(h: number, ampm: 'AM' | 'PM'): number {
  if (ampm === 'AM') return h === 12 ? 0 : h;
  return h === 12 ? 12 : h + 12;
}

function isAllowedDay(date: Date, repeat: string): boolean {
  const day = date.getDay(); // 0=Sun, 6=Sat
  if (repeat === 'Weekdays') return day >= 1 && day <= 5;
  if (repeat === 'Weekends') return day === 0 || day === 6;
  return true;
}

export async function requestPermissions(): Promise<void> {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminder-channel', {
      name: 'Hourly Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function scheduleReminders(settings: ReminderSettings): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  const start24 = to24h(settings.startH, settings.startAmpm);
  const end24 = to24h(settings.endH, settings.endAmpm);

  if (end24 <= start24) return;

  const now = new Date();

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
      const y = day.getFullYear();
      const mo = String(day.getMonth() + 1).padStart(2, '0');
      const d = String(day.getDate()).padStart(2, '0');
      const entryTime = `${y}-${mo}-${d}T${String(entryHour).padStart(2, '0')}:00:00`;

      const slotText = `${formatHour(entryHour)}–${formatHour(fireHour)}`;
      const msg = MESSAGES[Math.floor(Math.random() * MESSAGES.length)]!;

      const content: Notifications.NotificationContentInput = {
        title: msg.title,
        body: msg.body.replace('{slot}', slotText),
        data: { entryTime },
      };

      const trigger: Notifications.DateTriggerInput = {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireTime,
        ...(Platform.OS === 'android' && { channelId: 'reminder-channel' }),
      };

      try {
        await Notifications.scheduleNotificationAsync({ content, trigger });
      } catch (e) {
        console.error('[reminderService] Failed to schedule notification at', fireTime, e);
      }
    }
  }
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
