import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { WorkoutSet } from '../types/fitness';
import type { ExerciseTarget } from '../types/workout';
import { displayedLoad } from '../domain/workoutTargets';
import { useDesign } from './design';

export function WorkoutSetTable({ previous, current, target, onCopy, disabled }: {
  previous: WorkoutSet[]; current: WorkoutSet[]; target: ExerciseTarget;
  onCopy: (set: WorkoutSet) => void; disabled: boolean;
}) {
  const { c, s } = useDesign();
  const text = (set: WorkoutSet | undefined) => set ? `${displayedLoad(set.loadKg, target.weightMode)} кг × ${set.reps}` : '—';
  return <View style={{ gap: 8 }}>
    <View style={s.row}><Text style={[s.label, { width: 32 }]}>№</Text><Text style={[s.label, { flex: 1 }]}>Прошлый раз</Text><Text style={[s.label, { flex: 1 }]}>Сегодня</Text></View>
    {Array.from({ length: Math.max(target.sets, current.length, previous.length) }, (_, i) => <View key={i} style={[s.row, { minHeight: 44, borderTopWidth: 1, borderTopColor: c.line, alignItems: 'center' }]}>
      <Text style={{ width: 32, color: c.muted }}>{i + 1}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Подставить прошлый подход ${i + 1}: ${text(previous[i])}`} disabled={disabled || !previous[i]}
        onPress={() => onCopy(previous[i])} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: previous[i] ? c.green : c.muted, fontSize: 13 }}>{text(previous[i])}</Text>
      </Pressable>
      <Text style={{ flex: 1, fontSize: 13, color: current[i] ? c.ink : c.muted }}>{text(current[i])}{current[i] ? ' ✓' : ''}</Text>
    </View>)}
    <Text style={s.label}>{target.weightMode === 'per-dumbbell' ? 'Вес за одну гантель. ' : ''}Нажми на прошлый результат, чтобы подставить его в форму. Запись добавляется только после сохранения.</Text>
  </View>;
}
