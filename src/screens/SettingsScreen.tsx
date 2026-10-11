import React, { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, ScrollView, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { useAppTheme } from "../theme/ThemeProvider";
import { Action, Field, Notice, RoundButton, Section, Sheet, TogglePill, useDesign } from "../components/design";
import { useFitnessStore } from "../store/useFitnessStore";
import { useDiaryStore } from "../store/useDiaryStore";
import { savePreferences } from "../data/fitnessRepository";
import {
  saveGoals,
  saveSleepSource,
  clearActivity,
} from "../data/diaryRepository";
import { parseInput } from "../domain/day";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../auth/supabase";
import { AuthScreen } from "./AuthScreen";
import { BackupSection } from '../components/BackupSection';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { ReminderSettings } from '../components/ReminderSettings';
import { SettingsMenu, settingsTitles, type SettingsPage } from '../components/SettingsMenu';
export function SettingsScreen({ page, onNavigate, onClose }: { page: SettingsPage; onNavigate: (page: SettingsPage) => void; onClose: () => void }) {
  const { c, s } = useDesign();
  const appearance = useAppTheme();
  const auth = useAuth();
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [refreshingCloud, setRefreshingCloud] = useState(false);
  const fitness = useFitnessStore(),
    diary = useDiaryStore();
  const prefs = fitness.summary?.preferences;
  const [name, setName] = useState(prefs?.name ?? ""),
    [rest, setRest] = useState(String(prefs?.restSeconds ?? 90));
  const [steps, setSteps] = useState(String(diary.snapshot?.goals.steps ?? "")),
    [water, setWater] = useState(String(diary.snapshot?.goals.waterMl ?? ""));
  const [privacy, setPrivacy] = useState(false),
    [clear, setClear] = useState(false),
    [message, setMessage] = useState<string | null>(null),
    [problem, setProblem] = useState<string | null>(null);
  const busy = fitness.busy || diary.busy || signingOut || refreshingCloud;
  const healthAvailable = Platform.OS !== "web";
  const save = async () => {
    setProblem(null);
    try {
      if (page === 'goals') {
        if (!diary.snapshot) throw new Error("Дождитесь загрузки дневника");
        const goals = {
          steps: steps.trim() ? parseInput(steps, "Шаги", 1, 1000000, true) : null,
          waterMl: water.trim() ? parseInput(water, "Вода", 1, 20000, true) : null,
        };
        if (await diary.mutate(() => saveGoals(goals), "Цели сохранены")) setMessage("Цели сохранены");
      } else {
        if (!prefs) throw new Error("Дождитесь загрузки профиля");
        const value = page === 'training' ? parseInput(rest, "Отдых", 30, 600, true) : prefs.restSeconds;
        if (await fitness.run(() => savePreferences({ ...prefs, name: page === 'profile' ? name.trim() : prefs.name, restSeconds: value }))) setMessage("Изменения сохранены");
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Проверьте данные");
    }
  };
  useEffect(() => { if (prefs) setName(prefs.name); }, [prefs?.name]);
  useEffect(() => { if (prefs) setRest(String(prefs.restSeconds)); }, [prefs?.restSeconds]);
  useEffect(() => { if (diary.snapshot) setSteps(String(diary.snapshot.goals.steps ?? '')); }, [diary.snapshot?.goals.steps]);
  useEffect(() => { if (diary.snapshot) setWater(String(diary.snapshot.goals.waterMl ?? '')); }, [diary.snapshot?.goals.waterMl]);
  useEffect(() => { setMessage(null); setProblem(null); setLogoutConfirm(false); }, [page]);
  useEffect(() => {
    if (!authMode) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { setAuthMode(null); return true; });
    return () => listener.remove();
  }, [authMode]);
  if (authMode) return <AuthScreen initial={authMode} onClose={() => setAuthMode(null)} />;
  return (
    <>
      <View style={[s.row, {paddingHorizontal: 22, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.line}]}>
        <RoundButton icon="arrow-left" label={page === 'menu' ? 'Закрыть настройки' : 'Назад к настройкам'} onPress={onClose} />
        <Text accessibilityRole="header" style={{flex: 1, color: c.ink, fontSize: 23, fontWeight: '700'}}>{settingsTitles[page]}</Text>
      </View>
      <ScrollView key={page} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, {gap: 16}]}>
        {page === 'menu' && <SettingsMenu onNavigate={onNavigate} />}
        <Notice text={problem ?? fitness.error ?? diary.error} error />
        <Notice text={message ?? (page === 'health' ? diary.message : null)} />
        <Notice text={auth.error} error />
        {page === 'account' && <>
        <View style={s.card}>
          <Section title="Аккаунт" />
          <Text style={{ color: c.ink, fontSize: 19, fontWeight: "700" }}>{auth.session ? auth.session.user.email : "Гостевой режим"}</Text>
          <Text style={s.sub}>{auth.session ? "Дневник сохраняется в аккаунте. Войди в тот же аккаунт в браузере или приложении, чтобы продолжить. Для загрузки и сохранения нужен интернет." : "Гостевой дневник хранится на этом устройстве. Создай аккаунт для отдельного профиля."}</Text>
          {auth.session ? <>
            <Action label={refreshingCloud ? 'Обновляем дневник…' : 'Обновить с другого устройства'} icon="cloud-refresh-outline" secondary disabled={busy || useWorkoutStore.getState().busy} onPress={() => {
              setRefreshingCloud(true); setMessage(null);
              void Promise.all([fitness.refresh(), diary.refresh(), useWorkoutStore.getState().hydrate()]).then(() => {
                const error = useFitnessStore.getState().error ?? useDiaryStore.getState().error ?? useWorkoutStore.getState().error;
                if (error) setProblem(error);
                else { setProblem(null); setMessage('Дневник обновлён из аккаунта.'); }
              }).finally(() => setRefreshingCloud(false));
            }} />
            {logoutConfirm && <Text style={s.label}>Вернуться в гостевой режим? Записи аккаунта останутся сохранены отдельно.</Text>}
            <Action label={signingOut ? "Выходим…" : logoutConfirm ? "Подтвердить выход" : "Выйти из аккаунта"} secondary disabled={busy} onPress={() => {
              if (!logoutConfirm) { setLogoutConfirm(true); return; }
              setSigningOut(true);
              void supabase.auth.signOut({ scope: "local" }).then(({ error }) => {
                if (error) setProblem("Не удалось выйти. Проверьте соединение и повторите.");
              }).catch(() => setProblem("Не удалось выйти. Повторите позже.")).finally(() => setSigningOut(false));
            }} />
            {logoutConfirm && <Action label="Остаться в аккаунте" secondary small disabled={busy} onPress={() => setLogoutConfirm(false)} />}
          </> : <>
            <Action label="Войти в аккаунт" icon="login" disabled={busy} onPress={() => setAuthMode("login")} />
            <Action label="Создать аккаунт" secondary disabled={busy} onPress={() => setAuthMode("signup")} />
          </>}
        </View>
        </>}
        {page === 'appearance' && <>
        <View style={s.card}>
          <Section title="Тема оформления" />
          <View accessibilityRole="radiogroup" accessibilityLabel="Тема оформления" style={s.row}>
            {([
              { id: "light", label: "Светлая", icon: "white-balance-sunny" },
              { id: "dark", label: "Тёмная", icon: "weather-night" },
            ] as const).map((option) => {
              const selected = appearance.mode === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label} тема`}
                  accessibilityState={{ checked: selected, disabled: appearance.saving }}
                  aria-checked={selected}
                  disabled={appearance.saving}
                  onPress={() => void appearance.changeTheme(option.id)}
                  style={({ pressed }) => ({
                    flex: 1, minHeight: 100, padding: 14, gap: 12, borderRadius: 16,
                    borderWidth: 2, borderColor: selected ? c.green : c.line,
                    backgroundColor: selected ? c.soft : c.bg, opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <View style={s.between}>
                    <Icon source={option.icon} size={25} color={selected ? c.green : c.muted} />
                    <Icon source={selected ? "radiobox-marked" : "radiobox-blank"} size={20} color={selected ? c.green : c.muted} />
                  </View>
                  <Text style={{ color: c.ink, fontSize: 15, fontWeight: "700" }}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={s.label}>Применяется сразу и сохраняется на этом устройстве.</Text>
          <Notice text={appearance.error} error />
        </View>
        </>}
        {page === 'profile' && <View style={s.card}>
          <Field label="Как тебя называть?" value={name} onChange={setName} disabled={busy} />
          <Text style={s.sub}>Имя отображается на главном экране.</Text>
        </View>}
        {page === 'training' && <View style={s.card}>
          <Field label="Отдых между подходами, сек" value={rest} onChange={setRest} number disabled={busy} />
          <Text style={s.sub}>Таймер запускается после записи подхода. В тренировке его можно продлить или пропустить.</Text>
        </View>}
        {page === 'goals' && <>
        <View style={s.card}>
          <Section title="Личные ориентиры" />
          <Text style={s.sub}>
            По желанию. Пустое поле убирает цель — дневник продолжит работать.
          </Text>
          <Field
            label="Шаги за день"
            value={steps}
            onChange={setSteps}
            number
          />
          <Field
            label="Вода за день, мл"
            value={water}
            onChange={setWater}
            number
          />
          <Text style={s.label}>
            Это выбранные тобой ориентиры, а не рекомендации приложения.
          </Text>
        </View>
        </>}
        {(['profile', 'training', 'goals'].includes(page)) && (
        <Action
          label={busy ? "Сохраняем…" : "Сохранить изменения"}
          disabled={busy || (page === 'goals' ? !diary.snapshot : !prefs)}
          onPress={() => void save()}
        />
        )}
        {page === 'health' && <>
        <View style={s.card}>
          <Section title="Шаги и сон с телефона" />
          <Text style={s.sub}>
            Apple Health или Health Connect. Читаем шаги, сон и активные калории
            только после разрешения. Импорт запускается вручную.
          </Text>
          <Action
            label="Подключить данные здоровья"
            icon="heart-outline"
            secondary
            disabled={busy || !healthAvailable}
            onPress={() => setPrivacy(true)}
          />
          <Action
            label={`Обновить данные за ${diary.day}`}
            secondary
            disabled={busy || !healthAvailable}
            onPress={() => void diary.importHealth(false)}
          />
          <Text style={s.label}>
            {healthAvailable
              ? "Импорт заменяет ручные шаги и сон выбранного дня."
              : "В веб-версии подключение недоступно — здесь можно вводить шаги и сон вручную."}
          </Text>
          {diary.snapshot &&
            (["steps", "sleepMinutes", "activeKcal"] as const).map((key, i) => {
              const m = diary.snapshot!.day[key];
              return (
                <View key={key}>
                  <Text style={{ fontWeight: "600" }}>
                    {["Шаги", "Сон, мин", "Активные калории"][i]}:{" "}
                    {m.value ?? "нет данных"}
                  </Text>
                  <Text style={s.label}>
                    {!["available", "manual"].includes(m.status) &&
                    m.value !== null
                      ? "Данные требуют обновления"
                      : m.status === "available"
                        ? "Данные доступны"
                        : m.status === "denied"
                          ? "Нет доступа"
                          : "Данные не получены"}
                  </Text>
                </View>
              );
            })}
          {!!diary.snapshot?.day.sleepMinutes.sources.length && (
            <>
              <Text style={s.label}>Основной источник сна</Text>
              {diary.snapshot.day.sleepMinutes.sources.map((source) => (
                <TogglePill
                  key={source}
                  label={source}
                  selected={diary.snapshot?.sleepSource === source}
                  onPress={() => {
                    if (!busy)
                      void diary.mutate(
                        () => saveSleepSource(source),
                        "Источник выбран. Повторите импорт.",
                      );
                  }}
                />
              ))}
              <Action
                label="Сбросить выбор источника"
                secondary
                disabled={busy}
                onPress={() =>
                  void diary.mutate(
                    () => saveSleepSource(null),
                    "Выбор сброшен",
                  )
                }
              />
            </>
          )}
          <Action
            label="Удалить активность выбранного дня"
            secondary
            disabled={busy}
            onPress={() => setClear(true)}
          />
        </View>
        </>}
        {page === 'reminders' && <ReminderSettings />}
        {page === 'data' && <BackupSection />}
        {page === 'data' && <>
        <View style={s.card}>
          <Section title="Твои данные" />
          <Text style={s.sub}>
            {auth.session
              ? 'Записи этого аккаунта сохраняются в облаке. Резервная копия позволяет дополнительно сохранить журнал в файл.'
              : Platform.OS === 'web'
                ? 'Гостевой дневник хранится в этом браузере. Скачай резервную копию перед очисткой данных браузера.'
                : 'Гостевой дневник хранится на телефоне. Перенос гостевых записей и экспорт нативных записей в файл пока не поддерживаются.'}
          </Text>
          <Text style={s.label}>
            FORMA · 0.4.0 · фитнес-дневник
          </Text>
        </View>
        </>}
      </ScrollView>
      <Sheet
        visible={privacy}
        title="Подключение здоровья"
        onClose={() => setPrivacy(false)}
      >
        <Text style={s.sub}>
          Запросим чтение шагов, сна и активных калорий. Ничего не отправляем в
          облако и не записываем обратно в сервис здоровья. Можно отказаться и
          вводить данные вручную.
        </Text>
        <Text style={s.sub}>
          Для подключения нужна установленная нативная сборка. Разрешения можно
          отозвать в настройках Apple Health или Health Connect.
        </Text>
        <Action
          label="Продолжить"
          onPress={() => {
            setPrivacy(false);
            void diary.importHealth(true);
          }}
        />
      </Sheet>
      <Sheet
        visible={clear}
        title="Удалить активность?"
        onClose={() => setClear(false)}
      >
        <Text style={s.sub}>
          Шаги, сон и активные калории за {diary.day} будут удалены из дневника.
          Оригиналы в сервисе здоровья останутся. Еда, вода и тренировки
          сохранятся.
        </Text>
        <Action
          label="Удалить"
          disabled={busy}
          onPress={() =>
            void diary
              .mutate((d) => clearActivity(d), "Активность удалена")
              .then((ok) => {
                if (ok) setClear(false);
              })
          }
        />
      </Sheet>
    </>
  );
}
