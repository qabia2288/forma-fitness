import React from 'react';
import { View } from 'react-native';
import { Text } from 'react-native-paper';
import { Field, TogglePill, useDesign } from './design';
import type { ExerciseTarget } from '../types/workout';

export function TargetFields({ target, dumbbell, onChange, disabled = false }: {
  target: ExerciseTarget; dumbbell: boolean; onChange: (target: ExerciseTarget) => void; disabled?: boolean;
}) {
  const { s } = useDesign();
  const value = (n: number) => Number.isFinite(n) ? String(n) : '';
  const field = (key: 'sets' | 'minReps' | 'maxReps', text: string) => <Field label={text} number disabled={disabled}
    style={{ flex: 1 }} value={value(target[key])} onChange={v => onChange({ ...target, [key]: v.trim() ? Number(v.replace(',', '.')) : NaN })} />;
  return <View style={{ gap: 10 }}>
    <View style={[s.row, { alignItems: 'flex-start' }]}>
      {field('sets', 'Подходы')}{field('minReps', 'Повторы от')}{field('maxReps', 'До')}
    </View>
    {dumbbell && <><Text style={s.label}>Как вводить вес гантелей</Text><View style={[s.row, { flexWrap: 'wrap' }]}>
      <TogglePill label="Общий вес" selected={target.weightMode === 'total'} onPress={() => { if (!disabled) onChange({ ...target, weightMode: 'total' }); }} />
      <TogglePill label="За одну гантель" selected={target.weightMode === 'per-dumbbell'} onPress={() => { if (!disabled) onChange({ ...target, weightMode: 'per-dumbbell' }); }} />
    </View><Text style={s.label}>При вводе за одну гантель в журнале сохраняется суммарный вес пары. Для упражнения с одной гантелью выбирай «Общий вес».</Text></>}
  </View>;
}
