import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { createId } from "../domain/id";
import { exercises, muscleGroup } from "../data/catalog";
import {
  deleteWorkoutPlan,
  loadWorkoutPlans,
  saveWorkoutPlan,
} from "../data/workoutPlansRepository";
import { TargetFields } from "./TargetFields";
import { targetFor } from "../domain/workoutTargets";
import type { ExerciseTargets } from "../types/workout";
import type { RoutinePlan } from "../types/workout";
import { Action, Empty, Field, Notice, RoundButton, Section, Sheet, TogglePill, useDesign } from "./design";

const presetPlans = [
  {
    title: "Всё тело",
    subtitle: "Базовый план на всё тело",
    icon: "human",
    exerciseIds: ["bench", "squat", "row", "ohp", "leg-press", "lateral"],
  },
  {
    title: "Верх тела",
    subtitle: "Грудь, спина, плечи и руки",
    icon: "arm-flex-outline",
    exerciseIds: ["bench", "incline", "row", "lat-pull", "ohp", "biceps", "triceps"],
  },
  {
    title: "Ноги",
    subtitle: "Бёдра, ягодицы и икры",
    icon: "run-fast",
    exerciseIds: ["squat", "deadlift", "leg-press", "leg-curl", "hip-thrust", "calf-raise"],
  },
] as const;

const groups = ["Все", "Грудь", "Спина", "Ноги", "Плечи", "Руки", "Пресс"];

function exerciseNames(ids: string[]): string {
  return ids
    .map((id) => exercises.find((exercise) => exercise.id === id)?.name)
    .filter(Boolean)
    .join(" · ");
}

export function WorkoutPlans({
  busy,
  onStart,
}: {
  busy: boolean;
  onStart: (title: string, exerciseIds: string[], targets?: ExerciseTargets) => void;
}) {
  const { c, s } = useDesign();
  const [plans, setPlans] = useState<RoutinePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editor, setEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [targets, setTargets] = useState<ExerciseTargets>({});
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("Все");
  const [problem, setProblem] = useState<string | null>(null);
  const [remove, setRemove] = useState<RoutinePlan | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setPlans(await loadWorkoutPlans());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить планы");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visibleExercises = useMemo(
    () =>
      exercises.filter(
        (exercise) =>
          (group === "Все" || muscleGroup[exercise.id] === group) &&
          exercise.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [group, query],
  );

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setSelected([]);
    setTargets({});
    setQuery("");
    setGroup("Все");
    setProblem(null);
    setEditor(true);
  };

  const openEdit = (plan: RoutinePlan) => {
    setEditingId(plan.id);
    setTitle(plan.title);
    setSelected(plan.exerciseIds);
    setTargets(plan.targets ?? {});
    setQuery("");
    setGroup("Все");
    setProblem(null);
    setEditor(true);
  };

  const toggleExercise = (id: string) => {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length >= 20
          ? current
          : [...current, id],
    );
  };

  const save = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setProblem("Добавьте название плана");
      return;
    }
    if (!selected.length) {
      setProblem("Выберите хотя бы одно упражнение");
      return;
    }
    setSaving(true);
    setProblem(null);
    const previous = plans.find((plan) => plan.id === editingId);
    const now = new Date().toISOString();
    try {
      setPlans(
        await saveWorkoutPlan({
          id: editingId ?? createId(),
          title: cleanTitle,
          exerciseIds: selected,
          targets: Object.fromEntries(selected.map(id => [id, targetFor(targets, id)])),
          createdAt: previous?.createdAt ?? now,
          updatedAt: now,
        }),
      );
      setEditor(false);
      setMessage(`План «${cleanTitle}» сохранён`);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Не удалось сохранить план");
    } finally {
      setSaving(false);
    }
  };

  const removeSavedPlan = async () => {
    if (!remove) return;
    setSaving(true);
    try {
      setPlans(await deleteWorkoutPlan(remove.id));
      setMessage(`План «${remove.title}» удалён`);
      setRemove(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось удалить план");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Notice text={error} error />
      <Notice text={message} />
      <Section title="Мои планы" action="Создать" onPress={openCreate} />
      {loading ? (
        <Notice text="Загружаем сохранённые планы…" />
      ) : plans.length ? (
        <View style={s.stack}>
          {plans.map((plan) => (
            <View key={plan.id} style={s.card}>
              <View style={s.between}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontSize: 18, fontWeight: "700", color: c.ink }}>
                    {plan.title}
                  </Text>
                  <Text style={s.label} numberOfLines={3}>
                    {exerciseNames(plan.exerciseIds)}
                  </Text>
                  <Text style={s.label} numberOfLines={2}>{plan.exerciseIds.map(id => {
                    const t = targetFor(plan.targets, id);
                    return `${t.sets} × ${t.minReps === t.maxReps ? t.minReps : `${t.minReps}–${t.maxReps}`}`;
                  }).join(' · ')}</Text>
                </View>
                <Icon source="bookmark-check-outline" size={24} color={c.green} />
              </View>
              <View style={[s.row, { alignItems: "center" }]}> 
                <Action
                  label="Начать"
                  icon="play"
                  small
                  disabled={busy || saving}
                  onPress={() => onStart(plan.title, plan.exerciseIds, plan.targets)}
                />
                <RoundButton
                  icon="pencil-outline"
                  label={`Изменить план ${plan.title}`}
                  disabled={saving}
                  onPress={() => openEdit(plan)}
                />
                <RoundButton
                  icon="delete-outline"
                  label={`Удалить план ${plan.title}`}
                  disabled={saving}
                  onPress={() => setRemove(plan)}
                />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={s.card}>
          <Empty
            icon="bookmark-plus-outline"
            title="Сохрани свой первый план"
            body="Выбери упражнения один раз — потом тренировку можно будет начать в одно нажатие."
          />
        </View>
      )}

      <Section title="Готовые планы" />
      <View style={s.stack}>
        {presetPlans.map((plan) => (
          <View key={plan.title} style={[s.card, { padding: 16 }]}> 
            <View style={s.between}>
              <View style={[s.row, { flex: 1 }]}> 
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 15,
                    backgroundColor: c.soft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon source={plan.icon} size={24} color={c.green} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontSize: 17, fontWeight: "700", color: c.ink }}>
                    {plan.title}
                  </Text>
                  <Text style={s.label}>{plan.subtitle}</Text>
                </View>
              </View>
              <Action
                label="Начать"
                small
                disabled={busy || saving}
                onPress={() => onStart(plan.title, [...plan.exerciseIds])}
              />
            </View>
            <Text style={s.label} numberOfLines={2}>
              {exerciseNames([...plan.exerciseIds])}
            </Text>
          </View>
        ))}
      </View>

      <Sheet
        visible={editor}
        title={editingId ? "Изменить план" : "Новый план"}
        onClose={() => setEditor(false)}
      >
        <Field
          label="Название плана"
          value={title}
          onChange={setTitle}
          placeholder="Например, Понедельник"
          disabled={saving}
        />
        <Text style={s.label}>Упражнения · выбрано {selected.length}</Text>
        <View style={[s.row, { flexWrap: "wrap" }]}> 
          {selected.map((id) => (
            <TogglePill
              key={id}
              label={exercises.find((exercise) => exercise.id === id)?.name ?? id}
              selected
              onPress={() => toggleExercise(id)}
            />
          ))}
        </View>
        {selected.map(id => {
          const exercise = exercises.find(e => e.id === id)!;
          return <View key={`target-${id}`} style={[s.card, { padding: 12 }]}>
            <Text style={{ fontWeight: '600' }}>{exercise.name}</Text>
            <TargetFields target={targetFor(targets, id)} dumbbell={exercise.equipment === 'dumbbell'} disabled={saving}
              onChange={target => setTargets(current => ({ ...current, [id]: target }))} />
          </View>;
        })}
        <Field
          label="Поиск упражнения"
          value={query}
          onChange={setQuery}
          placeholder="Например, жим"
          disabled={saving}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {groups.map((item) => (
            <TogglePill
              key={item}
              label={item}
              selected={group === item}
              onPress={() => setGroup(item)}
            />
          ))}
        </ScrollView>
        <View style={{ gap: 2 }}>
          {visibleExercises.map((exercise) => {
            const isSelected = selected.includes(exercise.id);
            return (
              <Pressable
                key={exercise.id}
                accessibilityRole="button"
                accessibilityLabel={`${isSelected ? "Убрать" : "Добавить"} ${exercise.name}`}
                onPress={() => toggleExercise(exercise.id)}
                style={({ pressed }) => ({
                  minHeight: 54,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 13,
                  backgroundColor: isSelected ? c.soft : "transparent",
                  opacity: pressed ? 0.75 : 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                })}
              >
                <Icon
                  source={isSelected ? "check-circle" : "plus-circle-outline"}
                  size={22}
                  color={isSelected ? c.green : c.muted}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontWeight: "600", color: c.ink }}>
                    {exercise.name}
                  </Text>
                  <Text style={s.label}>
                    {muscleGroup[exercise.id]} · {exercise.equipment === "bodyweight" ? "вес тела" : exercise.equipment === "barbell" ? "штанга" : exercise.equipment === "dumbbell" ? "гантели" : "тренажёр"}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Notice text={problem} error />
        <Action
          label={saving ? "Сохраняем…" : editingId ? "Сохранить изменения" : "Сохранить план"}
          disabled={saving || !title.trim() || !selected.length}
          onPress={() => void save()}
        />
      </Sheet>

      <Sheet
        visible={!!remove}
        title="Удалить план?"
        onClose={() => setRemove(null)}
      >
        <Text style={s.sub}>
          «{remove?.title}» исчезнет из сохранённых планов. История уже выполненных тренировок останется.
        </Text>
        <Action
          label="Удалить план"
          disabled={saving}
          onPress={() => void removeSavedPlan()}
        />
      </Sheet>
    </>
  );
}
