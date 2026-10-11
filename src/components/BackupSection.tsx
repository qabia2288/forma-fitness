import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Action, Notice, Section, Sheet, useDesign } from './design';
import { exportBackup, restoreBackup } from '../data/backupRepository';
import { chooseBackup, downloadBackup } from '../domain/backupFiles';
import { parseBackup, type Backup } from '../domain/backup';
import { getDataScope } from '../auth/dataScope';
import { useFitnessStore } from '../store/useFitnessStore';
import { useDiaryStore } from '../store/useDiaryStore';
import { readLegacyBackup } from '../data/legacyBackup';

export function BackupSection() {
  const { s } = useDesign();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{raw: string; value: Backup; scope: string} | null>(null);
  const supported = Platform.OS === 'web';
  const problem = (e: unknown) => setError(e instanceof Error ? e.message : 'Не удалось обработать копию. Повторите попытку.');
  async function run(kind: 'export' | 'choose' | 'legacy') {
    if (busy) return;
    setBusy(true); setNotice(null); setError(null);
    const scope = getDataScope();
    try {
      if (kind === 'export') {
        const raw = await exportBackup();
        if (getDataScope() !== scope) throw new Error('Аккаунт изменился. Повторите действие.');
        await downloadBackup(raw);
        setNotice('Файл подготовлен для скачивания. Сохрани его в надёжном месте.');
      } else {
        const raw = kind === 'legacy' ? await readLegacyBackup() : await chooseBackup();
        if (raw === null) return;
        if (getDataScope() !== scope) throw new Error('Аккаунт изменился. Выберите файл заново.');
        setPending({ raw, value: parseBackup(raw), scope });
      }
    } catch (e) { problem(e); } finally { setBusy(false); }
  }
  async function restore() {
    if (!pending || busy) return;
    setBusy(true); setError(null);
    try {
      const counts = await restoreBackup(pending.raw, pending.scope);
      setPending(null);
      setNotice(`Восстановлено записей: ${counts.added}. Совпадений пропущено: ${counts.skipped}.`);
      await Promise.all([useFitnessStore.getState().refresh(), useDiaryStore.getState().refresh()]);
    } catch (e) { problem(e); } finally { setBusy(false); }
  }
  return <>
    <View style={s.card}>
      <Section title="Резервная копия" />
      <Text style={s.sub}>Завершённые тренировки, питание, вода, активность, вес тела и твои планы — в одном JSON-файле.</Text>
      <Text style={s.label}>Копия содержит личные записи без шифрования. В неё не входят пароль, данные входа, текущая тренировка, настройки профиля и результаты игры.</Text>
      <Action label={busy ? 'Обрабатываем…' : 'Скачать копию'} icon="download" disabled={busy || !supported} onPress={() => void run('export')} />
      <Action label="Восстановить из файла" icon="upload" secondary disabled={busy || !supported} onPress={() => void run('choose')} />
      {!supported && <Text style={s.label}>Работа с файлами доступна в веб-версии Forma.</Text>}
      {!supported && getDataScope() !== 'guest' && <>
        <Text style={s.sub}>Занимался в старой версии приложения? Перенеси завершённые тренировки и дневник этого аккаунта с телефона в облако. Исходные записи останутся на телефоне; незавершённая тренировка и настройки не переносятся.</Text>
        <Action label="Перенести старые записи телефона" secondary disabled={busy} onPress={() => void run('legacy')} />
      </>}
      <Notice text={notice} />
      {!pending && <Notice text={error} error />}
    </View>
    <Sheet visible={!!pending} title="Восстановить дневник?" onClose={() => { if (!busy) { setPending(null); setError(null); } }}>
      {pending && <>
        <Text style={s.sub}>Копия от {new Date(pending.value.createdAt).toLocaleString('ru-RU')}</Text>
        <Text style={s.sub}>Тренировок: {pending.value.workouts.length}{'\n'}Дней дневника: {pending.value.days.length}{'\n'}Записей веса: {pending.value.weights.length}{'\n'}Планов: {pending.value.plans.length}</Text>
        <Text style={s.sub}>Добавим отсутствующие записи в текущий {pending.scope === 'guest' ? 'гостевой дневник' : 'аккаунт'}. Существующие тренировки и планы с тем же ID, дни дневника и вес на ту же дату сохраним без изменений. Для восстановления сначала заверши текущую тренировку.</Text>
        <Notice text={error} error />
        <Action label={busy ? 'Восстанавливаем…' : 'Добавить записи'} disabled={busy} onPress={() => void restore()} />
        <Action label="Отмена" secondary disabled={busy} onPress={() => { setPending(null); setError(null); }} />
      </>}
    </Sheet>
  </>;
}
