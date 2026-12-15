import { ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { C, F } from "./theme";

const LOGO = require("../assets/barista-logo.png");

/** Dark espresso background with a warm maroon glow at the top. */
export function Backdrop({ children }: { children: ReactNode }) {
  return (
    <View style={s.fill}>
      <LinearGradient colors={[C.bg2, C.bg]} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={["rgba(74,13,16,0.95)", "rgba(74,13,16,0)"]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.55 }} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={["rgba(241,89,49,0)", "rgba(241,89,49,0.14)"]} start={{ x: 0.3, y: 0.6 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

export function Logo({ width = 74 }: { width?: number }) {
  return <Image source={LOGO} style={{ width, height: width * 0.525 }} contentFit="contain" accessibilityLabel="Barista" />;
}

export function Brand() {
  return (
    <View style={s.brand}>
      <Logo />
      <View style={s.tag}><Text style={s.tagText}>TILL</Text></View>
    </View>
  );
}

export function Kicker({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.kicker, style]}>{children}</Text>;
}

export function H1({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.h1, style]} accessibilityRole="header">{children}</Text>;
}

export function P({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.p, style]}>{children}</Text>;
}

/** Primary button: Barista orange with a soft glow. */
export function Button({ title, onPress, disabled, busy, big, style }: { title: string; onPress: () => void; disabled?: boolean; busy?: boolean; big?: boolean; style?: ViewStyle }) {
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [s.btnWrap, big && { height: 64, borderRadius: 20 }, { opacity: disabled ? 0.55 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      <LinearGradient colors={[C.orange2, C.orange, C.orangeDeep]} locations={[0, 0.55, 1]} style={[s.btn, big && { borderRadius: 20 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={[s.btnText, big && { fontSize: 18 }]}>{title}</Text>}
      </LinearGradient>
    </Pressable>
  );
}

export function Ghost({ title, onPress, disabled, style }: { title: string; onPress: () => void; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [s.ghost, { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 }, style]}>
      <Text style={s.ghostText}>{title}</Text>
    </Pressable>
  );
}

/** Fades and lifts content in when a screen appears. */
export function Enter({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const a = useState(() => new Animated.Value(0))[0];
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a]);
  return <Animated.View style={[{ flex: 1, opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }, style]}>{children}</Animated.View>;
}

export const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  tag: { borderWidth: 1, borderColor: "rgba(241,89,49,0.5)", borderRadius: 999, paddingHorizontal: 8, paddingTop: 3, paddingBottom: 2 },
  tagText: { color: C.orange, fontFamily: F.semibold, fontSize: 10, letterSpacing: 2.2 },
  kicker: { color: C.orange, fontFamily: F.semibold, fontSize: 11, letterSpacing: 2.6, textTransform: "uppercase" },
  h1: { color: C.ink, fontFamily: F.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.5 },
  p: { color: C.mute, fontFamily: F.regular, fontSize: 15, lineHeight: 23 },
  btnWrap: { height: 56, borderRadius: 18, backgroundColor: C.orangeDeep, shadowColor: C.orange, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  btn: { flex: 1, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  btnText: { color: "#fff", fontFamily: F.semibold, fontSize: 16, letterSpacing: 0.2 },
  ghost: { height: 46, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.glass, alignItems: "center", justifyContent: "center" },
  ghostText: { color: C.ink, fontFamily: F.medium, fontSize: 14 },
});
