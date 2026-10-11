export interface ReminderSettings { enabled: boolean; days: number[]; time: string }
export type ReminderPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';
export const defaultReminders: ReminderSettings = {enabled: false, days: [1, 3, 5], time: '18:00'};
export function validateReminders(value: ReminderSettings): ReminderSettings {
  if (!value || typeof value.enabled !== 'boolean' || !Array.isArray(value.days) || value.days.length > 7 || value.days.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(value.days).size !== value.days.length || typeof value.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time) || (value.enabled && !value.days.length)) throw new Error('Выбери хотя бы один день и время в формате ЧЧ:ММ, например 18:00.');
  return {enabled: value.enabled, days: [...value.days].sort((a, b) => a - b), time: value.time};
}
export function nextReminder(value: ReminderSettings, now = new Date()): Date | null {
  const settings = validateReminders(value);
  if (!settings.enabled) return null;
  const [hour, minute] = settings.time.split(':').map(Number);
  for (let offset = 0; offset <= 7; offset++) {
    const date = new Date(now); date.setDate(date.getDate() + offset); date.setHours(hour, minute, 0, 0);
    if (settings.days.includes(date.getDay()) && date.getTime() > now.getTime()) return date;
  }
  return null;
}
export function reminderKey(value: ReminderSettings, now = new Date()): string | null {
  validateReminders(value);
  if (!value.enabled || !value.days.includes(now.getDay())) return null;
  const [hour, minute] = value.time.split(':').map(Number);
  const due = new Date(now); due.setHours(hour, minute, 0, 0);
  const lag = now.getTime() - due.getTime();
  if (lag < 0 || lag > 120000) return null;
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}:${value.time}`;
}
export function reminderCalendar(value: ReminderSettings, now = new Date()): string {
  const settings = validateReminders({...value, enabled: true});
  const next = nextReminder(settings, now)!;
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${next.getFullYear()}${pad(next.getMonth() + 1)}${pad(next.getDate())}T${settings.time.replace(':', '')}00`;
  const days = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forma//Workout reminders//RU', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:forma-workout-reminder-v1@forma.local', `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`, `DTSTART:${start}`, 'DURATION:PT5M', `RRULE:FREQ=WEEKLY;BYDAY=${settings.days.map(day => days[day]).join(',')}`, 'SUMMARY:Forma — время тренировки', 'DESCRIPTION:Открой Forma и начни тренировку в своём темпе.', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Время тренировки', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''];
  return lines.map(line => {
    const folded: string[] = []; let part = '', bytes = 0;
    for (const char of line) {
      const point = char.codePointAt(0)!; const size = point < 128 ? 1 : point < 2048 ? 2 : point < 65536 ? 3 : 4;
      if (bytes + size > 75) { folded.push(part); part = ' '; bytes = 1; }
      part += char; bytes += size;
    }
    folded.push(part); return folded.join('\r\n');
  }).join('\r\n');
}
