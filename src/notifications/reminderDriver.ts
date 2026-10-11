import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { ReminderSettings, ReminderPermission } from '../domain/reminders';
const channel = 'forma-workout-reminders';
Notifications.setNotificationHandler({handleNotification: async () => ({shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false})});
export async function permission(request: boolean): Promise<ReminderPermission> {
  if (request && Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channel, {name: 'Напоминания о тренировках', importance: Notifications.AndroidImportance.DEFAULT});
  let result = await Notifications.getPermissionsAsync();
  if (request && !result.granted && result.canAskAgain) result = await Notifications.requestPermissionsAsync();
  return result.granted || result.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL ? 'granted' : result.status === 'denied' ? 'denied' : 'undetermined';
}
export async function replace(scope: string, value: ReminderSettings): Promise<void> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  for (const request of requests) if (request.content.data?.formaReminder === true) await Notifications.cancelScheduledNotificationAsync(request.identifier);
  if (!value.enabled) return;
  const created: string[] = [];
  try {
    for (const day of value.days) {
      const [hour, minute] = value.time.split(':').map(Number);
      created.push(await Notifications.scheduleNotificationAsync({content: {title: 'Forma · время тренировки', body: 'Открой дневник и начни в своём темпе.', sound: 'default', data: {formaReminder: true, scope}}, trigger: {type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: day + 1, hour, minute, channelId: channel}}));
    }
  } catch (error) { for (const id of created) await Notifications.cancelScheduledNotificationAsync(id); throw error; }
}
export async function testReminder(): Promise<void> {
  if (await permission(true) !== 'granted') throw new Error('Разреши уведомления в настройках устройства.');
  await Notifications.scheduleNotificationAsync({content: {title: 'Forma · проверка уведомлений', body: 'Напоминания о тренировках готовы.', data: {formaReminder: true}, sound: 'default'}, trigger: {type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: channel}});
}
export async function exportCalendar(_value: ReminderSettings): Promise<void> { throw new Error('Экспорт в календарь доступен в веб-версии.'); }
