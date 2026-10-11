import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from "react-native";
import { Text } from "react-native-paper";
import { Action, Notice, RoundButton, useDesign } from "../components/design";
import { supabase } from "../auth/supabase";

function friendlyError(error: { message: string; status?: number; code?: string }) {
  if (error.code === "email_address_not_authorized") return "Регистрация ещё готовится: отправка писем пока не подключена. Можно попробовать Forma без аккаунта.";
  if (error.code === "invalid_credentials") return "Почта или пароль не совпадают.";
  if (error.code === "email_not_confirmed") return "Сначала подтвердите почту по ссылке в письме.";
  if (error.status === 429) return "Слишком много попыток. Подождите немного и повторите.";
  if (error.code === "user_already_exists") return "Этот адрес уже зарегистрирован. Попробуйте войти.";
  if (error.code === "weak_password") return "Пароль слишком простой. Используйте длинную уникальную фразу.";
  if (error.code === "signup_disabled") return "Регистрация временно отключена.";
  return "Не удалось связаться с сервисом входа или выполнить запрос. Попробуйте позже.";
}
const webCallback = () => Platform.OS === "web" ? `${window.location.origin}/` : undefined;
export function AuthScreen({ initial, onClose }: { initial: "login" | "signup"; onClose: () => void }) {
  const { c, s } = useDesign();
  const [mode, setMode] = useState(initial);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState(false);
  const [forgot, setForgot] = useState(false);
  const address = email.trim().toLowerCase();
  const requestReset = async () => {
    if (busy) return;
    setError(null); setMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError("Введите корректную почту."); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: webCallback() });
      if (error) setError(friendlyError(error));
      else setMessage("Если для этого адреса доступно восстановление, придёт письмо со ссылкой. Проверьте «Спам».");
    } catch { setError("Нет соединения. Повторите позже."); }
    finally { setBusy(false); }
  };
  const switchMode = () => { setMode(mode === "login" ? "signup" : "login"); setError(null); setMessage(null); setPassword(""); setRepeat(""); setConfirmation(false); };
  const submit = async () => {
    if (busy) return;
    setError(null); setMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) { setError("Введите корректную почту."); return; }
    if (!password) { setError("Введите пароль."); return; }
    if (mode === "signup") {
      if (name.trim().length < 2 || name.trim().length > 40) { setError("Имя: от 2 до 40 символов."); return; }
      if (password.length < 12 || password.length > 128) { setError("Пароль: от 12 до 128 символов. Лучше длинная уникальная фраза."); return; }
      if (password !== repeat) { setError("Пароли не совпадают."); return; }
    }
    setBusy(true);
    try {
      const result = mode === "login"
        ? await supabase.auth.signInWithPassword({ email: address, password })
        : await supabase.auth.signUp({ email: address, password, options: { data: { name: name.trim() }, emailRedirectTo: webCallback() } });
      if (result.error) { setError(friendlyError(result.error)); return; }
      setPassword(""); setRepeat("");
      if (result.data.session) onClose();
      else { setConfirmation(true); setMessage("Если адрес доступен для регистрации, на него придёт письмо. Подтвердите почту, затем вернитесь в Forma и войдите. Проверьте также «Спам»."); }
    } catch { setError("Нет соединения. Проверьте интернет и повторите."); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: webCallback() } });
      if (error) setError(friendlyError(error));
      else setMessage("Письмо запрошено повторно. Если не пришло, проверьте «Спам» или подождите немного.");
    } catch { setError("Нет соединения. Повторите позже."); }
    finally { setBusy(false); }
  };
  const input = (label: string, value: string, change: (value: string) => void, kind: "name" | "email" | "password" | "repeat") => (
    <View style={{ gap: 7 }}>
      <Text style={{ color: c.ink, fontWeight: "700" }}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={change} editable={!busy}
        autoCapitalize={kind === "name" ? "words" : "none"} autoCorrect={false}
        keyboardType={kind === "email" ? "email-address" : "default"}
        autoComplete={kind === "name" ? "name" : kind === "email" ? "email" : mode === "signup" ? "new-password" : "current-password"}
        secureTextEntry={(kind === "password" || kind === "repeat") && !visible}
        maxLength={kind === "name" ? 40 : kind === "email" ? 254 : 128}
        onSubmitEditing={kind === "password" && mode === "login" || kind === "repeat" ? () => void submit() : undefined}
        placeholderTextColor={c.muted} style={{ minHeight: 54, borderWidth: 1, borderColor: c.line, borderRadius: 14, backgroundColor: c.bg, color: c.ink, paddingHorizontal: 15, fontSize: 16 }} />
    </View>
  );
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
      <RoundButton icon="arrow-left" label="Назад" onPress={() => { if (!busy) onClose(); }} />
      <Text style={s.caption}>FORMA · ТВОЙ РИТМ</Text>
      <Text style={s.title}>{forgot ? "Восстановить пароль" : confirmation ? "Проверь почту" : mode === "login" ? "С возвращением" : "Твой аккаунт"}</Text>
      <Text style={s.sub}>{mode === "login" ? "Войди и продолжи в своём профиле." : "Начни с почты и пароля. Без лишних анкет."}</Text>
      <Notice text={error} error /><Notice text={message} />
      {forgot ? <View style={s.card}>
        {input("Почта", email, setEmail, "email")}
        <Action label={busy ? "Подожди…" : "Отправить ссылку"} disabled={busy} onPress={() => void requestReset()} />
        <Action label="Вернуться ко входу" secondary disabled={busy} onPress={() => { setForgot(false); setError(null); setMessage(null); }} />
      </View> : !confirmation && <View style={s.card}>
        {mode === "signup" && input("Имя", name, setName, "name")}
        {input("Почта", email, setEmail, "email")}
        {input("Пароль", password, setPassword, "password")}
        {mode === "signup" && <Text style={s.label}>Не менее 12 символов. Не используй пароль от почты.</Text>}
        {mode === "signup" && input("Повтори пароль", repeat, setRepeat, "repeat")}
        <Action label={visible ? "Скрыть пароль" : "Показать пароль"} secondary small disabled={busy} onPress={() => setVisible(!visible)} />
        <Action label={busy ? "Подожди…" : mode === "login" ? "Войти" : "Создать аккаунт"} disabled={busy} onPress={() => void submit()} />
        {mode === "login" && Platform.OS === "web" && <Action label="Забыли пароль?" secondary small disabled={busy} onPress={() => { setForgot(true); setPassword(""); setError(null); setMessage(null); }} />}
      </View>}
      {confirmation && <Action label="Отправить письмо ещё раз" secondary disabled={busy} onPress={() => void resend()} />}
      {!forgot && <Action label={confirmation ? "Перейти ко входу" : mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"} secondary disabled={busy} onPress={switchMode} />}
      <Text style={s.label}>{Platform.OS === "web" ? "Записи аккаунта сохраняются в облаке и доступны после входа с другого устройства. Гостевой дневник остаётся только в этом браузере." : "Аккаунт и гостевой режим хранят записи отдельно на этом устройстве."}</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
