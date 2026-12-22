import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

/** Student Pass API. Override with app.json → expo.extra.apiUrl. */
export const API_URL: string = (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? "https://student-pass-vert.vercel.app/api/v1";

const TOKEN_KEY = "barista_till_token";
const OUTLET_KEY = "barista_till_outlet";

export class ApiFailure extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

// The phone keychain holds the sign-in. Where there is none (the web preview), keep it in memory only.
const memory = new Map<string, string>();
const store = {
  get: (k: string) => SecureStore.getItemAsync(k).catch(() => memory.get(k) ?? null),
  set: (k: string, v: string) => SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK }).catch(() => { memory.set(k, v); }),
  del: (k: string) => SecureStore.deleteItemAsync(k).catch(() => { memory.delete(k); }),
};

let token: string | null = null;
export async function loadToken() { token = await store.get(TOKEN_KEY); return token; }
async function saveToken(t: string | null) {
  token = t;
  if (t) await store.set(TOKEN_KEY, t);
  else await store.del(TOKEN_KEY);
}
export const savedOutlet = () => store.get(OUTLET_KEY);
export const saveOutlet = (id: string) => store.set(OUTLET_KEY, id);

export async function api<T>(path: string, init: { method?: string; json?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.json !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...init.headers,
      },
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      credentials: "omit",
    });
  } catch {
    throw new ApiFailure(0, "OFFLINE", "No internet connection. Check Wi-Fi or mobile data and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiFailure(res.status, e?.code ?? "ERROR", e?.message ?? `Something went wrong (${res.status})`);
  }
  return data as T;
}

export async function signIn(email: string, password: string) {
  const r = await api<{ token?: string }>("/auth/login", { method: "POST", json: { email, password }, headers: { "X-Client": "barista-till-app" } });
  if (!r.token) throw new ApiFailure(500, "NO_TOKEN", "Sign-in didn’t return a session. Please update the app.");
  await saveToken(r.token);
}

export async function signOut() {
  await api("/auth/logout", { method: "POST", json: {} }).catch(() => {});
  await saveToken(null);
}

export interface Outlet { id: string; name: string; code: string; district: string; today: number; lat: number | null; lng: number | null; radiusM: number }
export interface Till { role: "partner-admin" | "partner-staff"; merchant: string; user: { name: string }; locations: Outlet[] }
export interface Preview { student: { firstName: string; institution: string }; coffee: string; priceCents: number; discountBps: number; discountCents: number; payableCents: number; payer: "INSTITUTION" | "STUDENT"; studentPaysCents: number; confirmBy: string }
export interface Done { ref: string; coffee: string; studentPaysCents: number; outlet: string; student?: { firstName: string; institution: string } }

export const lkr = (cents: number) => `LKR ${(cents / 100).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

/** Random key so a retried confirm can't redeem twice. */
export const idemKey = () => `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
