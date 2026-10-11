import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { Action, Empty, Field, Notice, RoundButton, Section, Sheet, useDesign } from "../components/design";
import { useFitnessStore } from "../store/useFitnessStore";
import { localDay, parseDay, parseInput, shiftDay } from "../domain/day";
import { formatCount } from "../domain/format";
import { saveWeight, deleteWeight } from "../data/fitnessRepository";
import { ExerciseProgress } from '../components/ExerciseProgress';
export function ProgressScreen() {
  const { c, s } = useDesign();
  const { summary, busy, error, refresh, run } = useFitnessStore();
  const [weight, setWeight] = useState("");
  const [weightDay, setWeightDay] = useState(localDay());
  const [add, setAdd] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [removeDay, setRemoveDay] = useState<string | null>(null);
  useEffect(() => {
    void refresh();
  }, []);
  if (!summary)
    return (
      <View style={s.page}>
        <Text style={s.title}>Прогресс</Text>
        <Notice text={error ?? "Загружаем прогресс…"} error={!!error} />
        <Action
          label="Повторить"
          disabled={busy}
          onPress={() => void refresh()}
        />
      </View>
    );
  const completed = summary.workouts.filter((w) => w.status === "completed");
  const dates = Array.from({ length: 7 }, (_, i) =>
    shiftDay(localDay(), i - 6),
  );
  const counts = dates.map(
    (d) => completed.filter((w) => w.localDay === d).length,
  );
  const max = Math.max(1, ...counts);
  const weekly = counts.reduce((a, b) => a + b, 0);
  const recent = completed.filter(
    (workout) => workout.localDay >= shiftDay(localDay(), -29),
  );
  const recentWorkingSets = recent.reduce(
    (total, workout) =>
      total + workout.sets.filter((set) => set.kind === "working").length,
    0,
  );
  const recentExercises = new Set(
    recent.flatMap((workout) => workout.sets.map((set) => set.exerciseId)),
  ).size;
  const recordedVolume = recent.reduce(
    (total, workout) =>
      total +
      workout.sets
        .filter((set) => set.kind === "working")
        .reduce((sum, set) => sum + set.loadKg * set.reps, 0),
    0,
  );
  const latest = summary.weights[0],
    oldest = summary.weights.at(-1);
  const delta =
    latest && oldest && latest !== oldest
      ? Math.round((latest.kg - oldest.kg) * 10) / 10
      : null;
  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View>
          <Text style={s.title}>Прогресс</Text>
        </View>
        <Text style={[s.sub, { marginTop: -10 }]}>
          Смотри на изменения, а не на идеальные дни.
        </Text>
        <Notice text={error} error />
        <ExerciseProgress workouts={summary.workouts} />
        <View style={s.card}>
          <View style={s.between}>
            <Text style={{ fontSize: 18, fontWeight: "600" }}>
              За последние 7 дней
            </Text>
            <Icon source="calendar-week-outline" size={24} color={c.green} />
          </View>
          <Text style={s.number}>
            {formatCount(weekly, ["тренировка", "тренировки", "тренировок"])}
          </Text>
          <View
            style={[s.row, { height: 120, alignItems: "flex-end", gap: 10 }]}
          >
            {dates.map((d, i) => (
              <View key={d} style={{ flex: 1, alignItems: "center", gap: 7 }}>
                <Text style={{ fontSize: 11, color: c.muted }}>
                  {counts[i]}
                </Text>
                <View
                  style={{
                    width: "100%",
                    height: counts[i] ? Math.max(8, (counts[i] / max) * 70) : 3,
                    borderRadius: 7,
                    backgroundColor: counts[i] ? c.green : c.line,
                  }}
                />
                <Text style={{ fontSize: 10, color: c.muted }}>
                  {parseDay(d).toLocaleDateString("ru-RU", {
                    weekday: "short",
                  })}
                </Text>
              </View>
            ))}
          </View>
          <Text style={{ fontSize: 12, color: c.muted }}>
            Дни отдыха — нормальная часть тренировок.
          </Text>
        </View>
        <View style={s.card}>
          <View style={s.between}>
            <Text style={{ fontSize: 18, fontWeight: "600" }}>
              Тренировочный ритм
            </Text>
            <Icon source="chart-box-outline" size={24} color={c.green} />
          </View>
          <Text style={s.sub}>За последние 30 дней</Text>
          <View style={[s.row, { alignItems: "stretch", gap: 8 }]}>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[s.number, { fontSize: 24 }]}>{recentWorkingSets}</Text>
              <Text style={s.label}>рабочих подходов</Text>
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[s.number, { fontSize: 24 }]}>{recentExercises}</Text>
              <Text style={s.label}>упражнений</Text>
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[s.number, { fontSize: 24 }]}>{Math.round(recordedVolume).toLocaleString("ru-RU")}</Text>
              <Text style={s.label}>кг × повторы</Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, lineHeight: 18, color: c.muted }}>
            Объём считает записанный внешний вес × повторы. Упражнения с весом тела сюда не добавляются.
          </Text>
        </View>
        <Section
          title="Вес тела"
          action="Добавить"
          onPress={() => {
            setWeight("");
            setWeightDay(localDay());
            setProblem(null);
            setAdd(true);
          }}
        />
        <View style={s.card}>
          {latest ? (
            <>
              <View style={s.between}>
                <View>
                  <Text style={s.number}>
                    {latest.kg}
                    <Text style={s.label}> кг</Text>
                  </Text>
                  <Text style={s.label}>
                    {parseDay(latest.localDay).toLocaleDateString("ru-RU", {
                      day: "numeric",
                      month: "long",
                    })}
                  </Text>
                </View>
                {delta !== null && (
                  <Text style={{ fontSize: 15, color: c.muted }}>
                    {delta > 0 ? "+" : ""}
                    {delta} кг с{" "}
                    {parseDay(oldest!.localDay).toLocaleDateString("ru-RU", {
                      day: "numeric",
                      month: "short",
                    })}
                  </Text>
                )}
              </View>
              <Text style={s.sub}>
                Дневные колебания обычны. Трекер не оценивает их как успех или
                неудачу.
              </Text>
            </>
          ) : (
            <Empty
              icon="scale-bathroom"
              title="Только если тебе это полезно"
              body="Добавляй вес по желанию. Он не влияет на оценку тренировок."
            />
          )}
          {summary.weights.slice(0, 7).map((w) => (
            <View
              key={w.localDay}
              style={[
                s.between,
                { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setWeight(String(w.kg));
                  setWeightDay(w.localDay);
                  setAdd(true);
                }}
                style={{ flex: 1, gap: 4 }}
              >
                <Text>{w.kg} кг</Text>
                <Text style={s.label}>{w.localDay} · изменить</Text>
              </Pressable>
              <RoundButton
                icon="close"
                label={`Удалить вес за ${w.localDay}`}
                disabled={busy}
                onPress={() => setRemoveDay(w.localDay)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
      <Sheet visible={add} title="Вес тела" onClose={() => setAdd(false)}>
        <Field
          label="Дата, ГГГГ-ММ-ДД"
          value={weightDay}
          onChange={setWeightDay}
        />
        <Field
          label="Вес, кг"
          value={weight}
          onChange={setWeight}
          number
          placeholder="Например, 70,5"
        />
        <Text style={s.sub}>
          Повторная запись за эту дату заменит предыдущую.
        </Text>
        <Notice text={problem ?? error} error />
        <Action
          label="Сохранить вес"
          disabled={busy}
          onPress={() => {
            try {
              parseDay(weightDay);
              if (weightDay > localDay())
                throw new Error("Дата не может быть в будущем");
              const kg = parseInput(weight, "Вес", 20, 500);
              void run(() => saveWeight(weightDay, kg)).then((ok) => {
                if (ok) setAdd(false);
              });
            } catch (e) {
              setProblem(e instanceof Error ? e.message : "Проверьте данные");
            }
          }}
        />
      </Sheet>
      <Sheet
        visible={removeDay !== null}
        title="Удалить запись веса?"
        onClose={() => setRemoveDay(null)}
      >
        <Text style={s.sub}>
          Запись за {removeDay} будет удалена. Остальная история останется.
        </Text>
        <Action
          label="Удалить запись"
          disabled={busy}
          onPress={() => {
            if (removeDay)
              void run(() => deleteWeight(removeDay)).then((ok) => {
                if (ok) setRemoveDay(null);
              });
          }}
        />
      </Sheet>
    </>
  );
}
