import React, { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import { Text } from "react-native-paper";
import { Action, Notice, useDesign } from "../components/design";
import { supabase } from "../auth/supabase";
export function RecoveryScreen({ onDone }: { onDone: () => void }) {
  const { c, s } = useDesign();
  const [password, setPassword] = useState(""), [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (busy) return;
    setError(null);
    if (password.length < 12 || password.length > 128) { setError("Пароль: от 12 до 128 символов."); return; }
    if (password !== repeat) { setError("Пароли не совпадают."); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) { setError("Не удалось обновить пароль. Проверьте ссылку или запросите новую."); return; }
      setPassword(""); setRepeat(""); onDone();
    } catch { setError("Нет соединения. Повторите позже."); }
    finally { setBusy(false); }
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
    <Text style={s.title}>Новый пароль</Text>
    <Text style={s.sub}>Придумай длинную уникальную фразу, которую легко запомнить.</Text>
    <Notice text={error} error />
    <View style={s.card}>
      {[["Новый пароль", password, setPassword], ["Повтори пароль", repeat, setRepeat]].map(([label, value, change]) => <View key={label as string} style={{ gap: 8 }}>
        <Text style={{ color: c.ink }}>{label as string}</Text>
        <TextInput accessibilityLabel={label as string} value={value as string} onChangeText={change as (value: string) => void} secureTextEntry editable={!busy} autoComplete="new-password" autoCapitalize="none" maxLength={128} style={{ minHeight: 54, borderWidth: 1, borderColor: c.line, color: c.ink, borderRadius: 14, paddingHorizontal: 15, fontSize: 16 }} />
      </View>)}
      <Action label={busy ? "Сохраняем…" : "Сохранить пароль"} disabled={busy} onPress={() => void save()} />
    </View>
  </ScrollView>;
}
