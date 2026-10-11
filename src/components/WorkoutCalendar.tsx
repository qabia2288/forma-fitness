import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Action, RoundButton, useDesign } from './design';
import { localDay, parseDay } from '../domain/day';
import { calendarStats, monthCells, monthStart, shiftMonth } from '../domain/workoutCalendar';
import { formatCount } from '../domain/format';
import type { Workout } from '../types/fitness';

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export function WorkoutCalendar({ workouts, month, selectedDay, onMonth, onDay }: {
  workouts: Workout[]; month: string; selectedDay: string | null;
  onMonth: (month: string) => void; onDay: (day: string | null) => void;
}) {
  const { c, s } = useDesign();
  const today = localDay();
  const currentMonth = monthStart(today);
  const stats = useMemo(() => calendarStats(workouts, month), [workouts, month]);
  const cells = useMemo(() => monthCells(month), [month]);
  const earliest = workouts.reduce((value, w) => w.status === 'completed' && w.localDay < value ? w.localDay : value, today);
  const title = parseDay(month).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  return <View style={[s.card, { padding: 14 }]}>
    <View style={s.between}>
      <RoundButton icon="chevron-left" label="Предыдущий месяц" disabled={month <= monthStart(earliest)} onPress={() => onMonth(shiftMonth(month, -1))} />
      <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', color: c.ink, textTransform: 'capitalize' }}>{title}</Text>
      <RoundButton icon="chevron-right" label="Следующий месяц" disabled={month >= currentMonth} onPress={() => onMonth(shiftMonth(month, 1))} />
    </View>
    <Text style={[s.label, { textAlign: 'center' }]}>{formatCount(stats.sessions, ['тренировка', 'тренировки', 'тренировок'])} · {formatCount(stats.days, ['день с занятиями', 'дня с занятиями', 'дней с занятиями'])}</Text>
    <View style={{ flexDirection: 'row' }}>{weekdays.map(day => <Text key={day} style={[s.label, { width: '14.2857%', textAlign: 'center' }]}>{day}</Text>)}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {cells.map((day, index) => {
        if (!day) return <View key={`blank-${index}`} style={{ width: '14.2857%', height: 54 }} />;
        const count = stats.counts.get(day) ?? 0;
        const chosen = day === selectedDay;
        const future = day > today;
        const isToday = day === today;
        return <Pressable key={day} accessibilityRole="button" accessibilityState={{ selected: chosen, disabled: future }} disabled={future}
          accessibilityLabel={`${parseDay(day).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}${isToday ? ', сегодня' : ''}, ${formatCount(count, ['тренировка', 'тренировки', 'тренировок'])}`}
          onPress={() => onDay(chosen ? null : day)} style={({ pressed }) => ({ width: '14.2857%', minHeight: 54, padding: 3, opacity: future ? 0.3 : pressed ? 0.7 : 1 })}>
          <View style={{ flex: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 3, backgroundColor: chosen ? c.green : count ? c.soft : 'transparent', borderWidth: 1, borderColor: isToday ? c.green : 'transparent' }}>
            <Text style={{ color: chosen ? c.onAccent : c.ink, fontSize: 16, fontWeight: count || isToday ? '700' : '400' }}>{Number(day.slice(-2))}</Text>
            {count ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}><View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: chosen ? c.onAccent : c.green }} />{count > 1 ? <Text style={{ fontSize: 10, color: chosen ? c.onAccent : c.green }}>{count}</Text> : null}</View> : <View style={{ height: 4 }} />}
          </View>
        </Pressable>;
      })}
    </View>
    <Text style={s.label}>Точка — завершённая тренировка. Рамка — сегодня. Дни без записей не считаем пропусками.</Text>
    <Text style={s.label}>За месяц: {formatCount(stats.workingSets, ['рабочий подход', 'рабочих подхода', 'рабочих подходов'])}</Text>
    <View style={[s.row, { flexWrap: 'wrap' }]}>
      <Action label="Весь месяц" small secondary disabled={!selectedDay} onPress={() => onDay(null)} />
      <Action label="Сегодня" small secondary onPress={() => { onMonth(currentMonth); onDay(today); }} />
    </View>
  </View>;
}
