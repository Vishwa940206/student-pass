import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import Svg, { Circle, Path } from "react-native-svg";
import { C, F } from "./theme";
import { Button, Enter, Ghost, H1, Kicker, Logo, P } from "./ui";
import { lkr, type Done, type Outlet, type Preview, type Till } from "./api";
import { fmtDistance, rankOutlets, type Fix } from "./geo";

/* ───────── Sign in ───────── */

export function SignIn({ onSubmit }: { onSubmit: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pw = useRef<React.ComponentRef<typeof TextInput>>(null);
  const go = async () => {
    if (!email.trim() || !password) return;
    setBusy(true); setError(null);
    try { await onSubmit(email.trim(), password); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={st.signin} keyboardShouldPersistTaps="handled">
        <View style={st.hero}>
          <Steam />
          <Logo width={150} />
          <Kicker style={{ marginTop: 16 }}>Student coffee till</Kicker>
        </View>
        <View style={{ gap: 14 }}>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="username" returnKeyType="next" onSubmitEditing={() => pw.current?.focus()} />
          <Field ref={pw} label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={go} />
          {error && <Text style={st.err} accessibilityRole="alert">{error}</Text>}
          <Button title="Sign in" onPress={go} busy={busy} disabled={!email.trim() || !password} />
          <Text style={st.fine}>Use the login your Barista admin gave you.</Text>
        </View>
        <Text style={st.powered}>WITH STUDENT PASS</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ref, ...props }: { label: string; ref?: React.Ref<React.ComponentRef<typeof TextInput>> } & React.ComponentProps<typeof TextInput>) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput ref={ref} {...props} autoCapitalize="none" autoCorrect={false} placeholderTextColor={C.faint} selectionColor={C.orange}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[st.input, focus && st.inputFocus]} />
    </View>
  );
}

function Steam() {
  return (
    <View style={{ flexDirection: "row", gap: 14, height: 56, alignItems: "flex-end", marginBottom: 6 }}>
      {[0, 1, 2].map((i) => <SteamLine key={i} delay={i * 1000} tall={i === 1} />)}
    </View>
  );
}
function SteamLine({ delay, tall }: { delay: number; tall: boolean }) {
  const a = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(a, { toValue: 1, duration: 3200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 0, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [a, delay]);
  return (
    <Animated.View style={{ width: 6, height: tall ? 54 : 44, borderRadius: 6, backgroundColor: "rgba(241,89,49,0.5)",
      opacity: a.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.9, 0] }),
      transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, -18] }) }] }} />
  );
}

/* ───────── Outlet ───────── */

export function OutletPicker({ till, current, fix, onPick }: { till: Till; current: string | null; fix: Fix | null; onPick: (id: string) => void }) {
  const geo = till.locations.some((l) => l.lat != null);
  return (
    <Enter>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        <Kicker>Good to see you, {till.user.name.split(" ")[0]}</Kicker>
        <H1>Which outlet are you at?</H1>
        <P>{geo && !fix ? "Turn on location so the app can find your outlet. Outlets with a saved location only accept phones that are there." : geo ? "Sorted by distance. Outlets out of range can’t redeem from this phone." : "This phone remembers it. You can change it any time from the top bar."}</P>
        {till.locations.length === 0
          ? <View style={st.empty}><P>No outlets are open for redemptions yet. Ask your Barista admin to add your outlet.</P></View>
          : rankOutlets(till.locations, fix).map(({ o: l, d, inRange }) => (
            <Pressable key={l.id} onPress={() => onPick(l.id)} accessibilityRole="button" accessibilityLabel={`${l.name}, ${l.district}${d != null ? `, ${fmtDistance(d)} away` : ""}${inRange ? ", you’re here" : ""}`}
              style={({ pressed }) => [st.outlet, l.id === current && st.outletOn, inRange === false && { opacity: 0.55 }, pressed && { transform: [{ scale: 0.99 }] }]}>
              <View style={st.code}><Text style={st.codeText}>{l.code}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={st.outletName}>{l.name}{inRange ? "  📍 You’re here" : ""}</Text>
                <Text style={st.outletMeta}>{l.district} · {l.today} coffee{l.today === 1 ? "" : "s"} today{d != null ? ` · ${fmtDistance(d)} away` : ""}</Text>
              </View>
              <Text style={{ color: C.mute, fontSize: 22 }}>›</Text>
            </Pressable>
          ))}
      </ScrollView>
    </Enter>
  );
}

/* ───────── Scanner ───────── */

export function Scanner({ outlet, checking, onCode, onManual }: { outlet: Outlet; checking: boolean; onCode: (c: string) => void; onManual: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const fired = useRef(false);
  useEffect(() => { if (!checking) fired.current = false; }, [checking]);

  const laser = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(laser, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(laser, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [laser]);

  const W = 264;
  return (
    <Enter style={{ gap: 14 }}>
      <View style={st.cam}>
        {permission?.granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={checking ? undefined : (r) => {
              if (fired.current || !r.data?.startsWith("BC1.")) return;
              fired.current = true; onCode(r.data);
            }} />
        ) : (
          <View style={st.camAsk}>
            <P style={{ textAlign: "center" }}>{permission?.canAskAgain === false ? "Camera access is off for Barista Till. Turn it on in the phone’s Settings, or type the code instead." : "Barista Till needs the camera to scan students’ coffee QR codes."}</P>
            {permission?.canAskAgain !== false && <Button title="Allow camera" onPress={requestPermission} style={{ alignSelf: "stretch" }} />}
          </View>
        )}
        {permission?.granted && (
          <View style={st.maskWrap} pointerEvents="none">
            <View style={[st.window, { width: W, height: W }]}>
              <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
              {!checking && <Animated.View style={[st.laser, { transform: [{ translateY: laser.interpolate({ inputRange: [0, 1], outputRange: [W * 0.08, W * 0.9] }) }] }]} />}
              {checking && <View style={st.checking}><ActivityIndicator color={C.orange} /><Text style={st.checkingText}>Checking…</Text></View>}
            </View>
          </View>
        )}
        {permission?.granted && (
          <Pressable onPress={() => setTorch(!torch)} style={[st.torch, torch && { backgroundColor: C.orange, borderColor: "transparent" }]} accessibilityRole="switch" accessibilityState={{ checked: torch }} accessibilityLabel="Torch">
            <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M8 2h8l-1 6h-6zM9 8h6l-1 6v8h-4v-8z" fill={C.ink} /></Svg>
          </Pressable>
        )}
      </View>
      <View style={st.sheet}>
        <Text style={st.sheetTitle}>Scan the student’s Coffee Redeem QR</Text>
        <View style={st.stats}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flexShrink: 1 }}>
            <Text style={st.statNum}>{outlet.today}</Text><Text style={st.statLbl} numberOfLines={1}>today at {outlet.name}</Text>
          </View>
          <Ghost title="Type code" onPress={onManual} />
        </View>
      </View>
    </Enter>
  );
}

function Corner({ pos }: { pos: "tl" | "tr" | "bl" | "br" }) {
  const b = 4, r = 26, size = 46;
  const style = {
    tl: { left: -2, top: -2, borderLeftWidth: b, borderTopWidth: b, borderTopLeftRadius: r },
    tr: { right: -2, top: -2, borderRightWidth: b, borderTopWidth: b, borderTopRightRadius: r },
    bl: { left: -2, bottom: -2, borderLeftWidth: b, borderBottomWidth: b, borderBottomLeftRadius: r },
    br: { right: -2, bottom: -2, borderRightWidth: b, borderBottomWidth: b, borderBottomRightRadius: r },
  }[pos];
  return <View style={[{ position: "absolute", width: size, height: size, borderColor: C.orange }, style]} />;
}

export function Manual({ onCheck, onBack }: { onCheck: (c: string) => void; onBack: () => void }) {
  const [code, setCode] = useState("");
  return (
    <Enter>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, gap: 14 }}>
        <H1>Type the code</H1>
        <P>If the camera won’t read it, ask the student to copy the code from Coffee Redeem and type or paste it here. It starts with BC1.</P>
        <Field label="Coffee code" value={code} onChangeText={setCode} placeholder="BC1.…" autoFocus returnKeyType="go" onSubmitEditing={() => onCheck(code)} />
        <Button title="Check code" onPress={() => onCheck(code)} disabled={!code.trim()} />
        <Ghost title="Back to camera" onPress={onBack} style={{ height: 52 }} />
      </KeyboardAvoidingView>
    </Enter>
  );
}

/* ───────── Review ───────── */

export function Review({ p, onConfirm, onCancel, onExpired }: { p: Preview; onConfirm: () => Promise<void>; onCancel: () => void; onExpired: () => void }) {
  const [busy, setBusy] = useState(false);
  const end = Date.parse(p.confirmBy);
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  const done = useRef(false);
  useEffect(() => {
    const i = setInterval(() => {
      const l = Math.max(0, end - Date.now()); setLeft(l);
      if (l === 0 && !done.current) { done.current = true; onExpired(); }
    }, 250);
    return () => clearInterval(i);
  }, [end, onExpired]);
  const free = p.studentPaysCents === 0;
  const secs = Math.ceil(left / 1000);
  return (
    <Enter>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between", gap: 22, paddingBottom: 8 }}>
        <View style={{ gap: 22 }}>
          <View style={st.valid}><View style={st.tick}><Text style={{ color: "#06210f", fontFamily: F.bold, fontSize: 13 }}>✓</Text></View><Text style={st.validText}>Valid coffee code</Text></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <View style={st.avatar}><Text style={st.avatarText}>{p.student.firstName.charAt(0).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={st.name} numberOfLines={1} adjustsFontSizeToFit>{p.student.firstName}</Text>
              <Text style={st.uni}>{p.student.institution}</Text>
            </View>
          </View>
          <View style={st.ticket}>
            <Row label={p.coffee} value={lkr(p.priceCents)} />
            <Row label={`Barista discount · ${p.discountBps / 100}%`} value={`− ${lkr(p.discountCents)}`} />
            <Row label={p.payer === "INSTITUTION" ? `Billed to ${p.student.institution}` : "Student pays"} value={lkr(p.payableCents)} />
            <View style={st.perf}><View style={[st.notch, { left: -29 }]} /><View style={[st.notch, { right: -29 }]} /></View>
            <View style={st.collect}>
              <Text style={st.collectLbl}>{free ? "COLLECT" : "COLLECT FROM STUDENT"}</Text>
              <Text style={[st.collectVal, free && { color: "#C2401C" }]}>{free ? "Nothing · Free" : lkr(p.studentPaysCents)}</Text>
            </View>
          </View>
        </View>
        <View style={{ gap: 12 }}>
          <Button big title={busy ? "Redeeming…" : "Confirm & serve"} busy={busy} onPress={async () => { setBusy(true); await onConfirm(); }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Ghost title="Cancel" onPress={onCancel} disabled={busy} />
            <Text style={[st.timer, secs <= 20 && { color: C.coral, fontFamily: F.semibold }]}>Confirm within {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</Text>
          </View>
        </View>
      </ScrollView>
    </Enter>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <View style={st.row}><Text style={st.rowLbl} numberOfLines={1}>{label}</Text><Text style={st.rowVal}>{value}</Text></View>;
}

/* ───────── Success / problem ───────── */

const AUTO_NEXT_MS = 9000;

export function Success({ d, onNext }: { d: Done; onNext: () => void }) {
  const pop = useState(() => new Animated.Value(0))[0];
  const ring = useState(() => new Animated.Value(0))[0];
  const bar = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    Animated.timing(bar, { toValue: 0, duration: AUTO_NEXT_MS, easing: Easing.linear, useNativeDriver: true }).start();
    const t = setTimeout(onNext, AUTO_NEXT_MS);
    return () => { loop.stop(); clearTimeout(t); };
  }, [pop, ring, bar, onNext]);
  const free = d.studentPaysCents === 0;
  return (
    <Enter style={{ alignItems: "center", justifyContent: "center", gap: 16 }}>
      <View style={{ width: 150, height: 150, alignItems: "center", justifyContent: "center" }}>
        <Animated.View style={[st.ring, { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.35] }) }] }]} />
        <Animated.View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: C.orange, transform: [{ scale: pop }], boxShadow: "0 14px 34px rgba(241,89,49,0.45)" }}>
          <Svg width={96} height={96} viewBox="0 0 80 80"><Circle cx={40} cy={40} r={38} fill={C.orange} /><Path d="M24 41 l11 11 22 -24" stroke="#fff" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
        </Animated.View>
      </View>
      <Kicker>Redeemed</Kicker>
      <Text style={[st.h1c]}>Serve {d.student?.firstName ?? "the student"}{"\n"}<Text style={{ color: C.orange, fontFamily: F.medium }}>a {d.coffee}</Text></Text>
      <View style={[st.pill, free && { backgroundColor: "rgba(241,89,49,0.16)" }]}><Text style={[st.pillText, free && { color: C.coral }]}>{free ? "Nothing to collect · it’s free" : `Collect ${lkr(d.studentPaysCents)}`}</Text></View>
      <Text style={st.receipt}>Receipt <Text style={{ color: C.ink, fontFamily: F.semibold, letterSpacing: 0.6 }}>{d.ref}</Text> · {d.outlet}</Text>
      <Button title="Scan next student" onPress={onNext} style={{ alignSelf: "stretch", marginTop: 10 }} />
      <View style={st.autoTrack}><Animated.View style={[st.autoBar, { transform: [{ scaleX: bar }] }]} /></View>
    </Enter>
  );
}

export function Problem({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <Enter style={{ alignItems: "center", justifyContent: "center", gap: 16 }}>
      <View style={st.x}><Text style={{ color: "#fff", fontFamily: F.bold, fontSize: 44 }}>!</Text></View>
      <Text style={st.h1c}>{title}</Text>
      <P style={{ textAlign: "center" }}>{message}</P>
      <Button title="Scan again" onPress={onRetry} style={{ alignSelf: "stretch" }} />
    </Enter>
  );
}

const st = StyleSheet.create({
  signin: { flexGrow: 1, justifyContent: "space-between", gap: 28, paddingTop: 40, paddingBottom: 8 },
  hero: { alignItems: "center" },
  label: { color: C.mute, fontFamily: F.medium, fontSize: 12, letterSpacing: 0.7 },
  input: { height: 56, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: "rgba(250,244,242,0.05)", color: C.ink, paddingHorizontal: 18, fontFamily: F.regular, fontSize: 16 },
  inputFocus: { borderColor: "rgba(241,89,49,0.8)", backgroundColor: "rgba(250,244,242,0.08)" },
  err: { padding: 12, borderRadius: 14, backgroundColor: "rgba(241,89,49,0.14)", color: C.coral, fontFamily: F.regular, fontSize: 14, overflow: "hidden" },
  fine: { color: C.mute, fontFamily: F.regular, fontSize: 12, textAlign: "center" },
  powered: { color: C.faint, fontFamily: F.medium, fontSize: 11, letterSpacing: 2.2, textAlign: "center" },
  empty: { padding: 18, borderRadius: 18, borderWidth: 1, borderStyle: "dashed", borderColor: C.line },
  outlet: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.glass },
  outletOn: { borderColor: "rgba(241,89,49,0.7)", backgroundColor: "rgba(241,89,49,0.12)" },
  code: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.maroon2 },
  codeText: { color: "#fff", fontFamily: F.semibold, fontSize: 13, letterSpacing: 1 },
  outletName: { color: C.ink, fontFamily: F.semibold, fontSize: 16 },
  outletMeta: { color: C.mute, fontFamily: F.regular, fontSize: 12.5, marginTop: 2 },
  cam: { flex: 1, borderRadius: 30, overflow: "hidden", backgroundColor: "#000", borderWidth: 1, borderColor: C.line },
  camAsk: { flex: 1, alignItems: "center", justifyContent: "center", gap: 18, padding: 26 },
  maskWrap: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  window: { borderRadius: 28, boxShadow: "0 0 0 2000px rgba(10,3,3,0.55)" },
  laser: { position: "absolute", left: "12%", right: "12%", height: 2, borderRadius: 2, backgroundColor: C.orange2, shadowColor: C.orange, shadowOpacity: 0.9, shadowRadius: 10 },
  checking: { ...StyleSheet.absoluteFill, borderRadius: 28, backgroundColor: "rgba(20,8,8,0.6)", alignItems: "center", justifyContent: "center", gap: 10 },
  checkingText: { color: C.ink, fontFamily: F.medium, fontSize: 15 },
  torch: { position: "absolute", right: 14, top: 14, width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.line, backgroundColor: "rgba(20,8,8,0.6)", alignItems: "center", justifyContent: "center" },
  sheet: { borderRadius: 26, padding: 18, backgroundColor: C.glass, borderWidth: 1, borderColor: C.line, gap: 12 },
  sheetTitle: { color: C.ink, fontFamily: F.semibold, fontSize: 16, textAlign: "center" },
  stats: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  statNum: { color: C.orange, fontFamily: F.semibold, fontSize: 28 },
  statLbl: { color: C.mute, fontFamily: F.regular, fontSize: 13, flexShrink: 1 },
  valid: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 7, paddingLeft: 7, paddingRight: 14, borderRadius: 999, backgroundColor: "rgba(74,222,128,0.12)" },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.greenDeep, alignItems: "center", justifyContent: "center" },
  validText: { color: "#86EFAC", fontFamily: F.semibold, fontSize: 13 },
  avatar: { width: 68, height: 68, borderRadius: 22, backgroundColor: C.orange, alignItems: "center", justifyContent: "center", shadowColor: C.orange, shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 10 } },
  avatarText: { color: "#fff", fontFamily: F.semibold, fontSize: 30 },
  name: { color: C.ink, fontFamily: F.semibold, fontSize: 36, letterSpacing: -0.6 },
  uni: { color: C.mute, fontFamily: F.regular, fontSize: 15 },
  ticket: { borderRadius: 24, paddingHorizontal: 18, paddingTop: 12, backgroundColor: C.cream, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 16 }, elevation: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 9 },
  rowLbl: { flex: 1, color: "#6d5753", fontFamily: F.regular, fontSize: 14.5 },
  rowVal: { color: "#2a1210", fontFamily: F.semibold, fontSize: 14.5 },
  perf: { height: 1, marginVertical: 12, borderTopWidth: 2, borderStyle: "dashed", borderColor: "rgba(104,0,7,0.2)" },
  notch: { position: "absolute", top: -12, width: 22, height: 22, borderRadius: 11, backgroundColor: "#1b0909" },
  collect: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 14 },
  collectLbl: { color: "#8a6d68", fontFamily: F.semibold, fontSize: 11, letterSpacing: 1.6 },
  collectVal: { color: C.maroon, fontFamily: F.bold, fontSize: 22 },
  timer: { color: C.mute, fontFamily: F.regular, fontSize: 13, fontVariant: ["tabular-nums"] },
  ring: { position: "absolute", width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: "rgba(241,89,49,0.55)" },
  h1c: { color: C.ink, fontFamily: F.semibold, fontSize: 30, lineHeight: 38, letterSpacing: -0.5, textAlign: "center" },
  pill: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999, backgroundColor: "rgba(250,244,242,0.1)" },
  pillText: { color: C.ink, fontFamily: F.semibold, fontSize: 15 },
  receipt: { color: C.mute, fontFamily: F.regular, fontSize: 13 },
  autoTrack: { alignSelf: "stretch", height: 3, borderRadius: 3, backgroundColor: C.line, overflow: "hidden" },
  autoBar: { height: 3, width: "100%", backgroundColor: C.orange, transformOrigin: "left" },
  x: { width: 92, height: 92, borderRadius: 46, backgroundColor: C.maroon2, alignItems: "center", justifyContent: "center", shadowColor: C.maroon, shadowOpacity: 0.6, shadowRadius: 20, shadowOffset: { width: 0, height: 14 } },
});
