/**
 * Lazily created Supabase client for Single Player auth.
 * Missing EXPO_PUBLIC_SUPABASE_* env vars do not crash startup or unit tests.
 */

import {
  createClient,
  type Session,
  type SupabaseClient,
  type SupportedStorage,
} from "@supabase/supabase-js";
import { supabaseStorage } from "../utils/supabaseStorage";

export const SUPABASE_CONFIG_ERROR =
  "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.";

export type SupabaseEnv = {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
};

export type SupabaseConfig = {
  url: string;
  anonKey: string;
};

function trimEnv(value: string | undefined): string | undefined {
  const next = value?.trim();
  return next ? next : undefined;
}

export function readSupabaseConfig(
  env: SupabaseEnv = {
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  },
): SupabaseConfig | null {
  const url = trimEnv(env.EXPO_PUBLIC_SUPABASE_URL);
  const anonKey = trimEnv(env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(env?: SupabaseEnv): boolean {
  return readSupabaseConfig(env) != null;
}

export function createSupabaseClient(options: {
  url: string;
  anonKey: string;
  storage?: SupportedStorage;
  realtime?: { transport?: typeof WebSocket };
}): SupabaseClient {
  return createClient(options.url, options.anonKey, {
    auth: {
      storage: options.storage ?? supabaseStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    ...(options.realtime ? { realtime: options.realtime } : {}),
  });
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  const config = readSupabaseConfig();
  if (!config) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }
  if (!cachedClient) {
    cachedClient = createSupabaseClient({
      url: config.url,
      anonKey: config.anonKey,
      storage: supabaseStorage,
    });
  }
  return cachedClient;
}

export function resetSupabaseClientForTests(): void {
  cachedClient = null;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, property) {
    const client = getSupabaseClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export type { Session, SupabaseClient };
