import React from "react";
import { View } from "react-native";
import { Text } from "react-native-paper";
import { RoundButton, useDesign } from "./design";
import { useDiaryStore } from "../store/useDiaryStore";
import { localDay, parseDay, shiftDay } from "../domain/day";
export function DaySelector() {
  const { s } = useDesign();
  const { day, busy, selectDay } = useDiaryStore();
  return (
    <View style={s.between}>
      <RoundButton
        icon="chevron-left"
        label="Предыдущий день"
        disabled={busy}
        onPress={() => void selectDay(shiftDay(day, -1))}
      />
      <Text style={{ fontWeight: "600" }}>
        {day === localDay() ? "Сегодня · " : ""}
        {parseDay(day).toLocaleDateString("ru-RU", {
          day: "numeric",
          month: "long",
        })}
      </Text>
      <RoundButton
        icon="chevron-right"
        label="Следующий день"
        disabled={busy || day >= localDay()}
        onPress={() => void selectDay(shiftDay(day, 1))}
      />
    </View>
  );
}
