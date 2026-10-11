import React from "react";
import { ScrollView, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { Action, useDesign } from "../components/design";
export function WelcomeScreen({ onLogin, onSignup, onGuest }: { onLogin: () => void; onSignup: () => void; onGuest: () => void }) {
  const { c, s } = useDesign();
  return <ScrollView contentContainerStyle={[s.page, { flexGrow: 1, justifyContent: "center", paddingVertical: 48 }]}>
    <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: c.soft, justifyContent: "center", alignItems: "center", marginBottom: 20 }}><Icon source="dumbbell" color={c.green} size={38} /></View>
    <Text style={s.caption}>FORMA · ТВОЙ РИТМ</Text>
    <Text style={[s.title, { fontSize: 40, lineHeight: 46 }]}>Твой прогресс.{"\n"}Каждый день.</Text>
    <Text style={[s.sub, { fontSize: 17, marginBottom: 20 }]}>Тренировки, питание и привычки в одном месте. Начни с малого — увидишь, как далеко зайдёшь.</Text>
    <View style={[s.card, { marginBottom: 16 }]}>
      {[['dumbbell', 'Записывай подходы и улучшай результаты'], ['silverware-fork-knife', 'Следи за питанием и водой'], ['chart-line', 'Видь, как меняется твоя форма']].map(([icon, label]) => <View key={icon} style={[s.row, { gap: 12 }]}><Icon source={icon} color={c.green} size={22} /><Text style={{ flex: 1, color: c.ink, fontSize: 15 }}>{label}</Text></View>)}
    </View>
    <Action label="Создать аккаунт" onPress={onSignup} />
    <Action label="Уже есть аккаунт? Войти" secondary onPress={onLogin} />
    <Action label="Попробовать без регистрации" secondary small onPress={onGuest} />
    <Text style={[s.label, { textAlign: "center", marginTop: 10 }]}>В гостевом режиме записи остаются на этом устройстве.</Text>
  </ScrollView>;
}
