import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Action, Field, Notice, Section, TogglePill, useDesign } from './design';
import { useReminderStore } from '../store/useReminderStore';
import { nextReminder, type ReminderSettings as Settings } from '../domain/reminders';
import { exportCalendar, testReminder } from '../notifications/reminderDriver';
const days = [{id: 1, label: 'Пн'}, {id: 2, label: 'Вт'}, {id: 3, label: 'Ср'}, {id: 4, label: 'Чт'}, {id: 5, label: 'Пт'}, {id: 6, label: 'Сб'}, {id: 0, label: 'Вс'}];
const permissionLabels = {granted: 'Уведомления разрешены', denied: 'Уведомления запрещены в настройках устройства или браузера', undetermined: 'Разрешение ещё не выдано', unsupported: 'Этот браузер не поддерживает уведомления'};
export function ReminderSettings() {
  const {s} = useDesign();
  const store = useReminderStore();
  const [draft, setDraft] = useState<Settings>(store.value);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (store.ready) setDraft(store.value); }, [store.value, store.ready]);
  const busy = store.busy || working;
  const next = store.ready && store.value.enabled && store.permission === 'granted' ? nextReminder(store.value) : null;
  const run = async (task: () => Promise<void>, success: string) => {
    setWorking(true); setMessage(null); setError(null);
    try { await task(); setMessage(success); } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось выполнить действие.'); }
    finally { setWorking(false); }
  };
  return <View style={s.card}>
    <Section title="Напоминания о тренировках" />
    <Text style={s.sub}>Выбери удобные дни и время. Расписание сохраняется для текущего профиля на этом устройстве.</Text>
    <View style={s.row}>
      <TogglePill label="Включены" selected={draft.enabled} onPress={() => { if (!busy) setDraft({...draft, enabled: true}); }} />
      <TogglePill label="Выключены" selected={!draft.enabled} onPress={() => { if (!busy) setDraft({...draft, enabled: false}); }} />
    </View>
    <View style={[s.row, {flexWrap: 'wrap', gap: 6}]}>{days.map(day => <TogglePill key={day.id} label={day.label} selected={draft.days.includes(day.id)} onPress={() => { if (!busy) setDraft({...draft, days: draft.days.includes(day.id) ? draft.days.filter(id => id !== day.id) : [...draft.days, day.id]}); }} />)}</View>
    <Field label="Время, ЧЧ:ММ" value={draft.time} placeholder="18:00" disabled={busy} onChange={time => setDraft({...draft, time})} />
    <Text style={s.label}>По местному времени устройства · {Intl.DateTimeFormat().resolvedOptions().timeZone}</Text>
    <Text style={s.label}>{permissionLabels[store.permission]}</Text>
    {next && <Text style={s.sub}>Следующее по сохранённому расписанию: {next.toLocaleString('ru-RU', {weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'})}</Text>}
    <Text style={s.label}>{Platform.OS === 'web' ? 'Браузерные уведомления работают, пока Forma открыта. Для напоминаний при закрытой странице экспортируй расписание в календарь.' : 'Уведомления планируются на телефоне и не требуют открытой Forma или интернета. Система может задерживать их в режиме энергосбережжения.'}</Text>
    <Action label={store.busy ? 'Сохраняем…' : 'Сохранить напоминания'} icon="bell-outline" disabled={busy || !store.ready} onPress={() => {
      setMessage(null); setError(null);
      void store.save(draft).then(ok => { if (ok) setMessage(draft.enabled ? 'Расписание сохранено.' : 'Напоминания выключены.'); });
    }} />
    <Action label="Проверить уведомление" secondary disabled={busy} onPress={() => void run(async () => { try { await testReminder(); } finally { await store.refreshPermission(); } }, Platform.OS === 'web' ? 'Тестовое уведомление отправлено браузеру.' : 'Тестовое уведомление запланировано через 3 секунды.')} />
    {Platform.OS === 'web' && <>
      <Action label="Экспортировать в календарь" icon="calendar-export" secondary disabled={busy} onPress={() => void run(() => exportCalendar(draft), 'Открой скачанный ICS-файл в календаре и включи уведомления для события.')} />
      <Text style={s.label}>Календарное событие отдельно от Forma. После изменения или выключения расписания измени либо удали его в календаре.</Text>
    </>}
    <Notice text={message} />
    <Notice text={error ?? store.error} error />
    {!store.ready && !store.busy && <Action label="Повторить загрузку напоминаний" secondary onPress={() => void store.activate()} />}
  </View>;
}
