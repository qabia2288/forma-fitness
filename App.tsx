import React, { useEffect, useMemo, useState } from "react";
import {
  AppState,
  BackHandler,
  Pressable,
  StatusBar,
  View,
} from "react-native";
import { Icon, MD3DarkTheme, MD3LightTheme, PaperProvider, Text } from "react-native-paper";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { TodayScreen } from "./src/screens/TodayScreen";
import { WorkoutScreen } from "./src/screens/WorkoutScreen";
import { GameScreen } from "./src/screens/GameScreen";
import { FoodScreen } from "./src/screens/FoodScreen";
import { ProgressScreen } from "./src/screens/ProgressScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { useDiaryStore } from "./src/store/useDiaryStore";
import { useFitnessStore } from "./src/store/useFitnessStore";
import { useWorkoutStore } from "./src/store/useWorkoutStore";
import { ThemeProvider, useAppTheme } from "./src/theme/ThemeProvider";
import { localDay } from "./src/domain/day";
import { AuthProvider, useAuth } from "./src/auth/AuthProvider";
import { AuthScreen } from "./src/screens/AuthScreen";
import { WelcomeScreen } from "./src/screens/WelcomeScreen";
import { RecoveryScreen } from "./src/screens/RecoveryScreen";
import { iconSettings } from "./src/components/iconSettings";
import { ScreenTransition } from "./src/components/ScreenTransition";
import { ProfileActions } from './src/components/ProfileActions';
import { ThemeBackground } from './src/components/ThemeBackground';
import type { SettingsPage } from './src/components/SettingsMenu';
import { useReminderStore } from './src/store/useReminderStore';
const tabs = [
  { id: "today", label: "Сегодня", icon: "view-dashboard-outline" },
  { id: "workout", label: "Тренировка", icon: "dumbbell" },
  { id: "game", label: "Игра", icon: "flash-outline" },
  { id: "food", label: "Питание", icon: "silverware-fork-knife" },
  { id: "progress", label: "Прогресс", icon: "chart-line" },
] as const;
type Tab = (typeof tabs)[number]["id"];
export default function App() {
  return <ThemeProvider><AuthProvider><SessionApp /></AuthProvider></ThemeProvider>;
}
function SessionApp() {
  const auth = useAuth();
  const { colors } = useAppTheme();
  useEffect(() => { if (auth.ready) void useReminderStore.getState().activate(); }, [auth.ready, auth.session?.user.id]);
  if (!auth.ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <AppContent key={auth.session?.user.id ?? "guest"} />;
}
function AppContent() {
  const auth = useAuth();
  const [guest, setGuest] = useState(false);
  const [entryMode, setEntryMode] = useState<"login" | "signup" | null>(null);
  const entered = !!auth.session || guest;
  const { colors: c, mode, ready } = useAppTheme();
  const theme = useMemo(() => {
    const base = mode === "dark" ? MD3DarkTheme : MD3LightTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        onPrimary: c.onAccent,
        onBackground: c.ink,
        primary: c.green,
        background: c.bg,
        surface: c.paper,
        surfaceVariant: c.soft,
        onSurface: c.ink,
        onSurfaceVariant: c.muted,
        outline: c.line,
        error: c.red,
      },
    };
  }, [c, mode]);
  const [tab, setTab] = useState<Tab>("today"),
    [settings, setSettings] = useState<SettingsPage | null>(null);
  const diaryBusy = useDiaryStore((x) => x.busy),
    workoutBusy = useWorkoutStore((x) => x.busy);
  const busy = diaryBusy || workoutBusy;
  useEffect(() => {
    if (!entered) return;
    void useDiaryStore.getState().refresh();
    void useFitnessStore.getState().refresh();
    void useWorkoutStore.getState().hydrate();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void useDiaryStore.getState().refresh();
        void useFitnessStore.getState().refresh();
      }
    });
    return () => listener.remove();
  }, [entered]);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (settings) {
        setSettings(settings === 'menu' ? null : 'menu');
        return true;
      }
      if (tab !== "today") {
        setTab("today");
        return true;
      }
      return false;
    });
    return () => listener.remove();
  }, [tab, settings]);
  const navigate = (next: Tab) => {
    if (busy) return;
    setTab(next);
    setSettings(null);
    void useFitnessStore.getState().refresh();
    if (next === "today") void useDiaryStore.getState().selectDay(localDay());
    else void useDiaryStore.getState().refresh();
  };
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme} settings={iconSettings}>
        <ThemeBackground>
        <SafeAreaView style={{ flex: 1 }}>
          <StatusBar barStyle={mode === "dark" ? "light-content" : "dark-content"} backgroundColor={c.bg} />
          <View
            style={{
              flex: 1,
              width: "100%",
            }}
          >
            {auth.recovering || !entered ? <ScreenTransition transitionKey={auth.recovering ? "recovery" : entryMode ?? "welcome"}>
            {auth.recovering ? <RecoveryScreen onDone={auth.finishRecovery} /> : entryMode
              ? <AuthScreen initial={entryMode} onClose={() => setEntryMode(null)} />
              : <WelcomeScreen onLogin={() => setEntryMode("login")} onSignup={() => setEntryMode("signup")} onGuest={() => setGuest(true)} />
            }</ScreenTransition> : <>
            {!settings && tab !== 'today' && <View style={{alignItems: 'flex-end', paddingHorizontal: 22, paddingTop: 8}}>
              <ProfileActions onProfile={() => setSettings('profile')} onSettings={() => setSettings('menu')} />
            </View>}
            <ScreenTransition transitionKey={settings ? `settings:${settings}` : tab}>
            {settings && <SettingsScreen page={settings} onNavigate={setSettings} onClose={() => setSettings(settings === 'menu' ? null : 'menu')} />}
            <View
              style={{
                flex: 1,
                display: settings || tab === "workout" ? "none" : "flex",
              }}
            >
              <View
                style={{ flex: 1, display: tab === "today" ? "flex" : "none" }}
              >
                <TodayScreen
                  navigate={navigate}
                  settings={() => setSettings('menu')} profile={() => setSettings('profile')}
                />
              </View>
              <View
                style={{ flex: 1, display: tab === "food" ? "flex" : "none" }}
              >
                <FoodScreen />
              </View>
              <View style={{ flex: 1, display: tab === "game" ? "flex" : "none" }}>
                <GameScreen active={tab === "game" && !settings} onReturnWorkout={() => navigate("workout")} />
              </View>
              {tab === "progress" && <ProgressScreen />}
            </View>
            <View
              style={{
                flex: 1,
                display: !settings && tab === "workout" ? "flex" : "none",
              }}
            >
              <WorkoutScreen />
            </View>
            </ScreenTransition>
            {!settings && (
              <View
                style={{
                  flexDirection: "row",
                  borderTopWidth: 1,
                  borderTopColor: c.line,
                  paddingTop: 8,
                  paddingBottom: 6,
                  backgroundColor: c.paper,
                }}
              >
                {tabs.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="tab"
                    accessibilityLabel={item.label}
                    accessibilityState={{
                      selected: tab === item.id,
                      disabled: busy,
                    }}
                    disabled={busy}
                    onPress={() => navigate(item.id)}
                    style={{
                      flex: 1,
                      minHeight: 60,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 5,
                    }}
                  >
                    <View
                      style={{
                        paddingHorizontal: 18,
                        paddingVertical: 5,
                        borderRadius: 14,
                        backgroundColor: tab === item.id ? c.soft : "transparent",
                      }}
                    >
                      <Icon
                        source={item.icon}
                        size={24}
                        color={tab === item.id ? c.green : c.muted}
                      />
                    </View>
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: tab === item.id ? "800" : "500",
                        color: tab === item.id ? c.green : c.muted,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            </>}
          </View>
        </SafeAreaView>
        </ThemeBackground>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
