import { Vibration } from "react-native";
export function enableRushFeedback() { return true; }
export function playRushFeedback(kind: "pickup" | "delivery" | "hit" | "level") {
  Vibration.vibrate(kind === "hit" ? 65 : kind === "delivery" ? 30 : 12);
}
