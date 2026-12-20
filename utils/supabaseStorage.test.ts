import {
  CHUNK_SIZE_BYTES,
  chunkCountKey,
  chunkValueKey,
  createChunkedStorage,
  createMemoryKeyValueStore,
  createMemoryStorage,
  utf8ByteLength,
} from "./supabaseStorage";

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assert(condition: unknown, label: string): void {
  if (!condition) throw new Error(label);
}

function fakeJwtSession(bytes: number): string {
  const header = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
  const payload = "a".repeat(Math.max(0, bytes - header.length - 40));
  return JSON.stringify({
    access_token: `${header}.${payload}.signature`,
    refresh_token: "refresh-token",
    token_type: "bearer",
  });
}

async function main(): Promise<void> {
  const backend = createMemoryKeyValueStore();
  const storage = createChunkedStorage(backend);
  const key = "sb-example-auth-token";

  assertEqual(await storage.getItem(key), null, "missing key is null");

  await storage.setItem(key, "small-session");
  assertEqual(await storage.getItem(key), "small-session", "small value round trip");
  assertEqual(await backend.getItem(key), "small-session", "small value stays on the original key");
  assertEqual(await backend.getItem(chunkCountKey(key)), null, "small value writes no chunk count");

  const large = fakeJwtSession(CHUNK_SIZE_BYTES * 2 + 120);
  assert(utf8ByteLength(large) > 2048, "fixture exceeds the SecureStore 2048-byte limit");
  await storage.setItem(key, large);
  assertEqual(await storage.getItem(key), large, "large JWT session reassembles");
  assertEqual(await backend.getItem(key), null, "large value does not stay on the original key");
  const chunkCount = Number(await backend.getItem(chunkCountKey(key)));
  assert(chunkCount >= 2, "large value splits into multiple chunks");
  for (let index = 0; index < chunkCount; index += 1) {
    const chunk = await backend.getItem(chunkValueKey(key, index));
    assert(chunk != null, `chunk ${index} exists`);
    assert(utf8ByteLength(chunk!) <= CHUNK_SIZE_BYTES, `chunk ${index} stays under ${CHUNK_SIZE_BYTES} bytes`);
  }

  await storage.setItem(key, "shrunk");
  assertEqual(await storage.getItem(key), "shrunk", "overwrite with a small value");
  assertEqual(await backend.getItem(chunkCountKey(key)), null, "shrinking clears the chunk count");
  for (let index = 0; index < chunkCount; index += 1) {
    assertEqual(await backend.getItem(chunkValueKey(key, index)), null, `shrinking deletes chunk ${index}`);
  }

  const largerAgain = fakeJwtSession(CHUNK_SIZE_BYTES * 3);
  await storage.setItem(key, largerAgain);
  const grownCount = Number(await backend.getItem(chunkCountKey(key)));
  assert(grownCount > chunkCount, "growing rewrite uses more chunks");
  const medium = fakeJwtSession(CHUNK_SIZE_BYTES + 50);
  await storage.setItem(key, medium);
  const shrunkCount = Number(await backend.getItem(chunkCountKey(key)));
  assert(shrunkCount < grownCount, "overwrite can shrink the chunk count");
  assertEqual(await storage.getItem(key), medium, "shrunk chunked value reassembles");
  for (let index = shrunkCount; index < grownCount; index += 1) {
    assertEqual(
      await backend.getItem(chunkValueKey(key, index)),
      null,
      `leftover chunk ${index} is deleted after shrink`,
    );
  }

  await storage.removeItem(key);
  assertEqual(await storage.getItem(key), null, "removeItem clears the value");
  assertEqual(await backend.getItem(key), null, "removeItem deletes the original key");
  assertEqual(await backend.getItem(chunkCountKey(key)), null, "removeItem deletes the chunk count");
  for (let index = 0; index < grownCount; index += 1) {
    assertEqual(await backend.getItem(chunkValueKey(key, index)), null, `removeItem deletes chunk ${index}`);
  }
  assertEqual(backend.keys().length, 0, "removeItem leaves no leftover keys");

  const memory = createMemoryStorage();
  await memory.setItem("plain", "web-or-node");
  assertEqual(await memory.getItem("plain"), "web-or-node", "memory fallback stores values");
  await memory.removeItem("plain");
  assertEqual(await memory.getItem("plain"), null, "memory fallback removes values");

  console.log("supabaseStorage.test.ts passed");
}

void main();
