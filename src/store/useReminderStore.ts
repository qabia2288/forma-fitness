import { create } from 'zustand';
import { guardScope, getDataScope } from '../auth/dataScope';
import { reminderController } from '../domain/reminderController';
import { defaultReminders, type ReminderPermission, type ReminderSettings } from '../domain/reminders';
import { loadReminderSettings, saveReminderSettings } from '../data/reminderRepository';
import * as driver from '../notifications/reminderDriver';
const controller = reminderController(driver, {load: loadReminderSettings, save: saveReminderSettings}, getDataScope);
export const useReminderStore = create<{
  value: ReminderSettings; permission: ReminderPermission; busy: boolean; error: string | null; ready: boolean;
  activate(): Promise<void>; save(value: ReminderSettings): Promise<boolean>;
  refreshPermission(): Promise<void>;
}>((update, get) => ({
  value: defaultReminders, permission: 'undetermined', busy: false, error: null, ready: false,
  async activate() {
    const set = guardScope(update); const scope = getDataScope();
    set({value: defaultReminders, permission: 'undetermined', busy: true, error: null, ready: false});
    try { const result = await controller.activate(scope); set({...result, ready: true}); }
    catch (e) { set({error: e instanceof Error ? e.message : 'Не удалось загрузить напоминания.'}); }
    finally { set({busy: false}); }
  },
  async refreshPermission() { const set = guardScope(update); set({permission: await driver.permission(false)}); },
  async save(value) {
    if (get().busy) return false;
    const set = guardScope(update); const scope = getDataScope(); set({busy: true, error: null});
    try { const result = await controller.save(scope, value); set({...result, ready: true}); return true; }
    catch (e) { set({error: e instanceof Error ? e.message : 'Не удалось сохранить напоминания.'}); try { await get().refreshPermission(); } catch {} return false; }
    finally { set({busy: false}); }
  },
}));
