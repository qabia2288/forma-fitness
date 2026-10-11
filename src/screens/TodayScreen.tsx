import React, { useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { Icon, ProgressBar, Text } from "react-native-paper";
import { Action, Field, Notice, Sheet, TogglePill, useDesign } from "../components/design";
import { ProfileActions } from '../components/ProfileActions';
import { DailySheet } from "../components/DailySheet";
import { useDiaryStore } from "../store/useDiaryStore";
import { useFitnessStore } from "../store/useFitnessStore";
import { useWorkoutStore } from "../store/useWorkoutStore";
import { localDay, parseDay, shiftDay } from "../domain/day";
import { formatCount, dayGreeting } from "../domain/format";
import { checkInMessage, mealTotals, waterTotal } from "../domain/diary";
import { defaultPreferences, savePreferences } from "../data/fitnessRepository";
import type { FitnessPreferences } from "../types/diary";

const capitalize = (value: string) =>
  value.length ? value[0].toUpperCase() + value.slice(1) : value;

export function TodayScreen({
  navigate,
  settings,
  profile,
}: {
  navigate: (tab: "workout" | "food" | "progress") => void;
  settings: () => void;
  profile: () => void;
}) {
  const { c, s } = useDesign();
  const { snapshot, day, busy, error, selectDay, refresh } = useDiaryStore();
  const { summary, run, error: profileError, busy: profileBusy } = useFitnessStore();
  const active = useWorkoutStore((state) => state.workout);
  const [detail, setDetail] = useState<"water" | "activity" | "checkin" | null>(null);
  const [intro, setIntro] = useState(false);
  const [name, setName] = useState("");
  const [focus, setFocus] = useState<FitnessPreferences["focus"]>("habit");

  if (!snapshot) {
    return (
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.between}>
          <Text style={s.title}>Сегодня</Text>
          <ProfileActions onProfile={profile} onSettings={settings} />
        </View>
        <Notice text={error ?? "Загружаем ваш день…"} error={!!error} />
        {error && <Action label="Повторить" disabled={busy} onPress={() => void refresh()} />}
      </ScrollView>
    );
  }

  const prefs = summary?.preferences ?? defaultPreferences;
  const shownDay = parseDay(day);
  const isToday = day === localDay();
  const activeForDay = active?.localDay === day ? active : null;
  const days = Array.from({ length: 7 }, (_, index) => shiftDay(localDay(), index - 2));
  const completedDay = snapshot.workouts.filter((workout) => workout.status === "completed").length;
  const completedWeek = summary?.workouts.filter(
    (workout) =>
      workout.status === "completed" &&
      workout.localDay >= shiftDay(localDay(), -6) &&
      workout.localDay <= localDay(),
  ).length ?? 0;
  const latestWeight = summary?.weights[0];
  const oldestWeight = summary?.weights.at(-1);
  const weightDelta =
    latestWeight && oldestWeight && latestWeight !== oldestWeight
      ? Math.round((latestWeight.kg - oldestWeight.kg) * 10) / 10
      : null;
  const weights = (summary?.weights.slice(0, 7).reverse() ?? []).map((entry) => entry.kg);
  const minWeight = weights.length ? Math.min(...weights) : 0;
  const maxWeight = weights.length ? Math.max(...weights) : 0;
  const steps = snapshot.day.steps.value ?? 0;
  const stepGoal = snapshot.goals.steps ?? 10000;
  const water = waterTotal(snapshot.day);
  const waterGoal = snapshot.goals.waterMl;
  const foodKcal = mealTotals(snapshot.day).kcal;
  const hasFood = snapshot.day.meals.length > 0;
  const checkIn = snapshot.day.checkIn ? checkInMessage(snapshot.day) : null;
  const workoutTitle =
    activeForDay?.title ??
    summary?.workouts.find(
      (workout) => workout.localDay === day && workout.status === "completed",
    )?.title ??
    "Тренировка всего тела";
  const exerciseCount = activeForDay
    ? new Set(activeForDay.sets.map((set) => set.exerciseId)).size
    : 6;
  const heroAction = !isToday
    ? "Открыть прогресс"
    : activeForDay
      ? "Продолжить"
      : active
        ? "Открыть текущую"
        : "Начать тренировку";

  return (
    <>
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.between}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.muted, fontSize: 16, marginBottom: 4 }}>
              {prefs.name ? `${dayGreeting()}, ${prefs.name}` : dayGreeting()}
            </Text>
            <Text style={s.title}>
              {isToday
                ? "Сегодня"
                : capitalize(shownDay.toLocaleDateString("ru-RU", { day: "numeric", month: "long" }))}
            </Text>
            <Text style={[s.label, { marginTop: 5 }]}>
              {capitalize(
                shownDay.toLocaleDateString("ru-RU", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                }),
              )}
            </Text>
          </View>
          <ProfileActions onProfile={profile} onSettings={settings} />
        </View>

        <Notice text={error ?? profileError} error />
        {(error || profileError) && (
          <Action
            label="Обновить данные"
            secondary
            disabled={busy || profileBusy}
            onPress={() => {
              void refresh();
              void useFitnessStore.getState().refresh();
            }}
          />
        )}

        <View
          style={{
            backgroundColor: c.paper,
            borderRadius: 28,
            padding: 24,
            gap: 20,
            borderWidth: 1,
            borderColor: c.line,
          }}
        >
          <View style={s.between}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={[s.caption, { color: c.green }]}> 
                {activeForDay
                  ? "ТРЕНИРОВКА ИДЁТ"
                  : completedDay
                    ? isToday
                      ? "СЕГОДНЯ ВЫПОЛНЕНО"
                      : "ДЕНЬ ВЫПОЛНЕН"
                    : isToday
                      ? "ПЛАН НА СЕГОДНЯ"
                      : "ПЛАН НА ДЕНЬ"}
              </Text>
              <Text
                style={{
                  fontSize: 29,
                  lineHeight: 34,
                  fontWeight: "800",
                  letterSpacing: -0.8,
                  color: c.ink,
                }}
              >
                {activeForDay ? "Продолжим тренировку?" : completedDay && isToday ? "Хороший ритм" : workoutTitle}
              </Text>
              <Text style={s.sub}>
                {activeForDay
                  ? formatCount(activeForDay.sets.length, [
                      "подход уже сохранён",
                      "подхода уже сохранено",
                      "подходов уже сохранено",
                    ])
                  : completedDay
                    ? formatCount(completedDay, [
                        "тренировка завершена",
                        "тренировки завершены",
                        "тренировок завершено",
                      ])
                    : `~45 минут · ${formatCount(exerciseCount || 6, ["упражнение", "упражнения", "упражнений"])}`}
              </Text>
            </View>
            <Image
              source={require("../../assets/fitness-hero.png")}
              accessibilityLabel="Спортсмен выполняет упражнение с гантелью"
              resizeMode="contain"
              style={{ width: 124, height: 132 }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigate(!isToday ? "progress" : "workout")}
            style={({ pressed }) => ({
              minHeight: 58,
              borderRadius: 18,
              backgroundColor: c.green,
              paddingHorizontal: 22,
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 12,
              opacity: pressed ? 0.82 : 1,
            })}
          >
            <Text style={{ color: c.onAccent, fontSize: 17, fontWeight: "800" }}>
              {heroAction}
            </Text>
            <Icon source="arrow-right" size={23} color={c.onAccent} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: 6 }}>
          {days.map((date) => {
            const chosen = date === day;
            const future = date > localDay();
            const trained = summary?.workouts.some(
              (workout) => workout.localDay === date && workout.status === "completed",
            );
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`День ${date}`}
                accessibilityState={{ selected: chosen }}
                disabled={busy || future}
                onPress={() => void selectDay(date)}
                style={{
                  flex: 1,
                  minHeight: 74,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  borderRadius: 18,
                  backgroundColor: chosen ? c.green : "transparent",
                  opacity: future ? 0.38 : 1,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    color: chosen ? c.onAccent : c.muted,
                    fontWeight: "600",
                  }}
                >
                  {capitalize(
                    parseDay(date)
                      .toLocaleDateString("ru-RU", { weekday: "short" })
                      .replace(".", ""),
                  )}
                </Text>
                <Text
                  style={{
                    fontSize: 17,
                    fontWeight: "700",
                    color: chosen ? c.onAccent : c.ink,
                  }}
                >
                  {parseDay(date).getDate()}
                </Text>
                <Icon
                  source={trained ? "check-circle" : "circle-small"}
                  size={trained ? 15 : 12}
                  color={chosen ? c.onAccent : trained ? c.green : c.line}
                />
              </Pressable>
            );
          })}
        </View>

        <View style={s.between}>
          <Text style={{ fontSize: 21, fontWeight: "800", color: c.ink }}>Твой прогресс</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigate("progress")}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text style={{ color: c.green, fontWeight: "700" }}>Подробнее</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Открыть прогресс веса"
          onPress={() => navigate("progress")}
          style={[s.card, { gap: 18 }]}
        >
          <View style={s.between}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: c.ink }}>Динамика веса</Text>
              <Text style={[s.number, { fontSize: 28 }]}>
                {latestWeight ? latestWeight.kg.toLocaleString("ru-RU") : "—"}
                <Text style={s.label}> кг</Text>
              </Text>
            </View>
            {weightDelta !== null && (
              <View
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: weightDelta <= 0 ? c.successBg : c.warm,
                }}
              >
                <Text
                  style={{
                    color: weightDelta <= 0 ? c.success : c.coral,
                    fontWeight: "700",
                  }}
                >
                  {weightDelta > 0 ? "+" : ""}
                  {weightDelta} кг
                </Text>
              </View>
            )}
          </View>
          {weights.length > 1 ? (
            <View style={{ height: 70, flexDirection: "row", alignItems: "flex-end", gap: 7 }}>
              {weights.map((value, index) => {
                const range = Math.max(0.1, maxWeight - minWeight);
                const height = 20 + ((value - minWeight) / range) * 48;
                return (
                  <View
                    key={index}
                    accessibilityLabel={`${value} килограммов`}
                    style={{
                      flex: 1,
                      height,
                      minWidth: 8,
                      borderRadius: 6,
                      backgroundColor: index === weights.length - 1 ? c.green : c.soft,
                    }}
                  />
                );
              })}
            </View>
          ) : (
            <Text style={s.sub}>Добавь несколько записей веса — здесь появится динамика.</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Изменить шаги и сон"
          onPress={() => setDetail("activity")}
          style={[s.card, { gap: 16 }]}
        >
          <View style={s.between}>
            <View style={[s.row, { flex: 1 }]}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 18,
                  backgroundColor: c.soft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon source="walk" size={26} color={c.green} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 17, fontWeight: "700", color: c.ink }}>Шаги</Text>
                <Text style={s.sub}>
                  {steps.toLocaleString("ru-RU")} из {stepGoal.toLocaleString("ru-RU")}
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 17, fontWeight: "700", color: c.green }}>
              {Math.round(Math.min(1, steps / stepGoal) * 100)}%
            </Text>
          </View>
          <ProgressBar
            progress={Math.min(1, steps / stepGoal)}
            color={c.green}
            style={{ height: 8, borderRadius: 8, backgroundColor: c.soft }}
          />
        </Pressable>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Вода"
            onPress={() => setDetail("water")}
            style={[s.card, { flex: 1, padding: 17 }]}
          >
            <Icon source="water-outline" size={25} color={c.green} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.ink }}>Вода</Text>
            <Text style={s.label}>
              {water ? `${water.toLocaleString("ru-RU")} мл` : "Пока без записей"}
            </Text>
            <Text style={[s.label, { color: c.green }]}>
              {waterGoal ? `Цель ${Math.round(waterGoal / 100) / 10} л` : "Добавить запись"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Питание"
            onPress={() => navigate("food")}
            style={[s.card, { flex: 1, padding: 17 }]}
          >
            <Icon source="silverware-fork-knife" size={25} color={c.coral} />
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.ink }}>Питание</Text>
            <Text style={s.label}>
              {hasFood ? `${Math.round(foodKcal).toLocaleString("ru-RU")} ккал` : "Пока без записей"}
            </Text>
            <Text style={[s.label, { color: c.coral }]}>Открыть дневник</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Самочувствие"
          onPress={() => setDetail("checkin")}
          style={[s.card, { padding: 17, flexDirection: "row", alignItems: "center" }]}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 16,
              backgroundColor: c.warm,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon source="heart-pulse" size={24} color={c.coral} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: c.ink }}>
              Самочувствие
            </Text>
            <Text style={s.label}>
              {checkIn?.title ?? "Отметить перед тренировкой"}
            </Text>
          </View>
          <Icon source="chevron-right" size={24} color={c.muted} />
        </Pressable>

        {!prefs.onboarded && (
          <View style={[s.card, { backgroundColor: c.soft }]}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: c.ink }}>
              Настроим приложение под тебя
            </Text>
            <Text style={s.sub}>Укажи имя и основную цель. Это займёт меньше минуты.</Text>
            <Action label="Настроить" onPress={() => setIntro(true)} />
            <Pressable
              accessibilityRole="button"
              onPress={() => void run(() => savePreferences({ ...prefs, onboarded: true }))}
              style={{ padding: 10 }}
            >
              <Text style={{ textAlign: "center", color: c.muted }}>Позже</Text>
            </Pressable>
          </View>
        )}

        <Text style={{ textAlign: "center", color: c.muted, fontSize: 12, lineHeight: 18 }}>
          {completedWeek
            ? `${formatCount(completedWeek, ["тренировка", "тренировки", "тренировок"])} за последние 7 дней`
            : "Начни с одной тренировки. Этого достаточно."}
        </Text>
      </ScrollView>

      {detail && (
        <DailySheet key={`${detail}:${day}`} mode={detail} onClose={() => setDetail(null)} />
      )}
      <Sheet visible={intro} title="Настройка профиля" onClose={() => setIntro(false)}>
        <Notice text={profileError} error />
        <Field
          label="Как тебя называть?"
          value={name}
          onChange={setName}
          placeholder="Можно оставить пустым"
        />
        <Text style={s.label}>Главная цель</Text>
        {(
          [
            { id: "habit", label: "Регулярно тренироваться" },
            { id: "strength", label: "Следить за силовыми результатами" },
            { id: "wellbeing", label: "Следить за активностью и самочувствием" },
          ] as const
        ).map((item) => (
          <TogglePill
            key={item.id}
            label={item.label}
            selected={focus === item.id}
            onPress={() => setFocus(item.id)}
          />
        ))}
        <Action
          label="Сохранить"
          disabled={profileBusy}
          onPress={() =>
            void run(() =>
              savePreferences({ ...prefs, name: name.trim(), focus, onboarded: true }),
            ).then((ok) => {
              if (ok) setIntro(false);
            })
          }
        />
      </Sheet>
    </>
  );
}
