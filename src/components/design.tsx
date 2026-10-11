import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as NativeInput,
  View,
  type ViewStyle,
} from "react-native";
import { Icon, Text } from "react-native-paper";
import { useAppTheme } from "../theme/ThemeProvider";
import { palettes, type Palette } from "../theme/palette";

const createStyles = (c: Palette) => StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 34, gap: 22 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  stack: { gap: 14 },
  card: {
    backgroundColor: c.paper,
    borderRadius: 22,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: c.line,
  },
  label: { fontSize: 13, color: c.muted },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -1.2, color: c.ink },
  sub: { fontSize: 15, lineHeight: 22, color: c.muted },
  number: {
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -1,
    color: c.ink,
    fontVariant: ["tabular-nums"],
  },
  caption: {
    fontSize: 11,
    color: c.muted,
    letterSpacing: 1.1,
    fontWeight: "700",
  },
  line: { height: 1, backgroundColor: c.line },
});
const themedStyles = { dark: createStyles(palettes.dark), light: createStyles(palettes.light) };

export function useDesign() {
  const { colors, mode } = useAppTheme();
  return { c: colors, s: themedStyles[mode] };
}

export function Action({
  label,
  onPress,
  icon,
  secondary = false,
  disabled = false,
  small = false,
}: {
  label: string;
  onPress: () => void;
  icon?: string;
  secondary?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const { c } = useDesign();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: small ? 44 : 54,
        paddingHorizontal: small ? 14 : 20,
        paddingVertical: 12,
        borderRadius: small ? 14 : 17,
        backgroundColor: secondary ? c.soft : c.green,
        opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      })}
    >
      {icon && (
        <Icon source={icon} size={20} color={secondary ? c.green : c.onAccent} />
      )}
      <Text
        style={{
          fontSize: small ? 13 : 15,
          fontWeight: "700",
          color: secondary ? c.green : c.onAccent,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function RoundButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { c } = useDesign();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: c.soft,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Icon source={icon} size={22} color={c.ink} />
    </Pressable>
  );
}
export function Field({
  label,
  value,
  onChange,
  placeholder,
  number = false,
  disabled = false,
  style,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  number?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { c, s } = useDesign();
  return (
    <View style={[{ gap: 8, flexShrink: 1 }, style]}>
      <Text style={s.label}>{label}</Text>
      <NativeInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={number ? "decimal-pad" : "default"}
        style={{
          backgroundColor: c.bg,
          borderWidth: 1,
          borderColor: c.line,
          borderRadius: 14,
          minHeight: 54,
          paddingHorizontal: 14,
          fontSize: 18,
          color: c.ink,
        }}
      />
    </View>
  );
}
export function TogglePill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { c } = useDesign();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderRadius: 16,
        backgroundColor: selected ? c.green : c.soft,
        borderWidth: 1,
        borderColor: selected ? c.green : c.line,
      }}
    >
      <Text
        style={{
          color: selected ? c.onAccent : c.muted,
          fontSize: 13,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  const { c, s } = useDesign();
  return (
    <View style={s.between}>
      <Text style={{ fontSize: 19, fontWeight: "600", color: c.ink }}>
        {title}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text style={{ color: c.green, fontSize: 13, fontWeight: "600" }}>
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
export function Empty({
  icon,
  title,
  body,
}: {
  icon: string;
  title: string;
  body: string;
}) {
  const { c, s } = useDesign();
  return (
    <View style={{ padding: 20, alignItems: "center", gap: 10 }}>
      <Icon source={icon} size={32} color={c.green} />
      <Text
        style={{
          fontSize: 17,
          fontWeight: "600",
          textAlign: "center",
          color: c.ink,
        }}
      >
        {title}
      </Text>
      <Text style={[s.sub, { textAlign: "center" }]}>{body}</Text>
    </View>
  );
}
export function Notice({
  text,
  error = false,
}: {
  text: string | null;
  error?: boolean;
}) {
  const { c } = useDesign();
  return text ? (
    <View
      style={{
        padding: 12,
        borderRadius: 12,
        backgroundColor: error ? c.errorBg : c.soft,
      }}
    >
      <Text
        accessibilityLiveRegion="polite"
        style={{ color: error ? c.red : c.green, fontSize: 13, lineHeight: 19 }}
      >
        {text}
      </Text>
    </View>
  ) : null;
}
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { c, s } = useDesign();
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => sub.remove();
  }, []);
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? "none" : "slide"}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{
          flex: 1,
          backgroundColor: "#000000B3",
          justifyContent: "flex-end",
        }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 480,
            alignSelf: "center",
            maxHeight: "92%",
            backgroundColor: c.paper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingTop: 14,
          }}
        >
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: c.line,
              alignSelf: "center",
              marginBottom: 6,
            }}
          />
          <View style={[s.between, { paddingHorizontal: 22 }]}>
            <Text
              style={{ fontSize: 22, fontWeight: "600", flex: 1, color: c.ink }}
            >
              {title}
            </Text>
            <RoundButton icon="close" label="Закрыть" onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 22, paddingBottom: 34, gap: 18 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
