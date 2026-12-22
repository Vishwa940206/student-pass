import { useCallback, useEffect, useState } from "react";
import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import * as Haptics from "expo-haptics";
import { useFonts, Poppins_300Light, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold } from "@expo-google-fonts/poppins";
import { api, ApiFailure, idemKey, loadToken, saveOutlet, savedOutlet, signIn, signOut, API_URL, type Done, type Preview, type Till } from "./src/api";
import { Backdrop, Brand, Button, H1, Logo, P } from "./src/ui";
import { Manual, OutletPicker, Problem, Review, Scanner, SignIn, Success } from "./src/screens";
import { C, F } from "./src/theme";
import { asPosition, getFix, rankOutlets, type Fix } from "./src/geo";

SplashScreen.preventAutoHideAsync().catch(() => {});

type Screen =
  | { k: "loading" } | { k: "signin" } | { k: "denied"; message: string }
  | { k: "outlet" } | { k: "scan" } | { k: "manual" } | { k: "checking" }
  | { k: "review"; token: string; p: Preview; key: string }
  | { k: "done"; d: Done } | { k: "error"; title: string; message: string };

/** Friendlier words for the server's refusals. */
function explain(e: ApiFailure): { title: string; message: string } {
  const m = e.message || "Something went wrong";
  if (e.code === "OFFLINE") return { title: "You’re offline", message: m };
  if (/expired/i.test(m)) return { title: "Code expired", message: "Ask the student to open Coffee Redeem again. The code refreshes every 60 seconds." };
  if (/already|used/i.test(m)) return { title: "Already redeemed", message: m };
  if (/limit|this week|this month|this year/i.test(m)) return { title: "No coffee left", message: m };
  if (/turn on location/i.test(m)) return { title: "Turn on location", message: `${m}. Allow location for Barista Till in the phone’s settings, then try again.` };
  if (/isn’t at|isn't at/i.test(m)) return { title: "Wrong outlet?", message: `${m}. Check the outlet at the top, or move closer to the counter and scan again.` };
  return { title: "Can’t redeem", message: m };
}

export default function App() {
  const [fonts] = useFonts({ Poppins_300Light, Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const [till, setTill] = useState<Till | null>(null);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>({ k: "loading" });
  const [menu, setMenu] = useState(false);
  const [fix, setFix] = useState<Fix | null>(null);
  const [auto, setAuto] = useState(false);

  const load = useCallback(async (keepScreen = false) => {
    try {
      const t = await api<Till>("/coffee/till");
      setTill(t);
      if (keepScreen) return;
      const saved = await savedOutlet();
      let pick = t.locations.find((l) => l.id === saved)?.id ?? (t.locations.length === 1 ? t.locations[0].id : null);
      let detected = false;
      // Outlets with a saved position: GPS picks the one this phone is at.
      if (t.locations.some((l) => l.lat != null)) {
        const f = await getFix();
        setFix(f ?? null);
        const near = rankOutlets(t.locations, f).find((r) => r.inRange);
        if (near) { pick = near.o.id; detected = true; await saveOutlet(pick); }
        else if (f && t.locations.find((l) => l.id === pick)?.lat != null) pick = null;
      }
      setAuto(detected);
      setOutletId(pick);
      setScreen(pick ? { k: "scan" } : { k: "outlet" });
    } catch (e) {
      const f = e as ApiFailure;
      if (f.status === 401) { await signOut(); setScreen({ k: "signin" }); }
      else if (!keepScreen) setScreen(f.code === "OFFLINE" ? { k: "error", title: "You’re offline", message: f.message } : { k: "denied", message: f.message });
    }
  }, []);

  useEffect(() => {
    (async () => {
      const t = await loadToken();
      if (t) await load(); else setScreen({ k: "signin" });
    })();
  }, [load]);
  useEffect(() => { if (fonts && screen.k !== "loading") SplashScreen.hideAsync().catch(() => {}); }, [fonts, screen.k]);

  const outlet = till?.locations.find((l) => l.id === outletId) ?? null;
  const pickOutlet = async (id: string) => { await saveOutlet(id); setOutletId(id); setAuto(false); Haptics.selectionAsync().catch(() => {}); setScreen({ k: "scan" }); };
  const openPicker = () => { setScreen({ k: "outlet" }); getFix(0).then((f) => f && setFix(f)); };
  const position = async () => { const f = await getFix(); if (f) setFix(f); return asPosition(f); };
  const doSignOut = async () => { setMenu(false); await signOut(); setTill(null); setScreen({ k: "signin" }); };

  const check = useCallback(async (raw: string) => {
    const token = raw.trim();
    if (!token || !outletId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setScreen({ k: "checking" });
    try {
      const p = await api<Preview>("/coffee/till/scan", { method: "POST", json: { token, locationId: outletId, position: await position() } });
      setScreen({ k: "review", token, p, key: idemKey() });
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setScreen({ k: "error", ...explain(e as ApiFailure) });
    }
  }, [outletId]);

  const confirm = async (r: Extract<Screen, { k: "review" }>) => {
    try {
      const res = await api<{ redemption: Done }>("/coffee/till/redeem", { method: "POST", json: { token: r.token, locationId: outletId, position: await position() }, headers: { "Idempotency-Key": r.key } });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setScreen({ k: "done", d: { ...res.redemption, student: res.redemption.student ?? r.p.student } });
      load(true);
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setScreen({ k: "error", ...explain(e as ApiFailure) });
    }
  };
  const backToScan = useCallback(() => setScreen({ k: "scan" }), []);
  const expired = useCallback(() => setScreen({ k: "error", title: "Time’s up", message: "Confirm within 2 minutes of scanning. Scan the student’s code again." }), []);

  if (!fonts || screen.k === "loading") return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const signedIn = screen.k !== "signin" && screen.k !== "denied";
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Backdrop>
        <SafeAreaView style={s.safe} edges={["top", "bottom", "left", "right"]}>
          {signedIn && (
            <View style={s.top}>
              <Brand />
              <View style={{ flex: 1 }} />
              {outlet && screen.k !== "outlet" && (
                <Pressable onPress={openPicker} style={s.chip} accessibilityRole="button" accessibilityLabel={`Outlet ${outlet.name}${auto ? ", detected by location" : ""}. Change outlet`}>
                  {auto ? <Text style={{ fontSize: 11 }}>📍</Text> : <View style={s.dot} />}<Text style={s.chipText} numberOfLines={1}>{outlet.name}</Text><Text style={{ color: C.mute, fontSize: 11 }}>▾</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setMenu(true)} style={s.icon} accessibilityRole="button" accessibilityLabel="Menu">
                <Text style={{ color: C.ink, fontSize: 18, lineHeight: 20, fontFamily: F.bold }}>⋮</Text>
              </Pressable>
            </View>
          )}

          <View style={{ flex: 1 }}>
            {screen.k === "signin" && <SignIn onSubmit={async (e, p) => { await signIn(e, p); await load(); }} />}
            {screen.k === "denied" && (
              <View style={s.center}>
                <Logo width={140} />
                <H1 style={{ textAlign: "center" }}>This app is for Barista staff</H1>
                <P style={{ textAlign: "center" }}>{screen.message}</P>
                <Button title="Sign in with a Barista login" onPress={doSignOut} style={{ alignSelf: "stretch" }} />
              </View>
            )}
            {screen.k === "outlet" && till && <OutletPicker till={till} current={outletId} fix={fix} onPick={pickOutlet} />}
            {(screen.k === "scan" || screen.k === "checking") && outlet && <Scanner outlet={outlet} checking={screen.k === "checking"} onCode={check} onManual={() => setScreen({ k: "manual" })} />}
            {screen.k === "manual" && <Manual onCheck={check} onBack={backToScan} />}
            {screen.k === "review" && <Review p={screen.p} onConfirm={() => confirm(screen)} onCancel={backToScan} onExpired={expired} />}
            {screen.k === "done" && <Success d={screen.d} onNext={backToScan} />}
            {screen.k === "error" && <Problem title={screen.title} message={screen.message} onRetry={() => (till ? backToScan() : load())} />}
          </View>
        </SafeAreaView>
      </Backdrop>

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={s.scrim} onPress={() => setMenu(false)}>
          <SafeAreaView edges={["top"]} style={{ alignItems: "flex-end", paddingHorizontal: 18 }}>
            <View style={s.menu}>
              <View style={s.menuWho}><Text style={s.menuName}>{till?.user.name}</Text><Text style={s.menuMeta}>{till?.merchant} · {till?.role === "partner-admin" ? "Admin" : "Till staff"}</Text></View>
              <MenuItem label="Change outlet" onPress={() => { setMenu(false); openPicker(); }} />
              {till?.role === "partner-admin" && <MenuItem label="Open Barista portal" onPress={() => { setMenu(false); Linking.openURL(API_URL.replace(/\/api\/v1$/, "") + "/barista"); }} />}
              <MenuItem label="Sign out" onPress={doSignOut} />
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </SafeAreaProvider>
  );
}

function MenuItem({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [s.menuItem, pressed && { backgroundColor: C.glass }]} accessibilityRole="menuitem"><Text style={s.menuItemText}>{label}</Text></Pressable>;
}

const s = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 18, paddingBottom: 8 },
  top: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 6, paddingBottom: 14 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 190, height: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.glass },
  chipText: { color: C.ink, fontFamily: F.medium, fontSize: 13, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  icon: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, backgroundColor: C.glass, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  menu: { marginTop: 56, minWidth: 240, borderRadius: 18, padding: 8, backgroundColor: "rgba(34,12,12,0.98)", borderWidth: 1, borderColor: C.line },
  menuWho: { padding: 12, borderBottomWidth: 1, borderBottomColor: C.line, marginBottom: 4 },
  menuName: { color: C.ink, fontFamily: F.semibold, fontSize: 15 },
  menuMeta: { color: C.mute, fontFamily: F.regular, fontSize: 12 },
  menuItem: { padding: 12, borderRadius: 12 },
  menuItemText: { color: C.ink, fontFamily: F.medium, fontSize: 14 },
});
