import test from "node:test";
import assert from "node:assert/strict";

import {
  loadFacts,
  loadMemory,
  normalizeMemoryFact,
  saveFacts,
  saveMemory,
} from "../src/memory.js";
import { MockKV } from "../test-support/mock-kv.js";

test("normalizeMemoryFact removes formatting differences", () => {
  assert.equal(
    normalizeMemoryFact("  Люблю   Кофе!!! "),
    "люблю кофе"
  );
});

test("saveFacts removes duplicates and loadFacts restores them", async () => {
  const kv = new MockKV();
  const env = { CHAT_MEMORY: kv };

  await saveFacts(env, "facts:1", [
    "Люблю кофе.",
    "люблю   кофе!",
    "Тренируюсь по боксу",
  ]);

  assert.deepEqual(await loadFacts(env, "facts:1"), [
    "Люблю кофе.",
    "Тренируюсь по боксу",
  ]);
});

test("saveFacts keeps only the latest 100 facts", async () => {
  const kv = new MockKV();
  const facts = Array.from(
    { length: 105 },
    (_, index) => `Факт ${index + 1}`
  );

  await saveFacts({ CHAT_MEMORY: kv }, "facts:1", facts);
  const saved = JSON.parse(kv.store.get("facts:1"));

  assert.equal(saved.length, 100);
  assert.equal(saved[0], "Факт 6");
  assert.equal(saved.at(-1), "Факт 105");
});

test("saveMemory keeps 12 latest messages for 30 days", async () => {
  const kv = new MockKV();
  const conversation = Array.from(
    { length: 15 },
    (_, index) => ({ role: "user", content: String(index + 1) })
  );

  await saveMemory(
    { CHAT_MEMORY: kv },
    "memory:1",
    conversation
  );

  const saved = await loadMemory(
    { CHAT_MEMORY: kv },
    "memory:1"
  );
  const putOperation = kv.operations.find(
    (operation) => operation.type === "put"
  );

  assert.equal(saved.length, 12);
  assert.equal(saved[0].content, "4");
  assert.equal(saved.at(-1).content, "15");
  assert.equal(
    putOperation.options.expirationTtl,
    60 * 60 * 24 * 30
  );
});
