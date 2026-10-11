import { validateReminders, type ReminderSettings, type ReminderPermission } from './reminders';
export interface ReminderDriver {
  permission(request: boolean): Promise<ReminderPermission>;
  replace(scope: string, value: ReminderSettings): Promise<void>;
}
export function reminderController(driver: ReminderDriver, repository: {load(scope: string): Promise<ReminderSettings>; save(scope: string, value: ReminderSettings): Promise<void>}, current: () => string) {
  let tail: Promise<unknown> = Promise.resolve();
  const queue = <T>(work: () => Promise<T>) => { const next = tail.then(work); tail = next.catch(() => {}); return next; };
  const check = (scope: string) => { if (scope !== current()) throw new Error('Аккаунт изменился. Повторите действие.'); };
  return {
    activate(scope: string) { return queue(async () => {
      check(scope); const value = await repository.load(scope); const permission = await driver.permission(false); check(scope);
      await driver.replace(scope, {...value, enabled: value.enabled && permission === 'granted'});
      if (scope !== current()) { await driver.replace(scope, {...value, enabled: false}); check(scope); }
      return {value, permission};
    }); },
    save(scope: string, input: ReminderSettings) { return queue(async () => {
      const value = validateReminders(input); check(scope);
      const old = await repository.load(scope);
      const permission = await driver.permission(value.enabled); check(scope);
      if (value.enabled && permission !== 'granted') throw new Error(permission === 'unsupported' ? 'Этот браузер не поддерживает уведомления. Можно экспортировать расписание в календарь.' : 'Уведомления запрещены. Разреши их в настройках устройства или браузера.');
      try { await driver.replace(scope, value); check(scope); await repository.save(scope, value); }
      catch (error) { try { await driver.replace(scope, {...old, enabled: scope === current() && old.enabled && permission === 'granted'}); } catch {} throw error; }
      return {value, permission};
    }); },
  };
}
