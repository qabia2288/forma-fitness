import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { createId } from "../domain/id";
import { Action, Empty, Field, Notice, RoundButton, Section, Sheet, TogglePill, useDesign } from "../components/design";
import { DaySelector } from "../components/DaySelector";
import { useDiaryStore } from "../store/useDiaryStore";
import { useFitnessStore } from "../store/useFitnessStore";
import { addMeal, editMeal, deleteEntry } from "../data/diaryRepository";
import { mealTotals } from "../domain/diary";
import { parseInput } from "../domain/day";
import type { Meal } from "../types/diary";
const slots = [
  { id: "breakfast", name: "Завтрак", icon: "weather-sunset-up" },
  { id: "lunch", name: "Обед", icon: "white-balance-sunny" },
  { id: "dinner", name: "Ужин", icon: "weather-night" },
  { id: "snack", name: "Перекус", icon: "food-apple-outline" },
] as const;
export function FoodScreen() {
  const { c, s } = useDesign();
  const { snapshot, day, busy, error, mutate } = useDiaryStore();
  const fitness = useFitnessStore();
  const [slot, setSlot] = useState<NonNullable<Meal["slot"]> | null>(null);
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [fat, setFat] = useState("");
  const [carbs, setCarbs] = useState("");
  const [more, setMore] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [remove, setRemove] = useState<Meal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ day: string; meal: Meal } | null>(null);
  const [editing, setEditing] = useState<Meal | null>(null);
  if (!snapshot)
    return (
      <View style={s.page}>
        <Text>Загружаем питание…</Text>
        <Notice text={error} error />
        <Action
          label="Повторить"
          disabled={busy}
          onPress={() => void useDiaryStore.getState().refresh()}
        />
      </View>
    );
  const meals = snapshot.day.meals,
    t = mealTotals(snapshot.day),
    partial = meals.some(
      (m) => m.proteinG === null || m.fatG === null || m.carbsG === null,
    );
  const macroCards = [
    {
      label: "Белки",
      value: t.proteinG,
      available: meals.some((m) => m.proteinG !== null),
    },
    {
      label: "Жиры",
      value: t.fatG,
      available: meals.some((m) => m.fatG !== null),
    },
    {
      label: "Углеводы",
      value: t.carbsG,
      available: meals.some((m) => m.carbsG !== null),
    },
  ];
  const open = (id: NonNullable<Meal["slot"]>) => {
    setEditing(null);
    setSlot(id);
    setName("");
    setKcal("");
    setProtein("");
    setFat("");
    setCarbs("");
    setMore(false);
    setProblem(null);
  };
  const fill = (m: Meal) => {
    setName(m.name);
    setKcal(String(m.kcal));
    setProtein(m.proteinG?.toString() ?? "");
    setFat(m.fatG?.toString() ?? "");
    setCarbs(m.carbsG?.toString() ?? "");
  };
  const save = async () => {
    setProblem(null);
    try {
      const optional = (v: string, label: string) =>
        v.trim() ? parseInput(v, label, 0, 2000) : null;
      const entry: Meal = {
        id: editing?.id ?? createId(),
        name: name.trim(),
        kcal: parseInput(kcal, "Калории", 0, 10000),
        proteinG: optional(protein, "Белки"),
        fatG: optional(fat, "Жиры"),
        carbsG: optional(carbs, "Углеводы"),
        slot: slot ?? "snack",
        createdAt: new Date().toISOString(),
      };
      if (
        await mutate(
          (d) => (editing ? editMeal(d, entry) : addMeal(d, entry)),
          "Еда записана",
        )
      ) {
        setSlot(null);
        setNotice(editing ? "Запись исправлена" : "Приём пищи добавлен");
        void fitness.refresh();
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Проверьте данные");
    }
  };
  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View>
          <Text style={s.title}>Питание</Text>
        </View>
        <DaySelector />
        <Notice text={error} error />
        <Notice text={notice} />
        {error && <Action label="Обновить данные" secondary disabled={busy} onPress={()=>void useDiaryStore.getState().refresh()}/>}
        <View style={s.card}>
          <Text style={s.label}>Записано за день</Text>
          <Text style={[s.number, { fontSize: 44 }]}>
            {Math.round(t.kcal).toLocaleString("ru-RU")}
            <Text style={s.label}> ккал</Text>
          </Text>
          <View style={s.line} />
          <View style={s.between}>
            {macroCards.map((v) => (
              <View key={v.label} style={{ gap: 5 }}>
                <Text style={{ fontSize: 20, fontWeight: "600" }}>
                  {v.available ? Math.round(v.value) : "—"}
                  {v.available && <Text style={s.label}> г</Text>}
                </Text>
                <Text style={s.label}>{v.label}</Text>
              </View>
            ))}
          </View>
          {partial && (
            <Text style={{ fontSize: 11, color: c.muted }}>
              Макросы указаны не для всех записей.
            </Text>
          )}
        </View>
        <Section title="Приёмы пищи" />
        {slots.map((x) => {
          const entries = meals.filter((m) => (m.slot ?? "snack") === x.id);
          return (
            <View key={x.id} style={s.card}>
              <View style={s.between}>
                <View style={s.row}>
                  <View
                    style={{
                      padding: 10,
                      backgroundColor: c.soft,
                      borderRadius: 12,
                    }}
                  >
                    <Icon source={x.icon} size={22} color={c.green} />
                  </View>
                  <View>
                    <Text style={{ fontSize: 17, fontWeight: "600" }}>
                      {x.name}
                    </Text>
                    <Text style={s.label}>
                      {entries.length
                        ? `${Math.round(entries.reduce((a, m) => a + m.kcal, 0))} ккал`
                        : "Пока без записей"}
                    </Text>
                  </View>
                </View>
                <RoundButton
                  icon="plus"
                  label={`Добавить: ${x.name}`}
                  disabled={busy}
                  onPress={() => open(x.id)}
                />
              </View>
              {entries.map((m) => (
                <View
                  style={[
                    s.between,
                    {
                      borderTopColor: c.line,
                      borderTopWidth: 1,
                      paddingTop: 12,
                    },
                  ]}
                  key={m.id}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Изменить ${m.name}`}
                    onPress={() => {
                      open(x.id);
                      fill(m);
                      setEditing(m);
                    }}
                    style={{ flex: 1, gap: 4 }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "500" }}>
                      {m.name}
                    </Text>
                    <Text style={s.label}>
                      {m.kcal} ккал · нажмите, чтобы изменить
                    </Text>
                  </Pressable>
                  <RoundButton
                    icon="close"
                    label={`Удалить ${m.name}`}
                    disabled={busy}
                    onPress={() => setRemove(m)}
                  />
                </View>
              ))}
            </View>
          );
        })}
        <Text style={s.sub}>
          Трекер не оценивает еду как «хорошую» или «плохую». Записывай то, что
          полезно именно тебе.
        </Text>
        {undo && (
          <Action
            label="Вернуть удалённую запись"
            secondary
            onPress={() =>
              void mutate(
                () => addMeal(undo.day, undo.meal),
                "Запись восстановлена",
              ).then((ok) => {
                if (ok) {
                  setUndo(null);
                  setNotice("Запись восстановлена");
                }
              })
            }
          />
        )}
      </ScrollView>
      <Sheet
        visible={slot !== null}
        title={slots.find((x) => x.id === slot)?.name ?? "Добавить еду"}
        onClose={() => setSlot(null)}
      >
        <Notice text={problem ?? error} error />
        {fitness.summary?.recentMeals.length ? (
          <>
            <Text style={s.label}>Недавнее — заполнить одним нажатием</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {fitness.summary.recentMeals.map((m) => (
                <TogglePill
                  key={m.id}
                  label={m.name}
                  selected={name === m.name}
                  onPress={() => fill(m)}
                />
              ))}
            </ScrollView>
          </>
        ) : null}
        <Field
          label="Что ели?"
          value={name}
          onChange={setName}
          placeholder="Например, омлет и тост"
        />
        <Field
          label="Калории порции, ккал"
          value={kcal}
          onChange={setKcal}
          number
          placeholder="С упаковки или по своему расчёту"
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => setMore((v) => !v)}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: c.green, fontWeight: "600" }}>
            {more ? "Скрыть" : "Добавить"} белки, жиры и углеводы
          </Text>
        </Pressable>
        {more && (
          <View style={s.stack}>
            <Field
              label="Белки, г · необязательно"
              value={protein}
              onChange={setProtein}
              number
            />
            <Field
              label="Жиры, г · необязательно"
              value={fat}
              onChange={setFat}
              number
            />
            <Field
              label="Углеводы, г · необязательно"
              value={carbs}
              onChange={setCarbs}
              number
            />
          </View>
        )}
        <Action
          label={
            busy
              ? "Сохраняем…"
              : editing
                ? "Сохранить изменения"
                : "Добавить запись"
          }
          disabled={busy}
          onPress={() => void save()}
        />
      </Sheet>
      <Sheet
        visible={!!remove}
        title="Удалить запись?"
        onClose={() => setRemove(null)}
      >
        <Text style={s.sub}>
          {remove?.name}. После удаления её можно вернуть кнопкой внизу экрана.
        </Text>
        <Action
          label="Удалить"
          disabled={busy}
          onPress={() => {
            if (remove) {
              const m = remove;
              void mutate(
                (d) => deleteEntry(d, "meals", m.id),
                "Запись удалена",
              ).then((ok) => {
                if (ok) {
                  setRemove(null);
                  setUndo({ day, meal: m });
                  setNotice("Запись удалена — её можно вернуть");
                  void fitness.refresh();
                }
              });
            }
          }}
        />
      </Sheet>
    </>
  );
}
