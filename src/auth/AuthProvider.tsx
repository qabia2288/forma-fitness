import React, { createContext, useContext, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { getDataScope, onSessionInvalid, setDataScope } from "./dataScope";
import { useDiaryStore } from "../store/useDiaryStore";
import { useFitnessStore } from "../store/useFitnessStore";
import { useWorkoutStore } from "../store/useWorkoutStore";
import { localDay } from "../domain/day";

const Context = createContext<{ session: Session | null; ready: boolean; error: string | null; recovering: boolean; finishRecovery: () => void }>({ session: null, ready: false, error: null, recovering: false, finishRecovery: () => {} });
export const useAuth = () => useContext(Context);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [recovering, setRecovering] = useState(false);
  const [state, setState] = useState<{ session: Session | null; ready: boolean; error: string | null }>({ session: null, ready: false, error: null });
  useEffect(() => {
    let alive = true;
    let revision = 0;
    const apply = (session: Session | null, error: string | null = null) => {
      if (!alive) return;
      const scope = session?.user.id ?? "guest";
      if (scope !== getDataScope()) {
        setDataScope(scope);
        useDiaryStore.setState({ day: localDay(), snapshot: null, busy: false, error: null, message: null });
        useFitnessStore.setState({ summary: null, busy: false, error: null });
        useWorkoutStore.setState({ workout: null, hydrated: false, busy: false, error: null, matter: 0 });
      }
      setState({ session, ready: true, error });
    };
    // Keep this callback synchronous: awaiting another Auth call here can deadlock.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") setRecovering(false);
      revision++; apply(session);
    });
    const initialRevision = revision;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (revision === initialRevision) apply(data.session, error ? "Не удалось восстановить сессию. Попробуйте войти снова." : null);
    }).catch(() => apply(null, "Нет соединения с сервисом входа."));
    const invalid = onSessionInvalid(() => {
      void supabase.auth.getUser().then(({ error }) => {
        if (error?.status === 401 || error?.status === 403) void supabase.auth.signOut({ scope: "local" });
      });
    });
    const listener = AppState.addEventListener("change", (next) => {
      if (Platform.OS !== "web") {
        if (next === "active") supabase.auth.startAutoRefresh();
        else supabase.auth.stopAutoRefresh();
      }
      if (next === 'active' && getDataScope() !== 'guest') {
        const workout = useWorkoutStore.getState();
        const fitness = useFitnessStore.getState();
        const diary = useDiaryStore.getState();
        if (!workout.busy && !fitness.busy && !diary.busy) {
          void Promise.all([workout.hydrate(), fitness.refresh(), diary.refresh()]);
        }
      }
    });
    if (Platform.OS !== "web") supabase.auth.startAutoRefresh();
    return () => { alive = false; data.subscription.unsubscribe(); invalid(); listener.remove(); if (Platform.OS !== "web") supabase.auth.stopAutoRefresh(); };
  }, []);
  return <Context.Provider value={{ ...state, recovering, finishRecovery: () => setRecovering(false) }}>{children}</Context.Provider>;
}
