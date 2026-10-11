import React, { useEffect, useState, useRef } from "react";
import { AppState, Pressable, ScrollView, View } from "react-native";
import { Icon, Text, ProgressBar } from "react-native-paper";
import { createId } from "../domain/id";
import { Action, Empty, Field, Notice, RoundButton, Section, Sheet, TogglePill, useDesign } from "../components/design";
import { WorkoutHistory } from "../components/WorkoutHistory";
import { WorkoutPlans } from "../components/WorkoutPlans";
import { exercises, muscleGroup } from "../data/catalog";
import { parseInput } from "../domain/day";
import { formatCount } from "../domain/format";
import { useWorkoutStore } from "../store/useWorkoutStore";
import { useFitnessStore } from "../store/useFitnessStore";
import { TargetFields } from '../components/TargetFields';
import { WorkoutSetTable } from '../components/WorkoutSetTable';
import { targetFor, workingSets, previousSets, nextExercise, displayedLoad, storedLoad } from '../domain/workoutTargets';
import type { ExerciseTargets, ExerciseTarget } from '../types/workout';
import type { Workout, WorkoutSet } from "../types/fitness";
import { WorkoutSummary } from '../components/WorkoutSummary';

const quickPlans = [
  {
    id: "full-body",
    title: "Всё тело",
    subtitle: "6 упражнений · примерно 45 минут",
    icon: "human",
    exercises: ["bench", "squat", "row", "ohp", "leg-press", "lateral"],
  },
  {
    id: "upper-body",
    title: "Верх тела",
    subtitle: "Грудь, спина, плечи и руки",
    icon: "arm-flex-outline",
    exercises: ["bench", "incline", "row", "lat-pull", "ohp", "biceps", "triceps"],
  },
  {
    id: "lower-body",
    title: "Ноги",
    subtitle: "Бёдра, ягодицы и икры",
    icon: "run-fast",
    exercises: ["squat", "deadlift", "leg-press", "leg-curl", "hip-thrust", "calf-raise"],
  },
] as const;

export function WorkoutScreen() {
  const [completedWorkout, setCompletedWorkout] = useState<Workout | null>(null);
  const { c, s } = useDesign();
  const scroll = useRef<ScrollView>(null);
  const store = useWorkoutStore();
  const { workout, busy, error, hydrated } = store;
  const fitness = useFitnessStore();
  const [replacing, setReplacing] = useState<string | null>(null);
  const [targetEditor, setTargetEditor] = useState(false);
  const [draftTarget, setDraftTarget] = useState<ExerciseTarget>(targetFor(undefined, ''));
  const [picker, setPicker] = useState(false),
    [query, setQuery] = useState(""),
    [group, setGroup] = useState("Все");
  const [exerciseId, setExercise] = useState(""),
    [weight, setWeight] = useState(""),
    [reps, setReps] = useState(""),
    [rpe, setRpe] = useState("");
  const [warmup, setWarmup] = useState(false),
    [advanced, setAdvanced] = useState(false),
    [pain, setPain] = useState(false),
    [technique, setTechnique] = useState(true);
  const [editing, setEditing] = useState<string | null>(null),
    [remove, setRemove] = useState<WorkoutSet | null>(null),
    [finish, setFinish] = useState(false);
  const [problem, setProblem] = useState<string | null>(null),
    [message, setMessage] = useState<string | null>(null),
    [now, setNow] = useState(Date.now());
  const [sessionEffort, setSessionEffort] = useState("");
  const [view, setView] = useState<"session" | "history" | "plans">("session");
  const switchView = (next: "session" | "history" | "plans") => {
    if (next !== "session") {
      setPicker(false);
      setFinish(false);
      setRemove(null);
    }
    setView(next);
  };
  useEffect(() => {
    void store.hydrate();
  }, []);
  useEffect(() => {
    if (!workout?.restEndsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(Date.now());
    });
    return () => {
      clearInterval(timer);
      app.remove();
    };
  }, [workout?.restEndsAt]);
  useEffect(() => {
    if (workout && !exerciseId) {
      const id =
        workout.sets.at(-1)?.exerciseId ?? workout.plannedExercises?.[0];
      if (id) setExercise(id);
    }
  }, [workout?.id]);
  const lastWorkout = fitness.summary?.workouts.find(
    (w) => w.status === "completed",
  );
  const exercise = exercises.find((e) => e.id === exerciseId);
  const target = targetFor(workout?.targets, exerciseId);
  const previous = previousSets(fitness.summary?.workouts ?? [], exerciseId);
  const current = workout ? workingSets(workout, exerciseId) : [];
  const next = workout ? nextExercise(workout, exerciseId) : undefined;
  const fillValues = (set: WorkoutSet, mode = target.weightMode) => {
    setWeight(String(displayedLoad(set.loadKg, mode)));
    setReps(String(set.reps));
    setRpe(''); setWarmup(false); setPain(false); setTechnique(true); setEditing(null);
    setProblem(null);
  };
  const choose = async (id: string) => {
    if (replacing) {
      if (!(await store.replace(replacing, id))) return;
      setReplacing(null);
    } else await store.choose(id);
    if (useWorkoutStore.getState().error) return;
    setExercise(id);
    setPicker(false);
    setEditing(null);
    setProblem(null);
    const selectedWorkout = useWorkoutStore.getState().workout;
    const last = selectedWorkout?.sets.filter(x => x.exerciseId === id && x.kind === 'working').at(-1)
      ?? previousSets(fitness.summary?.workouts ?? [], id)[0];
    const mode = targetFor(selectedWorkout?.targets, id).weightMode;
    setWeight(last ? String(displayedLoad(last.loadKg, mode)) : '');
    setReps(last ? String(last.reps) : '');
    setRpe("");
    setPain(false);
    setWarmup(false);
    setTechnique(true);
  };
  const startPlan = async (plan: (typeof quickPlans)[number]) => {
    setMessage(null);
    await store.start(plan.title, [...plan.exercises]);
    const started = useWorkoutStore.getState().workout;
    if (started) {
      if (plan.exercises[0]) await choose(plan.exercises[0]);
      setMessage(`План «${plan.title}» готов. Записывай первый подход.`);
    }
  };
  const startSavedPlan = async (title: string, exerciseIds: string[], targets?: ExerciseTargets) => {
    switchView("session");
    if (useWorkoutStore.getState().workout) {
      setMessage('У тебя уже есть начатая тренировка. Продолжи её или заверши, прежде чем запускать другой план.');
      return;
    }
    setMessage(null);
    await store.start(title, exerciseIds, targets);
    const started = useWorkoutStore.getState().workout;
    if (started) {
      if (exerciseIds[0]) await choose(exerciseIds[0]);
      setMessage(`План «${title}» готов. Записывай первый подход.`);
    }
  };
  const loadEdit = (set: WorkoutSet) => {
    setExercise(set.exerciseId);
    setWeight(String(displayedLoad(set.loadKg, targetFor(workout?.targets, set.exerciseId).weightMode)));
    setReps(String(set.reps));
    setRpe(set.rpe?.toString() ?? "");
    setPain(set.pain);
    setTechnique(set.techniqueOK);
    setWarmup(set.kind === "warmup");
    setEditing(set.id);
    setProblem(null);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const submit = async () => {
    setProblem(null);
    setMessage(null);
    try {
      if (!exercise) throw new Error("Сначала выберите упражнение");
      const input = {
        id: editing ?? createId(),
        exerciseId,
        loadKg: storedLoad(parseInput(weight, "Вес", 0, target.weightMode === "per-dumbbell" ? 500 : 1000), target.weightMode),
        reps: parseInput(reps, "Повторения", 1, 100, true),
        rpe: rpe.trim() ? parseInput(rpe, "Оценка усилия", 1, 10) : null,
        kind: warmup ? ("warmup" as const) : ("working" as const),
        techniqueOK: technique,
        pain,
      };
      const ok = editing
        ? await store.edit(editing, input)
        : (await store.addSet(input)) !== null;
      if (ok) {
        setMessage(editing ? "Подход исправлен" : "Подход сохранён");
        setEditing(null);
        setRpe("");
        setNow(Date.now());
        void fitness.refresh();
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Проверьте данные");
    }
  };
  const remaining = Math.max(
    0,
    Math.ceil(((workout?.restEndsAt ?? 0) - now) / 1000),
  );
  return (
    <>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.page}
      >
        <View style={s.between}>
          <View>
            <Text style={s.title}>Тренировки</Text>
          </View>
          <Icon source="dumbbell" size={26} color={c.green} />
        </View>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          <TogglePill
            label="Тренировка"
            selected={view === "session"}
            onPress={() => switchView("session")}
          />
          <TogglePill
            label="История"
            selected={view === "history"}
            onPress={() => switchView("history")}
          />
          <TogglePill
            label="Планы"
            selected={view === "plans"}
            onPress={() => switchView("plans")}
          />
        </View>
        {view === "history" ? (
          <WorkoutHistory />
        ) : view === "plans" ? (
          <WorkoutPlans busy={busy} onStart={(title, ids, targets) => void startSavedPlan(title, ids, targets)} />
        ) : !hydrated ? (
          <>
          <Notice text={problem ?? error} error />
          <Notice text={message} />
          <Action
            label="Загрузить тренировки"
            disabled={busy}
            onPress={() => void store.hydrate()}
          />
          </>
        ) : !workout ? (
          <>
            <Notice text={problem ?? error} error />
            <Notice text={message} />
            <View style={[s.card, { backgroundColor: c.soft, padding: 24 }]}>
              <Text style={{ fontSize: 25, fontWeight: "600", color: c.ink }}>
                Твоя тренировка. Твой темп.
              </Text>
              <Text style={s.sub}>
                Выбирай упражнения и записывай результаты. Начать можно без
                готового плана.
              </Text>
              <Action
                label="Начать тренировку"
                icon="plus"
                disabled={busy}
                onPress={() =>
                  void store.start().then(() => {
                    setPicker(true);
                    setMessage(null);
                    setExercise("");
                  })
                }
              />
            </View>
            <Section title="Быстрый старт" />
            <View style={s.stack}>
              {quickPlans.map((plan) => (
                <Pressable
                  key={plan.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Начать план ${plan.title}`}
                  disabled={busy}
                  onPress={() => void startPlan(plan)}
                  style={({ pressed }) => [
                    s.card,
                    {
                      padding: 16,
                      flexDirection: "row",
                      alignItems: "center",
                      opacity: busy ? 0.45 : pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 16,
                      backgroundColor: c.soft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon source={plan.icon} size={25} color={c.green} />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: c.ink }}>
                      {plan.title}
                    </Text>
                    <Text style={s.label}>{plan.subtitle}</Text>
                  </View>
                  <Icon source="chevron-right" size={24} color={c.green} />
                </Pressable>
              ))}
            </View>
            {lastWorkout && (
              <View style={s.card}>
                <Text style={s.caption}>В ПРОШЛЫЙ РАЗ</Text>
                <Text style={{ fontSize: 20, fontWeight: "600" }}>
                  {lastWorkout.title ?? "Тренировка"}
                </Text>
                <Text style={s.sub}>
                  {new Date(lastWorkout.startedAt).toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  · {formatCount(lastWorkout.sets.length, ["подход", "подхода", "подходов"])}
                </Text>
                <Text style={s.sub}>
                  {[
                    ...new Set(
                      lastWorkout.sets.map(
                        (x) =>
                          exercises.find((e) => e.id === x.exerciseId)?.name,
                      ),
                    ),
                  ].join(" · ")}
                </Text>
                <Action
                  label="Повторить список упражнений"
                  secondary
                  disabled={busy}
                  onPress={() =>
                    void startSavedPlan(lastWorkout.title ?? 'Тренировка',
                      [...new Set(lastWorkout.sets.map(x => x.exerciseId))],
                      Object.fromEntries([...new Set(lastWorkout.sets.map(x => x.exerciseId))].map(id => [id, targetFor(lastWorkout.targets, id)])))
                  }
                />
              </View>
            )}
            {!lastWorkout && (
              <Empty
                icon="notebook-outline"
                title="Первая тренировка — начало истории"
                body="После завершения здесь появятся твои упражнения и прошлые результаты."
              />
            )}
            <View style={s.card}>
              <Icon
                source="content-save-check-outline"
                size={24}
                color={c.green}
              />
              <Text style={s.sub}>
                Сохранённые подходы остаются на устройстве. Можно свернуть
                приложение и продолжить позже.
              </Text>
            </View>
          </>
        ) : (
          <>
            <Notice text={problem ?? error} error />
            <Notice text={message} />
            <View style={s.between}>
              <View>
                <Text style={s.caption}>В ПРОЦЕССЕ</Text>
                <Text style={{ fontSize: 18, fontWeight: "600", marginTop: 6 }}>
                  {formatCount(workout.sets.length, [
                    "подход записан",
                    "подхода записано",
                    "подходов записано",
                  ])}
                </Text>
              </View>
              <Action
                label="Завершить"
                small
                secondary
                disabled={busy || !workout.sets.length}
                onPress={() => setFinish(true)}
              />
            </View>
            {!!workout.plannedExercises?.length && <View style={{ gap: 8 }}>
              <Text style={s.label}>{workout.plannedExercises.filter(id => workingSets(workout, id).length >= targetFor(workout.targets, id).sets).length} из {workout.plannedExercises.length} упражнений выполнено</Text>
              <ProgressBar color={c.green} progress={workout.plannedExercises.reduce((n, id) => n + Math.min(workingSets(workout, id).length, targetFor(workout.targets, id).sets), 0) / workout.plannedExercises.reduce((n,id) => n + targetFor(workout.targets, id).sets, 0)} />
            </View>}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {[
                ...new Set([
                  ...(workout.plannedExercises ?? []),
                  ...workout.sets.map((x) => x.exerciseId),
                ]),
              ].map((id) => (
                <TogglePill
                  key={id}
                  label={`${exercises.find(e => e.id === id)?.name ?? id}${workout.plannedExercises?.includes(id) ? ` · ${Math.min(workingSets(workout, id).length, targetFor(workout.targets, id).sets)}/${targetFor(workout.targets, id).sets}` : ''}`}
                  selected={exerciseId === id}
                  onPress={() => void choose(id)}
                />
              ))}
              <Action
                label="Добавить упражнение"
                icon="plus"
                small
                secondary
                disabled={busy}
                onPress={() => { setReplacing(null); setPicker(true); }}
              />
            </ScrollView>
            {exercise ? (
              <View style={s.card}>
                <Text style={s.caption}>
                  {muscleGroup[exercise.id]?.toUpperCase()}
                </Text>
                <View style={s.between}>
                  <Text style={{ fontSize: 22, fontWeight: "600", flex: 1 }}>
                    {exercise.name}
                  </Text>
                  <RoundButton
                    icon="swap-horizontal"
                    label="Заменить упражнение в плане"
                    disabled={busy}
                    onPress={() => { setReplacing(exerciseId); setQuery(''); setGroup('Все'); setPicker(true); }}
                  />
                </View>
                <View style={s.between}>
                  <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{current.length} из {target.sets} рабочих подходов</Text>
                    <Text style={s.label}>План: {target.sets} × {target.minReps === target.maxReps ? target.minReps : `${target.minReps}–${target.maxReps}`} · разминка отдельно</Text></View>
                  <Action label="Изменить" small secondary disabled={busy || !workout.plannedExercises?.includes(exerciseId)}
                    onPress={() => { setDraftTarget({ ...target }); setProblem(null); setTargetEditor(true); }} />
                </View>
                <WorkoutSetTable previous={previous} current={current} target={target} disabled={busy} onCopy={fillValues} />
                {current.length >= target.sets && <Notice text="План этого упражнения выполнен. Можно перейти дальше или добавить подход." />}
                <View style={[s.row, { alignItems: "flex-start" }]}>
                  <Field
                    label={target.weightMode === "per-dumbbell" ? "Одна гантель, кг" : "Общий вес, кг"}
                    value={weight}
                    onChange={setWeight}
                    number
                    placeholder="0"
                    disabled={busy}
                    style={{ flex: 1 }}
                  />
                  <Field
                    label="Повторения"
                    value={reps}
                    onChange={setReps}
                    number
                    placeholder="0"
                    disabled={busy}
                    style={{ flex: 1 }}
                  />
                </View>
                <Text style={{ fontSize: 12, color: c.muted }}>
                  {exercise.equipment === "bodyweight"
                    ? "Укажите дополнительный вес. Если его нет — 0 кг."
                    : exercise.equipment === "dumbbell"
                    ? target.weightMode === 'per-dumbbell' ? "Вес одной из двух одинаковых гантелей. В журнале сохраняется вес пары." : "Общий внешний вес. Для двух гантелей — их сумма; для одной — её вес."
                    : exercise.equipment === "barbell"
                      ? "Укажите полный вес снаряда, включая гриф."
                      : "Укажите вес, выбранный на тренажёре."}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAdvanced((v) => !v)}
                  style={{ minHeight: 44, justifyContent: "center" }}
                >
                  <Text style={{ color: c.green, fontWeight: "600" }}>
                    Дополнительно {advanced ? "−" : "+"}
                  </Text>
                </Pressable>
                {advanced && (
                  <View style={s.stack}>
                    <View style={[s.row, { flexWrap: "wrap" }]}>
                      <TogglePill
                        label="Разминка"
                        selected={warmup}
                        onPress={() => setWarmup((v) => !v)}
                      />
                      <TogglePill
                        label="Была боль"
                        selected={pain}
                        onPress={() => setPain((v) => !v)}
                      />
                      <TogglePill
                        label="Техника стабильна"
                        selected={technique}
                        onPress={() => setTechnique((v) => !v)}
                      />
                    </View>
                    <Field
                      label="Оценка усилия, 1–10 · необязательно"
                      value={rpe}
                      onChange={setRpe}
                      number
                    />
                    <Text style={s.sub}>
                      Например, 8 — могли бы сделать ещё около двух повторений.
                      Если не уверены, оставьте поле пустым.
                    </Text>
                  </View>
                )}
                {pain && (
                  <Notice text="Не увеличивайте нагрузку через боль. При необходимости остановитесь." />
                )}
                <Action
                  label={
                    busy
                      ? "Сохраняем…"
                      : editing
                        ? "Сохранить исправление"
                        : "Записать подход"
                  }
                  icon="check"
                  disabled={busy}
                  onPress={() => void submit()}
                />
                {!editing && <View style={[s.row, { flexWrap: 'wrap' }]}>
                  {!!(current.at(-1) ?? previous[0]) && <Action label="Повторить значения" small secondary disabled={busy}
                    onPress={() => fillValues((current.at(-1) ?? previous[0])!)} />}
                  {next && <Action label="Следующее упражнение" small secondary disabled={busy} onPress={() => void choose(next)} />}
                </View>}
                {editing && (
                  <Action
                    label="Отменить исправление"
                    secondary
                    onPress={() => {
                      setEditing(null);
                      setReps("");
                      setMessage(null);
                    }}
                  />
                )}
              </View>
            ) : (
              <View style={s.card}>
                <Empty
                  icon="format-list-bulleted"
                  title="С чего начнём?"
                  body="Найди упражнение по названию или группе мышц."
                />
                <Action
                  label="Выбрать упражнение"
                  disabled={busy}
                  onPress={() => { setReplacing(null); setPicker(true); }}
                />
              </View>
            )}
            {workout.restEndsAt !== null && (
              <View style={[s.card, { backgroundColor: c.soft }]}>
                <View style={s.between}>
                  <View>
                    <Text style={s.label}>Отдых между подходами</Text>
                    <Text style={s.number}>
                      {Math.floor(remaining / 60)}:
                      {String(remaining % 60).padStart(2, "0")}
                    </Text>
                  </View>
                  <Icon source="timer-outline" size={30} color={c.green} />
                </View>
                <View style={s.row}>
                  <Action
                    label="+30 секунд"
                    small
                    secondary
                    disabled={busy}
                    onPress={() =>
                      void store
                        .rest(Math.min(600, remaining + 30))
                        .then(() => setNow(Date.now()))
                    }
                  />
                  <Action
                    label="Завершить отдых"
                    small
                    secondary
                    disabled={busy}
                    onPress={() => void store.rest(0)}
                  />
                </View>
              </View>
            )}
            <Section title="Сохранённые подходы" />
            {!workout.sets.length ? (
              <Text style={s.sub}>Здесь появятся твои результаты.</Text>
            ) : (
              workout.sets.map((set) => (
                <View key={set.id} style={[s.card, { padding: 16, gap: 10 }]}>
                  <View style={s.between}>
                    <View style={{ flex: 1, gap: 5 }}>
                      <Text style={{ fontSize: 13, color: c.muted }}>
                        {set.ordinal}.{" "}
                        {exercises.find((e) => e.id === set.exerciseId)?.name}
                        {set.kind === "warmup" ? " · разминка" : ""}
                      </Text>
                      <Text style={{ fontSize: 22, fontWeight: "600" }}>
                        {displayedLoad(set.loadKg, targetFor(workout.targets, set.exerciseId).weightMode)} кг × {set.reps}
                      </Text>
                      {exercises.find(e => e.id === set.exerciseId)?.equipment === 'dumbbell' && <Text style={s.label}>
                        {targetFor(workout.targets, set.exerciseId).weightMode === 'per-dumbbell' ? 'за одну гантель' : 'общий вес гантелей'}
                      </Text>}
                    </View>
                    <RoundButton
                      icon="pencil-outline"
                      label={`Исправить подход ${set.ordinal}`}
                      disabled={busy}
                      onPress={() => loadEdit(set)}
                    />
                    <RoundButton
                      icon="close"
                      label={`Удалить подход ${set.ordinal}`}
                      disabled={busy}
                      onPress={() => setRemove(set)}
                    />
                  </View>
                </View>
              ))
            )}
            {!workout.sets.length && (
              <Action
                label="Отменить пустую тренировку"
                secondary
                disabled={busy}
                onPress={() =>
                  void store.cancel().then(() => {
                    setExercise("");
                    setPicker(false);
                  })
                }
              />
            )}
          </>
        )}
      </ScrollView>
      <Sheet
        visible={picker && !!workout}
        title={replacing ? "Заменить упражнение" : "Добавить упражнение"}
        onClose={() => { setPicker(false); setReplacing(null); }}
      >
        <Notice text={error} error />
        {replacing && <Text style={s.sub}>Замена действует только в этой тренировке. Уже записанные подходы сохранят исходное упражнение. Сохранённый план не меняется.</Text>}
        <Field
          label="Поиск упражнения"
          value={query}
          onChange={setQuery}
          placeholder="Название упражнения"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {["Все", "Грудь", "Спина", "Ноги", "Плечи", "Руки", "Пресс"].map((g) => (
            <TogglePill
              key={g}
              label={g}
              selected={group === g}
              onPress={() => setGroup(g)}
            />
          ))}
        </ScrollView>
        {exercises
          .filter(
            (e) =>
              (!replacing || (!workout?.plannedExercises?.includes(e.id))) &&
              (group === "Все" || muscleGroup[e.id] === group) &&
              e.name.toLowerCase().includes(query.toLowerCase().trim()),
          )
          .map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void choose(e.id)}
              style={[
                s.between,
                {
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: c.line,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ fontSize: 16, fontWeight: "600" }}>
                  {e.name}
                </Text>
                <Text style={s.label}>
                  {muscleGroup[e.id]} ·{" "}
                  {e.equipment === "bodyweight"
                    ? "вес тела"
                    : e.equipment === "barbell"
                    ? "штанга"
                    : e.equipment === "dumbbell"
                      ? "гантели"
                      : "тренажёр"}
                </Text>
              </View>
              <Icon source="plus-circle-outline" size={24} color={c.green} />
            </Pressable>
          ))}
        {!exercises.some(
          (e) =>
            (group === "Все" || muscleGroup[e.id] === group) &&
            e.name.toLowerCase().includes(query.toLowerCase().trim()),
        ) && (
          <Text style={s.sub}>
            В этом каталоге ничего не найдено. Попробуйте другое название.
          </Text>
        )}
      </Sheet>
      <Sheet visible={targetEditor && !!workout} title="Цель упражнения" onClose={() => setTargetEditor(false)}>
        <Text style={s.sub}>{exercise?.name} · изменения только для этой тренировки</Text>
        <TargetFields target={draftTarget} dumbbell={exercise?.equipment === 'dumbbell'} disabled={busy} onChange={setDraftTarget} />
        <Notice text={error} error />
        <Action label="Сохранить цель" disabled={busy} onPress={() => {
          const oldMode = target.weightMode;
          void store.target(exerciseId, draftTarget).then(ok => {
            if (!ok) return;
            if (weight.trim() && Number.isFinite(Number(weight.replace(',', '.')))) {
              setWeight(String(displayedLoad(storedLoad(Number(weight.replace(',', '.')), oldMode), draftTarget.weightMode)));
            }
            setTargetEditor(false);
          });
        }} />
      </Sheet>
      <Sheet
        visible={finish}
        title="Тренировка завершена?"
        onClose={() => setFinish(false)}
      >
        <Text style={s.number}>
          {formatCount(workout?.sets.length ?? 0, ["подход", "подхода", "подходов"])}
        </Text>
        <Text style={s.sub}>
          Все записи уже сохранены. После завершения они будут доступны в
          истории.
        </Text>
        <Field
          label="Насколько было тяжело, 1–10 · необязательно"
          value={sessionEffort}
          onChange={setSessionEffort}
          number
        />
        <Notice text={problem ?? error} error />
        <Action
          label="Завершить тренировку"
          disabled={busy}
          onPress={() => {
            try {
              const value = sessionEffort.trim()
                ? parseInput(sessionEffort, "Оценка усилия", 1, 10)
                : null;
              void store.finish(value).then((completed) => {
                if (completed) {
                  setCompletedWorkout(completed);
                  setFinish(false);
                  setMessage("Тренировка сохранена. Хорошая работа!");
                  setExercise("");
                  setSessionEffort("");
                  void fitness.refresh();
                }
              });
            } catch (e) {
              setProblem(e instanceof Error ? e.message : "Проверьте оценку");
            }
          }}
        />
      </Sheet>
      <Sheet visible={!!completedWorkout} title="Итоги тренировки" onClose={() => setCompletedWorkout(null)}>
        {completedWorkout && <WorkoutSummary workout={completedWorkout} history={fitness.summary?.workouts ?? []} />}
        <Action label="Готово" onPress={() => setCompletedWorkout(null)} />
      </Sheet>
      <Sheet
        visible={!!remove}
        title="Удалить подход?"
        onClose={() => setRemove(null)}
      >
        <Text style={s.sub}>
          {remove ? displayedLoad(remove.loadKg, targetFor(workout?.targets, remove.exerciseId).weightMode) : ''} кг × {remove?.reps}. Остальные подходы останутся на
          месте.
        </Text>
        <Action
          label="Удалить подход"
          disabled={busy}
          onPress={() => {
            if (remove)
              void store.edit(remove.id, null).then((ok) => {
                if (ok) {
                  if (editing === remove.id) setEditing(null);
                  setRemove(null);
                  setMessage("Подход удалён");
                  void fitness.refresh();
                }
              });
          }}
        />
      </Sheet>
    </>
  );
}
