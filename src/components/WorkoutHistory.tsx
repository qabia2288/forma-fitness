import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { Action, Empty, Field, Notice, Sheet, TogglePill, useDesign } from "./design";
import { useFitnessStore } from "../store/useFitnessStore";
import { localDay, parseDay, parseInput } from "../domain/day";
import { calendarWorkouts, monthStart } from "../domain/workoutCalendar";
import { WorkoutCalendar } from "./WorkoutCalendar";
import { changeSet } from "../data/database";
import { useDiaryStore } from "../store/useDiaryStore";
import { formatCount } from "../domain/format";
import { WorkoutSummary } from "./WorkoutSummary";
import { exercises } from "../data/catalog";
import type { Workout, WorkoutSet } from "../types/fitness";

export function WorkoutHistory() {
  const { c, s } = useDesign();
  const { summary, busy, error, refresh } = useFitnessStore();
  const [selected, setSelected] = useState<Workout | null>(null);
  const [editing, setEditing] = useState<WorkoutSet | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [month, setMonth] = useState(() => monthStart(localDay()));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(30);

  const changeMonth = (value: string) => {
    setMonth(value); setSelectedDay(null); setVisibleCount(30);
  };
  const changeDay = (value: string | null) => {
    setSelectedDay(value); setVisibleCount(30);
  };

  const update = async (set: WorkoutSet, deleting = false) => {
    if (!selected || saving) return;
    setSaving(true);
    setProblem(null);
    setMessage(null);
    try {
      const updated = await changeSet(selected.id, set.id, deleting ? null : {
        ...set,
        loadKg: parseInput(weight, "Вес", 0, 1000),
        reps: parseInput(reps, "Повторения", 1, 100, true),
      });
      setSelected(updated);
      setEditing(null);
      setRemove(null);
      setMessage(deleting ? "Подход удалён" : "Изменения сохранены");
      await refresh();
      await useDiaryStore.getState().refresh();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Не удалось сохранить изменения");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!summary) {
    return (
      <View style={s.stack}>
        <Notice text={error ?? "Загружаем историю тренировок…"} error={!!error} />
        {error && (
          <Action label="Повторить" disabled={busy} onPress={() => void refresh()} />
        )}
      </View>
    );
  }

  const completed = summary.workouts.filter((workout) => workout.status === "completed");
  const displayed = view === 'calendar' ? calendarWorkouts(completed, month, selectedDay) : [...completed].sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  return (
    <>
      <Notice text={error} error />
      <Text style={{ fontSize: 22, fontWeight: "800", color: c.ink }}>
        История тренировок
      </Text>
      <Text style={s.sub}>
        Здесь сохраняются завершённые тренировки. Нажми на запись, чтобы открыть все подходы.
      </Text>
      <View style={s.row}>
        <TogglePill label="Календарь" selected={view === 'calendar'} onPress={() => { setView('calendar'); setVisibleCount(30); }} />
        <TogglePill label="Список" selected={view === 'list'} onPress={() => { setView('list'); setVisibleCount(30); }} />
      </View>
      {view === 'calendar' && <>
        <WorkoutCalendar workouts={completed} month={month} selectedDay={selectedDay} onMonth={changeMonth} onDay={changeDay} />
        <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: '700', color: c.ink }}>{selectedDay ? parseDay(selectedDay).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Тренировки за месяц'}</Text>
      </>}
      {!completed.length ? (
        <View style={s.card}>
          <Empty
            icon="history"
            title="История пока пустая"
            body="Заверши первую тренировку — она появится здесь автоматически."
          />
        </View>
      ) : !displayed.length ? (
        <Text style={s.sub}>{selectedDay ? 'За этот день нет завершённых тренировок.' : 'В этом месяце пока нет завершённых тренировок.'} Выбери другую дату или открой список.</Text>
      ) : (
        <View style={s.stack}>
          {displayed.length > visibleCount && (
            <Text style={s.label}>Показано {visibleCount} из {displayed.length} тренировок</Text>
          )}
          {displayed.slice(0, visibleCount).map((workout) => {
            const workingSets = workout.sets.filter((set) => set.kind === "working").length;
            const title = workout.title ?? "Тренировка";
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Открыть ${title}, ${workout.localDay}`}
                key={workout.id}
                onPress={() => { setSelected(workout); setEditing(null); setRemove(null); setProblem(null); setMessage(null); }}
                style={({ pressed }) => [s.card, { opacity: pressed ? 0.78 : 1 }]}
              >
                <View style={s.between}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={{ fontSize: 18, fontWeight: "700", color: c.ink }}>
                      {title}
                    </Text>
                    <Text style={s.label}>
                      {parseDay(workout.localDay).toLocaleDateString("ru-RU", {
                        day: "numeric",
                        month: "long",
                      })}
                      {" · "}
                      {formatCount(workingSets, [
                        "рабочий подход",
                        "рабочих подхода",
                        "рабочих подходов",
                      ])}
                    </Text>
                  </View>
                  <Icon source="chevron-right" size={23} color={c.green} />
                </View>
              </Pressable>
            );
          })}
          {displayed.length > visibleCount && <Action label="Показать ещё" secondary onPress={() => setVisibleCount(count => count + 30)} />}
        </View>
      )}
      <Sheet
        visible={!!selected}
        title={selected?.title ?? "Тренировка"}
        onClose={() => { if (!saving) setSelected(null); }}
      >
        <Text style={s.sub}>
          {selected?.localDay} · оценка усилия: {selected?.sessionRpe ?? "не указана"}
        </Text>
        {selected && <WorkoutSummary workout={selected} history={summary?.workouts ?? []} />}
        <Notice text={problem} error />
        <Notice text={message} />
        {selected?.sets.map((set) => (
          <View key={set.id} style={[s.card, { backgroundColor: c.bg }]}>
            {(() => {
              const exercise = exercises.find((item) => item.id === set.exerciseId);
              const loadLabel = exercise?.equipment === "bodyweight" ? "Доп. вес" : "Вес";
              return (
                <>
                  <Text style={{ fontWeight: "700", color: c.ink }}>
                    {exercise?.name ?? "Упражнение"}
                  </Text>
                  <Text>
                    {loadLabel}: {set.loadKg} кг × {set.reps}
                    {set.kind === "warmup" ? " · разминка" : ""}
                  </Text>
                </>
              );
            })()}
            {set.rpe !== null && <Text style={s.label}>Усилие: {set.rpe}/10</Text>}
            {editing?.id === set.id ? (
              <>
                <Field label={exercises.find((e) => e.id === set.exerciseId)?.loadMode === "bodyweight" ? "Дополнительный вес, кг" : "Вес, кг"} value={weight} onChange={setWeight} number disabled={saving} />
                <Field label="Повторения" value={reps} onChange={setReps} number disabled={saving} />
                <Action label={saving ? "Сохраняем…" : "Сохранить изменения"} disabled={saving} onPress={() => void update(set)} />
                <Action label="Отмена" secondary disabled={saving} onPress={() => { setEditing(null); setProblem(null); }} />
              </>
            ) : remove === set.id ? (
              <>
                <Text style={s.sub}>Удалить этот подход? Статистика будет пересчитана.</Text>
                <Action label="Подтвердить удаление" disabled={saving} onPress={() => void update(set, true)} />
                <Action label="Отмена" secondary disabled={saving} onPress={() => { setRemove(null); setProblem(null); }} />
              </>
            ) : (
              <View style={[s.row, { flexWrap: "wrap" }]}>
                <Action label="Исправить" small secondary disabled={saving} onPress={() => {
                  setEditing(set); setRemove(null); setWeight(String(set.loadKg)); setReps(String(set.reps)); setProblem(null); setMessage(null);
                }} />
                {(selected?.sets.length ?? 0) > 1 && <Action label="Удалить" small secondary disabled={saving} onPress={() => { setRemove(set.id); setEditing(null); setProblem(null); setMessage(null); }} />}
              </View>
            )}
          </View>
        ))}
      </Sheet>
    </>
  );
}
