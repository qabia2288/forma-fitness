import React, { useState } from "react";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { createId } from "../domain/id";
import { Action, Field, Notice, RoundButton, Sheet, TogglePill, useDesign } from "./design";
import { useDiaryStore } from "../store/useDiaryStore";
import { parseInput } from "../domain/day";
import * as repo from "../data/diaryRepository";
export function DailySheet({
  mode,
  onClose,
}: {
  mode: "water" | "activity" | "checkin";
  onClose: () => void;
}) {
  const { s } = useDesign();
  const { snapshot, mutate, busy, error } = useDiaryStore();
  const d = snapshot?.day;
  const [water, setWater] = useState("250");
  const [steps, setSteps] = useState(d?.steps.value?.toString() ?? "");
  const [sleep, setSleep] = useState(
    d?.sleepMinutes.value === null
      ? ""
      : String((d?.sleepMinutes.value ?? 0) / 60),
  );
  const [mood, setMood] = useState(d?.checkIn?.energy ?? 5);
  const [soreness, setSoreness] = useState(String(d?.checkIn?.soreness ?? 0));
  const [pain, setPain] = useState(d?.checkIn?.pain ?? false);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = async () => {
    setProblem(null);
    try {
      let ok = false;
      if (mode === "water") {
        const ml = parseInput(water, "Вода", 1, 3000, true);
        const entry = {
          id: createId(),
          ml,
          createdAt: new Date().toISOString(),
        };
        ok = await mutate((day) => repo.addWater(day, entry), "Вода записана");
      } else if (mode === "activity") {
        const v = {
          steps: steps.trim()
            ? parseInput(steps, "Шаги", 0, 1e6, true)
            : undefined,
          sleepMinutes: sleep.trim()
            ? Math.round(parseInput(sleep, "Сон", 0, 24) * 60)
            : undefined,
        };
        ok = await mutate(
          (day) => repo.saveManualActivity(day, v),
          "Активность сохранена",
        );
      } else {
        const v = {
          energy: mood,
          soreness: parseInput(soreness, "Болезненность", 0, 10, true),
          pain,
          createdAt: new Date().toISOString(),
        };
        ok = await mutate(
          (day) => repo.saveCheckIn(day, v),
          "Самочувствие сохранено",
        );
      }
      if (ok) onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Проверьте значения");
    }
  };
  return (
    <Sheet
      visible
      title={
        {
          water: "Записать воду",
          activity: "Шаги и сон",
          checkin: "Как самочувствие?",
        }[mode]
      }
      onClose={onClose}
    >
      <Notice text={problem ?? error} error />
      {mode === "water" ? (
        <>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {[150, 250, 500].map((v) => (
              <TogglePill
                key={v}
                label={`${v} мл`}
                selected={water === String(v)}
                onPress={() => setWater(String(v))}
              />
            ))}
          </View>
          <Field
            label="Количество, мл"
            value={water}
            onChange={setWater}
            number
          />
          {d?.water.length ? (
            <>
              <Text style={s.label}>Записи за день</Text>
              {d.water.map((e) => (
                <View key={e.id} style={s.between}>
                  <Text>{e.ml} мл</Text>
                  <RoundButton
                    icon="undo"
                    label={`Отменить ${e.ml} мл`}
                    disabled={busy}
                    onPress={() =>
                      void mutate(
                        (day) => repo.deleteEntry(day, "water", e.id),
                        "Запись отменена",
                      )
                    }
                  />
                </View>
              ))}
            </>
          ) : null}
        </>
      ) : mode === "activity" ? (
        <>
          <Field
            label="Шаги за день"
            value={steps}
            onChange={setSteps}
            number
          />
          <Field
            label="Сон, часы"
            value={sleep}
            onChange={setSleep}
            placeholder="Например, 7,5"
            number
          />
          <Text style={s.sub}>
            Записывается итог за выбранный день. Пустое поле оставит прежнее
            значение.
          </Text>
        </>
      ) : (
        <>
          <Text style={s.sub}>Насколько вы бодры сегодня?</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {[
              { v: 2, t: "Устал" },
              { v: 5, t: "Нормально" },
              { v: 8, t: "Полон сил" },
            ].map((x) => (
              <TogglePill
                key={x.v}
                label={x.t}
                selected={mood === x.v}
                onPress={() => setMood(x.v)}
              />
            ))}
          </View>
          <Field
            label="Болезненность мышц, 0–10"
            value={soreness}
            onChange={setSoreness}
            number
          />
          <TogglePill
            label={
              pain ? "Есть боль или недомогание" : "Боли и недомогания нет"
            }
            selected={pain}
            onPress={() => setPain((v) => !v)}
          />
          <Text style={s.sub}>
            Ориентируйтесь на самочувствие. Эта отметка не является медицинской
            оценкой.
          </Text>
        </>
      )}
      <Action
        label={busy ? "Сохраняем…" : "Сохранить"}
        disabled={busy}
        onPress={() => void submit()}
      />
    </Sheet>
  );
}
