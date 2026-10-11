import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Workout } from '../types/fitness';
import { exercises } from '../data/catalog';
import { exercisePoints, exerciseRecords, exerciseSessions, eligibleSets, bestSet } from '../domain/exerciseProgress';
import { localDay, parseDay, shiftDay } from '../domain/day';
import { Action, Empty, Field, Sheet, TogglePill, useDesign } from './design';

export function ExerciseProgress({ workouts }: { workouts: Workout[] }) {
  const { c, s } = useDesign();
  const logged = useMemo(() => exercises.filter(e => exerciseSessions(workouts, e.id).length), [workouts]);
  const [exerciseId, setExerciseId] = useState(logged[0]?.id ?? 'bench');
  const exercise = exercises.find(e => e.id === exerciseId)!;
  const sessions = useMemo(() => exerciseSessions(workouts, exerciseId), [workouts, exerciseId]);
  const lastSession = sessions.at(-1);
  const latestSet = bestSet(lastSession ? eligibleSets(lastSession, exerciseId) : []);
  const [chosenLoad, setChosenLoad] = useState<number | null>(null);
  const load = chosenLoad ?? latestSet?.loadKg ?? 0;
  const [metric, setMetric] = useState<'weight' | 'reps'>('weight');
  const [range, setRange] = useState<30 | 90 | null>(90);
  const [selected, setSelected] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState('');
  const records = exerciseRecords(workouts, exerciseId, load);
  const filtered = range ? workouts.filter(w => w.localDay >= shiftDay(localDay(), -(range - 1))) : workouts;
  const points = exercisePoints(filtered, exerciseId, metric, load);
  const shown = points.slice(-12);
  const point = shown.find(p => p.workoutId === selected) ?? shown.at(-1);
  const max = Math.max(1, ...shown.map(p => p.value));
  const old = points.at(-2), latest = points.at(-1);
  const loads = [...new Set(sessions.flatMap(w => eligibleSets(w, exerciseId).map(set => set.loadKg)))].sort((a,b) => b-a);
  const day = (d: string) => parseDay(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const weightLabel = exercise.equipment === 'bodyweight' ? 'доп. вес' : 'общий вес';
  return <View style={s.card}>
    <Text style={{ fontSize: 20, fontWeight: '700', color: c.ink }}>Твои результаты</Text>
    <View style={s.between}><Text style={{ flex: 1, fontSize: 18, fontWeight: '600' }}>{exercise.name}</Text>
      <Action label="Выбрать" small secondary onPress={() => { setQuery(''); setPicker(true); }} /></View>
    <View style={[s.row, { flexWrap: 'wrap' }]}>
      <TogglePill label="Вес" selected={metric === 'weight'} onPress={() => { setMetric('weight'); setSelected(null); }} />
      <TogglePill label="Повторения" selected={metric === 'reps'} onPress={() => { setMetric('reps'); setSelected(null); }} />
    </View>
    {metric === 'reps' && <><Text style={s.label}>Сравниваем повторения при {load} кг · {weightLabel}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {loads.map(kg => <TogglePill key={kg} label={kg === 0 && exercise.equipment === 'bodyweight' ? 'Без доп. веса' : `${kg} кг`} selected={kg === load} onPress={() => { setChosenLoad(kg); setSelected(null); }} />)}
      </ScrollView></>}
    <View style={[s.row, { flexWrap: 'wrap' }]}>{([30,90,null] as const).map(days => <TogglePill key={days ?? 'all'} label={days ? `${days} дней` : 'Всё время'} selected={range === days} onPress={() => { setRange(days); setSelected(null); }} />)}</View>
    {!points.length ? <Empty icon="chart-line" title="Пока нечего сравнивать" body={sessions.length ? 'За выбранный период и вес нет рабочих подходов. Измени фильтр.' : 'Заверши тренировку с этим упражнением — появятся результаты.'} /> : <>
      <Text style={s.label}>{shown.length} последних тренировок в выбранном периоде · {metric === 'weight' ? `максимальный ${weightLabel}` : 'лучшее число повторений при выбранном весе'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, alignItems: 'flex-end', minWidth: '100%' }}>
        {shown.map(p => <Pressable key={p.workoutId} accessibilityRole="button" accessibilityState={{ selected: point?.workoutId === p.workoutId }}
          accessibilityLabel={`${day(p.day)}: ${p.value} ${metric === 'weight' ? 'кг' : 'повторений'}`} onPress={() => setSelected(p.workoutId)}
          style={{ flex: 1, minWidth: 46, maxWidth: 90, alignItems: 'center', gap: 8, paddingVertical: 8 }}>
          <Text style={{ fontSize: 12, color: c.ink }}>{p.value}</Text>
          <View style={{ height: 120, justifyContent: 'flex-end', width: '100%' }}><View style={{ height: Math.max(4, p.value / max * 120), borderRadius: 8, backgroundColor: c.green, opacity: point?.workoutId === p.workoutId ? 1 : 0.4 }} /></View>
          <Text style={{ fontSize: 10, color: c.muted }}>{day(p.day)}</Text>
        </Pressable>)}
      </ScrollView>
      {point && <Text style={{ color: c.ink, fontWeight: '600' }}>{day(point.day)}: {point.set.loadKg} кг × {point.set.reps} · {weightLabel}</Text>}
      {old && latest && <Text style={s.sub}>Последние две записи: {old.value} → {latest.value} {metric === 'weight' ? 'кг' : 'повт.'}{metric === 'reps' ? ` при ${load} кг` : ''}</Text>}
      {points.length === 1 && <Text style={s.sub}>Первая точка есть. После следующей тренировки появится сравнение.</Text>}
    </>}
    {!!records.heaviest && <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
      <Text style={{ fontWeight: '700', fontSize: 16 }}>Лучшие результаты за всё время</Text>
      <Text>Максимальный {weightLabel}: {records.heaviest.loadKg} кг × {records.heaviest.reps}</Text>
      {records.repsAtLoad && <Text>При {load} кг: {records.repsAtLoad.reps} повторений</Text>}
    </View>}
    <Text style={s.label}>Только рабочие подходы завершённых тренировок. Вес гантелей отображается суммарно, даже если в тренировке вводился за одну. Это записанные результаты, а не оценка максимальной силы.</Text>
    <Sheet visible={picker} title="Выбрать упражнение" onClose={() => setPicker(false)}>
      <Field label="Поиск упражнения" value={query} onChange={setQuery} placeholder="Например, жим" />
      <Text style={s.label}>Упражнения с завершёнными тренировками</Text>
      {logged.filter(e => e.name.toLowerCase().includes(query.trim().toLowerCase())).map(e => <Action key={e.id} label={e.name} secondary
        onPress={() => { setExerciseId(e.id); setChosenLoad(null); setSelected(null); setMetric(e.equipment === 'bodyweight' ? 'reps' : 'weight'); setPicker(false); }} />)}
      {!logged.filter(e => e.name.toLowerCase().includes(query.trim().toLowerCase())).length && <Text style={s.sub}>Нет подходящих записей. Сначала заверши тренировку с нужным упражнением.</Text>}
    </Sheet>
  </View>;
}
