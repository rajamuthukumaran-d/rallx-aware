import { createMMKV } from 'react-native-mmkv';

export const storage = createMMKV();

// Migrate reminder time-range keys from the old 12h AM/PM split fields to 24h integers.
// Old keys: reminder_start_h (1–12), reminder_start_ampm, reminder_end_h, reminder_end_ampm
// New keys: reminder_start_hour (0–23), reminder_end_hour (0–23)
(function migrateReminderV1() {
  if (storage.getString('reminder_start_hour') !== undefined) return;
  const rawStartH = storage.getString('reminder_start_h');
  if (rawStartH === undefined) return;

  function to24h(h: number, ampm: 'AM' | 'PM'): number {
    if (ampm === 'AM') return h === 12 ? 0 : h;
    return h === 12 ? 12 : h + 12;
  }

  const startH = JSON.parse(rawStartH) as number;
  const startAmpm = JSON.parse(storage.getString('reminder_start_ampm') ?? '"AM"') as 'AM' | 'PM';
  const endH = JSON.parse(storage.getString('reminder_end_h') ?? '8') as number;
  const endAmpm = JSON.parse(storage.getString('reminder_end_ampm') ?? '"PM"') as 'AM' | 'PM';

  storage.set('reminder_start_hour', JSON.stringify(to24h(startH, startAmpm)));
  storage.set('reminder_end_hour', JSON.stringify(to24h(endH, endAmpm)));
  storage.remove('reminder_start_h');
  storage.remove('reminder_start_ampm');
  storage.remove('reminder_end_h');
  storage.remove('reminder_end_ampm');
})();
