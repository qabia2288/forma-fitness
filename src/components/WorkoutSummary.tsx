import React, { useState } from 'react';
import { View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { Workout } from '../types/fitness';
import { exercises } from '../data/catalog';
import { workoutAchievements, workoutTotals, type Achievement } from '../domain/exerciseProgress';
import { shareSummary } from '../domain/shareSummary';
import { Action, Notice, useDesign } from './design';

function achievementText(a: Achievement): string {
  const name = exercises.find(e => e.id === a.exerciseId)?.name ?? a.exerciseId;
  if (a.kind === 'first') return `${name}: первая запись — ${a.loadKg} кг × ${a.reps}`;
  if (a.kind === 'weight') return `${name}: новый вес — ${a.previous} → ${a.loadKg} кг (${a.reps} повт.)`;
  return `${name}: ${a.previous} → ${a.reps} повт. при ${a.loadKg} кг`;
}
export function WorkoutSummary({ workout, history }: { workout: Workout; history: Workout[] }) {
  const { c, s } = useDesign();
  const [notice, setNotice] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const totals = workoutTotals(workout);
  const achievements = workoutAchievements(workout, history);
  const records = achievements.filter(a => a.kind !== 'first');
  const message = [`FORMA · ${workout.title ?? 'Тренировка'}`, workout.localDay,
    `${totals.minutes === null ? 'Длительность не указана' : `${totals.minutes} мин`} · ${totals.exercises} упражнений · ${totals.working} рабочих подходов`,
    `Записанный внешний объём: ${Math.round(totals.volume)} кг × повторы`, ...achievements.map(achievementText)].join('\n');
  return <View style={[s.card, { backgroundColor: c.soft }]}>
    <View style={s.between}><Text style={{ fontSize: 23, fontWeight: '700', flex: 1 }}>Тренировка сохранена</Text><Icon source="check-circle-outline" size={30} color={c.green} /></View>
    <Text style={{ fontSize: 18, fontWeight: '600' }}>{workout.title ?? 'Тренировка'}</Text>
    <View style={[s.row, { alignItems: 'flex-start' }]}>
      {[[totals.minutes === null ? '—' : `${totals.minutes}`, 'минут'], [`${totals.exercises}`, 'упражнений'], [`${totals.working}`, 'рабочих подходов']].map(([value,label]) => <View key={label} style={{ flex: 1, gap: 5 }}><Text style={{ fontSize: 27, fontWeight: '700', color: c.ink }}>{value}</Text><Text style={s.label}>{label}</Text></View>)}
    </View>
    {!!totals.warmups && <Text style={s.label}>Разминочных подходов: {totals.warmups}</Text>}
    <Text style={s.sub}>Записанный внешний объём: {Math.round(totals.volume).toLocaleString('ru-RU')} кг × повторы</Text>
    <Text style={s.label}>Время включает отдых. Объём учитывает внешний вес рабочих подходов; массу тела не добавляем. Вес гантелей в итогах суммарный.</Text>
    <Text style={{ fontSize: 17, fontWeight: '700' }}>{records.length ? 'Новые личные результаты' : 'Твой результат'}</Text>
    {!achievements.length ? <Text style={s.sub}>Тренировка добавлена в историю. Новый рекорд не обязателен, чтобы занятие было полезным.</Text> : achievements.slice(0, 8).map(a => <Text key={`${a.exerciseId}-${a.kind}-${a.loadKg}`} style={{ color: c.ink, lineHeight: 21 }}>{achievementText(a)}</Text>)}
    {achievements.length > 8 && <Text style={s.label}>Ещё {achievements.length - 8} результатов. Полный список входит в текст для отправки.</Text>}
    <Action label="Поделиться итогом" icon="share-variant-outline" secondary disabled={sharing} onPress={() => {
      setSharing(true); setNotice(null);
      void shareSummary(message).then(setNotice).catch(() => setNotice('Не удалось поделиться. Можно скопировать текст ниже.')).finally(() => setSharing(false));
    }} />
    <Notice text={notice} />
    {notice && <Text selectable style={s.sub}>{message}</Text>}
  </View>;
}
