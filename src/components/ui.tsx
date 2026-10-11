import { useMemo } from "react";
import { useDesign } from "./design";
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { StoredMetric } from '../types/diary';
import { currentMetric } from '../domain/diary';
function useLegacyDesign() {
  const { c } = useDesign();
  return useMemo(() => {
const colors = { bg: c.bg, surface: c.paper, elevated: c.soft, text: c.ink, muted: c.muted, teal: c.green, amber: c.coral, error: c.red };
const ui = StyleSheet.create({
  page: { padding: 20, gap: 20, paddingBottom: 36 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  stack: { gap: 12 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: 18, gap: 12, borderWidth: 1, borderColor: c.line },
  muted: { color: colors.muted },
  eyebrow: { color: colors.teal, letterSpacing: 2, fontSize: 11, fontWeight: '700' },
  value: { fontSize: 30, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
});
return { colors, ui };
  }, [c]);
}
export function ResourcePill({ icon, value, label, tint }: { icon: string; value: number; label: string; tint: string }) {
  const { colors, ui } = useLegacyDesign();
  return <View style={{ flex: 1, minWidth: 125, backgroundColor: colors.surface, padding: 16, borderRadius: 16, gap: 6 }} accessibilityLabel={`${label}: ${value}`}>
    <View style={ui.row}><Icon source={icon} size={20} color={tint} /><Text style={{ color: tint }} variant="labelMedium">{label}</Text></View><Text style={ui.value}>{value.toLocaleString('ru-RU')}</Text>
  </View>;
}
export function metricStatus(m: StoredMetric): string {
  const labels: Record<StoredMetric['status'], string> = { available: m.source === 'healthkit' ? 'HealthKit' : 'Health Connect', manual: 'Введено вручную', empty: 'Нет данных', unavailable: 'Health недоступен', denied: 'Нет разрешения', 'empty-or-denied': 'Нет данных или доступа', 'needs-source': 'Выберите источник сна', error: 'Ошибка чтения' };
  return `${labels[m.status]}${m.value !== null && !currentMetric(m) ? ' · последнее сохранённое значение' : ''}`;
}
export function MetricTile({ title, value, unit, metric }: { title: string; value?: string; unit: string; metric: StoredMetric }) {
  const { colors, ui } = useLegacyDesign();
  return <View style={[ui.card, { flex: 1, minWidth: 140 }]}>
    <Text variant="labelLarge" style={ui.muted}>{title}</Text>
    <Text variant="headlineMedium">{metric.value === null ? '—' : value ?? metric.value.toLocaleString('ru-RU')} <Text style={ui.muted} variant="bodySmall">{unit}</Text></Text>
    <Text variant="bodySmall" style={{ color: currentMetric(metric) ? colors.muted : colors.amber }}>{metricStatus(metric)}</Text>
    {metric.recordedAt && <Text variant="bodySmall" style={ui.muted}>{new Date(metric.recordedAt).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</Text>}
  </View>;
}
