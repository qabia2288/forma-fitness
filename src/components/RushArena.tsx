import React, { memo } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { BENCHES, DEPOT, hazardsAt, RUSH_HEIGHT, RUSH_WIDTH, type RushState } from "../game/gymRush";

const playerSprite = require("../../assets/gym-rush-player.png");
const Floor = memo(function Floor() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    {Array.from({ length: 9 }, (_, i) => <View key={`v${i}`} style={{ position: "absolute", left: `${i * 12.5}%`, top: 0, bottom: 0, width: 1, backgroundColor: "#FFFFFF06" }} />)}
    {Array.from({ length: 11 }, (_, i) => <View key={`h${i}`} style={{ position: "absolute", top: `${i * 10}%`, left: 0, right: 0, height: 1, backgroundColor: "#FFFFFF06" }} />)}
    <Text style={{ position: "absolute", left: 16, top: 12, fontSize: 9, letterSpacing: 2.5, fontWeight: "800", color: "#64726B" }}>FORMA / TRAINING FLOOR</Text>
    <Text style={{ position: "absolute", right: 16, bottom: 12, fontSize: 9, letterSpacing: 1.5, color: "#64726B" }}>01</Text>
  </View>;
});

export function RushArena({ game, width, height, accent, reducedMotion }: {
  game: RushState; width: number; height: number; accent: string; reducedMotion: boolean;
}) {
  const sx = width / RUSH_WIDTH, sy = height / RUSH_HEIGHT;
  const scale = Math.min(sx, sy);
  const size = (n: number) => n * scale;
  const event = game.event && game.event.until > game.elapsed ? game.event : null;
  const hit = event?.kind === "hit";
  const bob = !reducedMotion && game.moving ? Math.sin(game.elapsed * 21) * 2 : 0;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: "#151E1B" }]}>
    <Floor />
    {[98, ...(game.elapsed >= 20 ? [214] : []), ...(game.elapsed >= 40 ? [306] : [])].map((y) =>
      <View key={y} style={{ position: "absolute", left: 12, right: 12, top: y * sy - size(19), height: size(38), borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#FF987019", backgroundColor: "#FF987005", borderStyle: "dashed" }} />)}
    {BENCHES.map((bench, i) => <View key={i} style={{ position: "absolute", left: bench.x * sx, top: bench.y * sy, width: bench.width * sx, height: bench.height * sy, backgroundColor: "#3E4B48", borderRadius: 6, borderWidth: 2, borderColor: "#64716C", borderBottomWidth: 5, alignItems: "center", justifyContent: "center" }}>
      <Icon source="dumbbell" size={size(26)} color="#94A39C" />
    </View>)}
    <View style={{ position: "absolute", left: DEPOT.x * sx, top: DEPOT.y * sy, width: DEPOT.width * sx, height: DEPOT.height * sy, borderColor: accent, borderWidth: 2, borderRadius: 12, backgroundColor: `${accent}14`, alignItems: "center", justifyContent: "center", gap: 2 }}>
      <Icon source="tray-arrow-down" size={size(20)} color={accent} />
      <Text style={{ color: accent, fontSize: size(10), letterSpacing: 2, fontWeight: "900" }}>СДАТЬ</Text>
    </View>
    {game.plates.map((plate) => <View key={plate.id} style={{ position: "absolute", left: plate.x * sx - size(12), top: plate.y * sy - size(12), width: size(24), height: size(24), borderRadius: size(12), backgroundColor: "#91AFFF", borderWidth: size(3), borderColor: "#BFCEFF", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 0 #07120F" }}>
      <View style={{ width: size(7), height: size(7), borderRadius: size(4), backgroundColor: "#172122", borderWidth: 1, borderColor: "#DCE6FF" }} />
    </View>)}
    {hazardsAt(game.elapsed).map((hazard) => <View key={hazard.id} style={{ position: "absolute", left: hazard.x * sx - size(17), top: hazard.y * sy - size(17), width: size(34), height: size(34), borderRadius: size(17), backgroundColor: "#5A3026", borderWidth: 2, borderColor: "#FF9978", alignItems: "center", justifyContent: "center" }}>
      <Icon source="run" size={size(23)} color="#FFD6B9" />
    </View>)}
    <View style={{ position: "absolute", left: game.player.x * sx - size(19), top: game.player.y * sy - size(9), width: size(38), height: size(25), backgroundColor: `${accent}25`, borderColor: game.elapsed < game.invincibleUntil ? "#FFB5A0" : accent, borderWidth: 2, borderRadius: size(19) }} />
    <Image source={playerSprite} resizeMode="contain" style={{ position: "absolute", width: size(78), height: size(78), left: game.player.x * sx - size(39), top: game.player.y * sy - size(48) + bob, transform: [{ rotate: `${game.moving ? Math.sin(game.facing / 180 * Math.PI) * 12 : 0}deg` }], opacity: game.elapsed < game.invincibleUntil ? 0.72 : 1 }} />
    {game.cargo > 0 && <View style={{ position: "absolute", left: game.player.x * sx + size(12), top: game.player.y * sy - size(36), paddingHorizontal: 5, minWidth: size(20), height: size(20), borderRadius: 7, backgroundColor: accent, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size(12), fontWeight: "900", color: "#142011" }}>{game.cargo}</Text>
    </View>}
    {event && <View style={{ position: "absolute", left: 15, right: 15, top: 35, alignItems: "center" }}>
      <View style={{ backgroundColor: hit ? "#4B241E" : "#0B1513E8", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 7, borderWidth: 1, borderColor: hit ? "#F09174" : `${accent}55` }}>
        <Text style={{ color: hit ? "#FFC3AE" : accent, fontSize: 12, fontWeight: "800" }}>{event.text}</Text>
      </View>
    </View>}
  </View>;
}
