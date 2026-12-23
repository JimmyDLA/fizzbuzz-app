/**
 * Persistent key/value storage for the Supabase auth session.
 *
 * Native iOS/Android uses expo-secure-store, which rejects values over ~2048
 * bytes. Supabase session JSON is often larger than that, so values above
 * CHUNK_SIZE_BYTES are split across `${key}__chunk_N` entries with a
 * `${key}__chunks` count. Web uses localStorage. Node unit tests use memory.
 */

import type { SupportedStorage } from "@supabase/supabase-js";

export const SECURE_STORE_VALUE_LIMIT = 2048;
export const CHUNK_SIZE_BYTES = 1800;

export type AsyncKeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export function chunkCountKey(key: string): string {
  return `${key}__chunks`;
}

export function chunkValueKey(key: string, index: number): string {
  return `${key}__chunk_${index}`;
}

export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function splitIntoChunks(value: string, maxBytes: number = CHUNK_SIZE_BYTES): string[] {
  if (maxBytes <= 0) {
    throw new Error("Chunk size must be greater than 0.");
  }
  if (value.length === 0) return [""];

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of value) {
    const size = utf8ByteLength(char);
    if (current && currentBytes + size > maxBytes) {
      chunks.push(current);
      current = char;
      currentBytes = size;
    } else {
      current += char;
      currentBytes += size;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function parseChunkCount(raw: string | null): number {
  if (!raw) return 0;
  const count = Number(raw);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

export function createChunkedStorage(
  backend: AsyncKeyValueStore,
  chunkSize: number = CHUNK_SIZE_BYTES,
): SupportedStorage {
  async function readChunkCount(key: string): Promise<number> {
    return parseChunkCount(await backend.getItem(chunkCountKey(key)));
  }

  async function clearChunks(key: string, count: number): Promise<void> {
    await backend.removeItem(chunkCountKey(key));
    for (let index = 0; index < count; index += 1) {
      await backend.removeItem(chunkValueKey(key, index));
    }
  }

  return {
    async getItem(key) {
      const count = await readChunkCount(key);
      if (count > 0) {
        const parts: string[] = [];
        for (let index = 0; index < count; index += 1) {
          const part = await backend.getItem(chunkValueKey(key, index));
          if (part == null) return null;
          parts.push(part);
        }
        return parts.join("");
      }
      return backend.getItem(key);
    },

    async setItem(key, value) {
      const previousCount = await readChunkCount(key);
      if (utf8ByteLength(value) <= chunkSize) {
        await backend.setItem(key, value);
        if (previousCount > 0) await clearChunks(key, previousCount);
        return;
      }

      const chunks = splitIntoChunks(value, chunkSize);
      await backend.setItem(chunkCountKey(key), String(chunks.length));
      for (let index = 0; index < chunks.length; index += 1) {
        await backend.setItem(chunkValueKey(key, index), chunks[index]);
      }
      await backend.removeItem(key);
      if (previousCount > chunks.length) {
        for (let index = chunks.length; index < previousCount; index += 1) {
          await backend.removeItem(chunkValueKey(key, index));
        }
      }
    },

    async removeItem(key) {
      const count = await readChunkCount(key);
      await backend.removeItem(key);
      if (count > 0) await clearChunks(key, count);
    },
  };
}

export function createMemoryKeyValueStore(
  initial: Record<string, string> = {},
): AsyncKeyValueStore & { keys(): string[]; snapshot(): Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    keys: () => [...map.keys()].sort(),
    snapshot: () => Object.fromEntries(map.entries()),
    async getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    async removeItem(key) {
      map.delete(key);
    },
  };
}

export function createMemoryStorage(): SupportedStorage & {
  keys(): string[];
  snapshot(): Record<string, string>;
} {
  const store = createMemoryKeyValueStore();
  return {
    keys: store.keys,
    snapshot: store.snapshot,
    getItem: (key) => store.getItem(key),
    setItem: (key, value) => store.setItem(key, value),
    removeItem: (key) => store.removeItem(key),
  };
}

function localStorageBackend(): AsyncKeyValueStore | null {
  const local = globalThis.localStorage;
  if (!local) return null;
  return {
    async getItem(key) {
      return local.getItem(key);
    },
    async setItem(key, value) {
      local.setItem(key, value);
    },
    async removeItem(key) {
      local.removeItem(key);
    },
  };
}

function isReactNativeRuntime(): boolean {
  return typeof navigator !== "undefined" && navigator.product === "ReactNative";
}

function secureStoreBackend(): AsyncKeyValueStore {
  return {
    async getItem(key) {
      const SecureStore = await import("expo-secure-store");
      return SecureStore.getItemAsync(key);
    },
    async setItem(key, value) {
      const SecureStore = await import("expo-secure-store");
      await SecureStore.setItemAsync(key, value);
    },
    async removeItem(key) {
      const SecureStore = await import("expo-secure-store");
      await SecureStore.deleteItemAsync(key);
    },
  };
}

export function createDefaultSupabaseStorage(): SupportedStorage {
  if (isReactNativeRuntime()) {
    return createChunkedStorage(secureStoreBackend());
  }
  const web = localStorageBackend();
  if (web) {
    return {
      getItem: (key) => web.getItem(key),
      setItem: (key, value) => web.setItem(key, value),
      removeItem: (key) => web.removeItem(key),
    };
  }
  return createMemoryStorage();
}

export const supabaseStorage: SupportedStorage = createDefaultSupabaseStorage();
