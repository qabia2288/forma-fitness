import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, AppState, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { Icon, Text } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDesign, Notice } from "../components/design";
import { useAppTheme } from "../theme/ThemeProvider";
import type { Palette } from "../theme/palette";
import { RushArena } from "../components/RushArena";
import { loadRushProfile, saveRushResult, saveRushStyle } from "../data/rushRepository";
import { advanceRush, cargoMultiplier, cargoValue, createRush, emptyInput, MAX_CARGO, ROUND_SECONDS, RUSH_HEIGHT, RUSH_WIDTH, rushLevel, type Point } from "../game/gymRush";
import { initialRushProfile, RUSH_STYLES, type RushProfile, type RushResult, type RushStyle } from "../game/rushProfile";
import { enableRushFeedback, playRushFeedback } from "../game/rushFeedback";
import { useWorkoutStore } from "../store/useWorkoutStore";

type Mode = "ready" | "playing" | "paused" | "finished";
const lightRushAccents: Record<RushStyle, string> = { lime: "#526915", ice: "#12657D", ember: "#A4481E" };
const padDirections: { label: string; icon: string; point: Point }[] = [
  { label: "Шаг влево", icon: "arrow-left", point: { x: -1, y: 0 } },
  { label: "Шаг вверх", icon: "arrow-up", point: { x: 0, y: -1 } },
  { label: "Шаг вниз", icon: "arrow-down", point: { x: 0, y: 1 } },
  { label: "Шаг вправо", icon: "arrow-right", point: { x: 1, y: 0 } },
];

export function GameScreen({ active, onReturnWorkout }: { active: boolean; onReturnWorkout: () => void }) {
  const { c } = useDesign();
  const { mode: themeMode } = useAppTheme();
  const styles = useMemo(() => createStyles(c), [c]);
  const [initialGame] = useState(() => createRush(42));
  const gameRef = useRef(initialGame);
  const inputRef = useRef(emptyInput());
  const keys = useRef(new Set<string>());
  const modeRef = useRef<Mode>("ready");
  const [mode, setModeState] = useState<Mode>("ready");
  const [, renderFrame] = useState(0);
  const [pauseReason, setPauseReason] = useState("Можно выдохнуть");
  const [profile, setProfile] = useState<RushProfile>(initialRushProfile);
  const profileRef = useRef(profile);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingResult = useRef<RushResult | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [feedback, setFeedback] = useState(false);
  const feedbackRef = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [boardWidth, setBoardWidth] = useState(328);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const restEndsAt = useWorkoutStore((state) => state.workout?.restEndsAt ?? null);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const restHandled = useRef<number | null>(null);
  const lastEvent = useRef(0);
  const boardHeight = Math.max(210, Math.min(440, windowHeight - insets.top - insets.bottom - (restRemaining !== null ? 490 : 435)));
  const compact = boardHeight < 350;
  const game = gameRef.current;
  const accent = RUSH_STYLES.find((style) => style.id === profile.style)!.color;

  const uiAccent = themeMode === "dark" ? accent : lightRushAccents[profile.style];

  const clearInput = useCallback(() => {
    keys.current.clear();
    inputRef.current = emptyInput();
  }, []);
  const setMode = useCallback((next: Mode) => { modeRef.current = next; setModeState(next); }, []);
  const pause = useCallback((reason = "Можно выдохнуть") => {
    clearInput();
    if (modeRef.current !== "playing") return;
    setPauseReason(reason);
    setMode("paused");
  }, [clearInput, setMode]);
  const resume = useCallback(() => {
    clearInput();
    if (modeRef.current === "paused") setMode("playing");
  }, [clearInput, setMode]);

  useEffect(() => {
    let mounted = true;
    void loadRushProfile().then((saved) => {
      if (mounted) { profileRef.current = saved; setProfile(saved); }
    }).catch(() => { if (mounted) setError("Рекорды пока недоступны. Можно играть, но сохранение может не сработать."); })
      .finally(() => { if (mounted) setLoaded(true); });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReducedMotion(value); }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => { mounted = false; listener.remove(); };
  }, []);

  const persistResult = useCallback(async () => {
    if (!pendingResult.current) return;
    setSaving(true);
    try {
      const saved = await saveRushResult(pendingResult.current);
      setUnlocked(RUSH_STYLES.filter((style) => style.required > profileRef.current.delivered && style.required <= saved.delivered).map((style) => style.name));
      profileRef.current = saved;
      setProfile(saved);
      pendingResult.current = null;
      setError(null);
    } catch {
      setError("Результат не сохранился. Повтори сохранение перед следующим раундом.");
    } finally { setSaving(false); }
  }, []);

  useEffect(() => {
    if (!active) pause("Раунд на паузе — продолжим?");
  }, [active, pause]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => { if (state !== "active") pause("Раунд на паузе — продолжим?"); });
    return () => sub.remove();
  }, [pause]);

  useEffect(() => {
    if (!restEndsAt) { setRestRemaining(null); return; }
    const armed = restEndsAt > Date.now();
    const update = () => {
      const remaining = Math.max(0, Math.ceil((restEndsAt - Date.now()) / 1000));
      setRestRemaining(remaining);
      if (armed && remaining === 0 && restHandled.current !== restEndsAt) {
        restHandled.current = restEndsAt;
        pause("Отдых закончился — пора к подходу");
        if (modeRef.current === "paused") setPauseReason("Отдых закончился — пора к подходу");
      }
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [restEndsAt, pause]);

  useEffect(() => {
    if (Platform.OS !== "web" || !active) return;
    const keyboardDirection = () => {
      const held = keys.current;
      inputRef.current = { target: null, direction: {
        x: Number(held.has("ArrowRight") || held.has("KeyD")) - Number(held.has("ArrowLeft") || held.has("KeyA")),
        y: Number(held.has("ArrowDown") || held.has("KeyS")) - Number(held.has("ArrowUp") || held.has("KeyW")),
      } };
    };
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target?.tagName ?? "")) return;
      if (event.code === "Escape" || event.code === "KeyP") {
        if (event.repeat) return;
        event.preventDefault();
        if (modeRef.current === "playing") pause();
        else if (modeRef.current === "paused") resume();
        return;
      }
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(event.code) || modeRef.current !== "playing") return;
      event.preventDefault(); keys.current.add(event.code); keyboardDirection();
    };
    const keyup = (event: KeyboardEvent) => {
      const direction = inputRef.current.direction;
      if (keys.current.delete(event.code)) {
        event.preventDefault(); keyboardDirection();
        // A quick key tap still takes a small step if it lands between frames.
        if (keys.current.size === 0 && modeRef.current === "playing") {
          inputRef.current.target = { x: gameRef.current.player.x + direction.x * 12, y: gameRef.current.player.y + direction.y * 12 };
        }
      }
    };
    const blur = () => pause("Окно неактивно — игра на паузе");
    const visibility = () => { if (document.hidden) pause("Раунд на паузе — продолжим?"); };
    window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur); document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur); document.removeEventListener("visibilitychange", visibility); clearInput();
    };
  }, [active, clearInput, pause, resume]);

  useEffect(() => {
    if (mode !== "playing" || !active) return;
    let raf = 0, last = 0, painted = 0;
    const frame = (timestamp: number) => {
      if (modeRef.current !== "playing") return;
      const delta = last ? (timestamp - last) / 1000 : 0;
      last = timestamp;
      advanceRush(gameRef.current, inputRef.current, delta);
      const event = gameRef.current.event;
      if (event && event.id !== lastEvent.current) {
        lastEvent.current = event.id;
        if (feedbackRef.current) playRushFeedback(event.kind);
      }
      if (gameRef.current.finished) {
        clearInput();
        setNewBest(gameRef.current.score > profileRef.current.best);
        pendingResult.current = { id: gameRef.current.id, score: gameRef.current.score, delivered: gameRef.current.delivered };
        setMode("finished");
        void persistResult();
        return;
      }
      if (timestamp - painted >= 1000 / 30) { painted = timestamp; renderFrame((n) => n + 1); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mode, active, clearInput, pause, persistResult, setMode]);

  const start = () => {
    if (!loaded || saving || pendingResult.current) return;
    gameRef.current = createRush((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    clearInput(); lastEvent.current = 0;
    setNewBest(false); setUnlocked([]); setMode("playing");
  };
  const aim = (event: GestureResponderEvent) => {
    if (modeRef.current !== "playing") return;
    const { locationX, locationY } = event.nativeEvent;
    if (!Number.isFinite(locationX) || !Number.isFinite(locationY)) return;
    keys.current.clear();
    inputRef.current = { target: { x: locationX / boardWidth * RUSH_WIDTH, y: locationY / boardHeight * RUSH_HEIGHT }, direction: { x: 0, y: 0 } };
  };
  const stepDirection = (point: Point) => {
    if (modeRef.current !== "playing") return;
    keys.current.clear();
    const player = gameRef.current.player;
    inputRef.current = { direction: { x: 0, y: 0 }, target: { x: player.x + point.x * 58, y: player.y + point.y * 58 } };
  };
  const chooseStyle = async (style: RushStyle) => {
    setSaving(true);
    try {
      const saved = await saveRushStyle(style);
      profileRef.current = saved; setProfile(saved); setError(null);
    } catch { setError("Не удалось сохранить стиль. Попробуй ещё раз."); }
    finally { setSaving(false); }
  };
  const toggleFeedback = () => {
    const enabled = !feedback && enableRushFeedback();
    feedbackRef.current = enabled; setFeedback(enabled);
    if (enabled) playRushFeedback("pickup");
  };
  const remaining = Math.max(0, Math.ceil(ROUND_SECONDS - game.elapsed));
  const nextStyle = RUSH_STYLES.find((style) => style.required > profile.delivered);
  const action = (label: string, onPress: () => void, secondary = false, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.action, { backgroundColor: secondary ? "#29322B" : accent, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
    <Text style={{ fontSize: 15, fontWeight: "800", color: secondary ? "#F3F5FA" : "#162011", textAlign: "center" }}>{label}</Text>
  </Pressable>;

  return <ScrollView scrollEnabled={mode !== "playing"} contentContainerStyle={styles.page}>
    <View style={styles.header}>
      <View>
        <Text style={styles.eyebrow}>FORMA ARCADE / 01</Text>
        <Text style={styles.title}>GYM <Text style={{ color: uiAccent }}>RUSH</Text></Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${feedback ? "Выключить" : "Включить"} ${Platform.OS === "web" ? "звук" : "вибрацию"}`} accessibilityState={{ selected: feedback }} onPress={toggleFeedback} style={styles.iconButton}>
          <Icon source={Platform.OS === "web" ? feedback ? "volume-high" : "volume-off" : feedback ? "vibrate" : "vibrate-off"} size={21} color={feedback ? uiAccent : c.muted} />
        </Pressable>
        {mode === "playing" && <Pressable accessibilityRole="button" accessibilityLabel="Пауза" onPress={() => pause()} style={styles.iconButton}><Icon source="pause" size={23} color={c.ink} /></Pressable>}
      </View>
    </View>
    {restRemaining !== null && <Pressable accessibilityRole="button" accessibilityLabel="Вернуться к тренировке" onPress={onReturnWorkout} style={styles.restBanner}>
      <Icon source="timer-outline" size={18} color={c.green} />
      <Text style={{ color: c.ink, fontSize: 13, flex: 1 }}>{restRemaining > 0 ? `Отдых · ${Math.floor(restRemaining / 60)}:${String(restRemaining % 60).padStart(2, "0")}` : "Отдых закончен · к тренировке"}</Text>
      <Icon source="arrow-right" size={18} color={c.green} />
    </Pressable>}
    <Notice text={error} error />
    <View style={styles.stats}>
      <View style={styles.stat}><Text style={styles.label}>СЧЁТ</Text><Text style={styles.statNumber}>{game.score}</Text></View>
      <View style={[styles.stat, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: c.line }]}><Text style={styles.label}>ОСТАЛОСЬ</Text><Text style={[styles.statNumber, { color: remaining <= 10 ? c.coral : uiAccent }]}>{remaining}<Text style={{ fontSize: 14 }}> с</Text></Text></View>
      <View style={styles.stat}><Text style={styles.label}>РЕКОРД</Text><Text style={styles.statNumber}>{loaded ? profile.best : "—"}</Text></View>
    </View>
    <View style={{ height: boardHeight, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: "#3C4A40", backgroundColor: "#151E1B" }} onLayout={(event) => { if (event.nativeEvent.layout.width > 0) setBoardWidth(event.nativeEvent.layout.width); }}>
      <RushArena game={game} width={boardWidth} height={boardHeight} accent={accent} reducedMotion={reducedMotion} />
      {mode === "playing" && <View
        accessible={false} pointerEvents="box-only" style={[StyleSheet.absoluteFill, Platform.OS === "web" ? { touchAction: "none", cursor: "crosshair" } as object : null]}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={aim} onResponderMove={aim} onResponderTerminationRequest={() => false}
        onResponderTerminate={clearInput}
      />}
      {mode !== "playing" && <View style={styles.overlay}>
        <View style={[styles.overlayCard, { borderColor: `${accent}44` }, compact && { padding: 12, gap: 8 }]}>
          {!compact && <View style={[styles.overlayIcon, { backgroundColor: `${accent}18` }]}><Icon source={mode === "paused" ? "pause" : mode === "finished" ? newBest ? "trophy" : "flag-checkered" : "lightning-bolt"} size={30} color={accent} /></View>}
          <Text style={styles.overlayTitle}>{mode === "ready" ? "Движ в зале" : mode === "paused" ? "Пауза" : newBest ? "Новый рекорд!" : "Хороший забег"}</Text>
          <Text style={styles.overlayText}>{mode === "ready" ? "Собирай блины и неси к стойке.\nБольше груз — выше награда." : mode === "paused" ? pauseReason : `${game.score} очков · ${game.delivered} доставлено\nЛучшая серия доставок: ${game.bestChain}`}</Text>
          {mode === "ready" && !compact && <View style={styles.ruleRow}><Icon source="gesture-tap" size={17} color={accent} /><Text style={styles.ruleText}>Тапни, куда бежать, или веди пальцем</Text></View>}
          {mode === "finished" && unlocked.length > 0 && <Text style={{ color: accent, textAlign: "center", fontWeight: "700" }}>Открыт стиль: {unlocked.join(", ")}</Text>}
          {mode === "finished" && game.cargo > 0 && <Text style={styles.ruleText}>Осталось в руках: {game.cargo}. Очки — за доставку.</Text>}
          {mode === "ready" && action(loaded ? "Играть · 60 секунд" : "Загрузка…", start, false, !loaded || saving)}
          {mode === "paused" && <>{pauseReason.startsWith("Отдых") && action("К тренировке", onReturnWorkout)}{action("Продолжить игру", resume, pauseReason.startsWith("Отдых"))}</>}
          {mode === "finished" && (pendingResult.current ? action(saving ? "Сохраняем…" : "Повторить сохранение", () => void persistResult(), false, saving) : action("Ещё раунд", start, false, saving))}
          {mode === "finished" && pendingResult.current && !saving && action("Играть без сохранения", () => { pendingResult.current = null; start(); }, true)}
        </View>
      </View>}
    </View>
    <View style={styles.cargoBar}>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
          {Array.from({ length: MAX_CARGO }, (_, i) => <View key={i} style={{ width: 19, height: 9, borderRadius: 3, backgroundColor: i < game.cargo ? uiAccent : c.line }} />)}
          <Text style={{ color: c.ink, fontSize: 12, fontWeight: "700", marginLeft: 4 }}>{game.cargo}/5</Text>
        </View>
        <Text style={styles.hint}>{game.cargo ? `Доставь: +${cargoValue(game.cargo, game.chain)} · бонус ×${cargoMultiplier(game.cargo)}` : "5 блинов за доставку = 150 очков"}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 3 }}><Text style={{ color: uiAccent, fontSize: 12, fontWeight: "800" }}>{game.chain ? `Серия ×${game.chain}` : "Собери → сдай"}</Text><Text style={styles.hint}>{mode === "playing" ? `Темп ${rushLevel(game.elapsed)}/3` : "60 секунд на рекорд"}</Text></View>
    </View>
    {mode === "playing" && <>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 10 }}>
        {padDirections.map((direction) => <Pressable key={direction.label} accessibilityRole="button" accessibilityLabel={direction.label} onPress={() => stepDirection(direction.point)} style={({ pressed }) => [styles.pad, { backgroundColor: pressed ? c.soft : c.paper }]}><Icon source={direction.icon} size={24} color={uiAccent} /></Pressable>)}
      </View>
      <Text style={[styles.hint, { textAlign: "center" }]}>{Platform.OS === "web" ? "Мышь / WASD / стрелки · P или Esc — пауза" : "Веди пальцем по полю или используй стрелки"}</Text>
    </>}
    {(mode === "ready" || mode === "finished") && <View style={styles.stylesCard}>
      <View style={styles.header}><Text style={{ color: c.ink, fontSize: 14, fontWeight: "700" }}>Твой стиль</Text><Text style={styles.hint}>{nextStyle ? `${profile.delivered}/${nextStyle.required} доставлено` : "Все стили открыты"}</Text></View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {RUSH_STYLES.map((style) => {
          const locked = profile.delivered < style.required;
          const swatch = themeMode === "dark" ? style.color : lightRushAccents[style.id];
          return <Pressable key={style.id} accessibilityRole="button" accessibilityLabel={locked ? `${style.name}: доставь ${style.required} блинов для открытия` : `Стиль ${style.name}`} accessibilityState={{ selected: style.id === profile.style, disabled: locked || saving || !loaded }} disabled={locked || saving || !loaded} onPress={() => void chooseStyle(style.id)} style={{ flex: 1, minHeight: 51, borderRadius: 12, borderWidth: 1, borderColor: style.id === profile.style ? swatch : c.line, backgroundColor: style.id === profile.style ? `${swatch}0D` : c.bg, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", opacity: locked ? 0.65 : 1 }}>
            <Icon source={locked ? "lock-outline" : style.id === profile.style ? "check-circle" : "circle"} size={15} color={swatch} />
            <Text style={{ color: c.ink, fontSize: 12 }}>{style.name}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={styles.hint}>{nextStyle ? `Следующий — «${nextStyle.name}». Доставки копятся между раундами.` : "Стиль меняет оформление. Правила для всех одинаковые."}</Text>
    </View>}
  </ScrollView>;
}

const createStyles = (c: Palette) => StyleSheet.create({
  page: { padding: 16, paddingBottom: 24, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  eyebrow: { color: c.muted, fontSize: 9, letterSpacing: 2, fontWeight: "700", marginBottom: 4 },
  title: { color: c.ink, fontSize: 31, lineHeight: 35, fontWeight: "900", letterSpacing: -1 },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center" },
  restBanner: { minHeight: 42, flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 12, backgroundColor: c.soft, paddingHorizontal: 12 },
  stats: { flexDirection: "row", paddingVertical: 11, borderRadius: 16, backgroundColor: c.paper, borderWidth: 1, borderColor: c.line },
  stat: { flex: 1, alignItems: "center", gap: 3 },
  label: { color: c.muted, fontSize: 9, letterSpacing: 1, fontWeight: "600" },
  statNumber: { color: c.ink, fontSize: 26, lineHeight: 29, fontWeight: "800", fontVariant: ["tabular-nums"] },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "#06100B80", alignItems: "center", justifyContent: "center", padding: 18 },
  overlayCard: { width: "100%", maxWidth: 340, backgroundColor: "#101B17F5", borderWidth: 1, borderRadius: 22, padding: 20, gap: 14 },
  overlayIcon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  overlayTitle: { color: "#F3F5FA", fontSize: 27, fontWeight: "900", letterSpacing: -0.6, textAlign: "center" },
  overlayText: { color: "#C0CBC2", fontSize: 14, lineHeight: 21, textAlign: "center" },
  ruleRow: { flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center" },
  ruleText: { color: "#9CAE9F", fontSize: 11, lineHeight: 16, textAlign: "center", flexShrink: 1 },
  action: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cargoBar: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "space-between", backgroundColor: c.paper, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: c.line },
  hint: { color: c.muted, fontSize: 11, lineHeight: 16 },
  pad: { width: 52, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: c.line, borderRadius: 12 },
  stylesCard: { borderWidth: 1, borderColor: c.line, borderRadius: 16, backgroundColor: c.paper, padding: 14, gap: 12 },
});
