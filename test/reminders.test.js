import test from "node:test";
import assert from "node:assert/strict";

import {
  createReminderKey,
  normalizeReminderIndex,
  processDueReminders,
  saveReminderRecord,
} from "../src/reminders.js";
import { MockKV } from "../test-support/mock-kv.js";

const INDEX_KEY = "system:reminder-index:v1";

test("normalizeReminderIndex filters, deduplicates and sorts", () => {
  assert.deepEqual(
    normalizeReminderIndex([
      { key: "wrong:1", dueAt: 10 },
      { key: "reminder:1:b", dueAt: 30 },
      { key: "reminder:1:a", dueAt: 20 },
      { key: "reminder:1:b", dueAt: 15 },
      { key: "reminder:1:c", dueAt: "invalid" },
    ]),
    [
      { key: "reminder:1:b", dueAt: 15 },
      { key: "reminder:1:a", dueAt: 20 },
    ]
  );
});

test("createReminderKey is stable for equivalent text", async () => {
  const dueAt = Date.UTC(2026, 11, 14, 18, 30);
  const first = await createReminderKey(
    "123",
    dueAt,
    "Проверить   модули",
    "none"
  );
  const second = await createReminderKey(
    "123",
    dueAt,
    "  проверить модули ",
    "none"
  );

  assert.equal(first, second);
  assert.match(first, /^reminder:123:[a-f0-9]{64}$/);
});

test("saveReminderRecord updates the index without scanning KV", async () => {
  const kv = new MockKV([
    [
      INDEX_KEY,
      JSON.stringify({ version: 1, items: [], updatedAt: 0 }),
    ],
  ]);
  const key = "reminder:123:new";
  const dueAt = Date.now() + 60_000;

  await saveReminderRecord(
    { CHAT_MEMORY: kv },
    key,
    { chatId: 123, text: "Проверка", dueAt }
  );

  const index = JSON.parse(kv.store.get(INDEX_KEY));
  assert.deepEqual(index.items, [{ key, dueAt }]);
  assert.equal(
    kv.operations.filter((operation) => operation.type === "list").length,
    0
  );
});

test("processDueReminders sends and removes a one-time reminder", async (t) => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return { ok: true, status: 200 };
  };

  const dueAt = Date.now() - 1_000;
  const key = "reminder:123:abcdef";
  const kv = new MockKV([
    [
      key,
      JSON.stringify({
        chatId: 456,
        text: "Проверить модули",
        dueAt,
      }),
    ],
    [
      INDEX_KEY,
      JSON.stringify({
        version: 1,
        items: [{ key, dueAt }],
        updatedAt: 0,
      }),
    ],
  ]);

  await processDueReminders(
    { CHAT_MEMORY: kv },
    "https://telegram.test/bot"
  );

  const index = JSON.parse(kv.store.get(INDEX_KEY));
  const actionKey = [...kv.store.keys()].find((storedKey) =>
    storedKey.startsWith("reminder-action:")
  );

  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.text, "🔔 Напоминание\nПроверить модули");
  assert.equal(
    requests[0].body.reply_markup.inline_keyboard.length,
    2
  );
  assert.equal(kv.store.has(key), false);
  assert.ok(actionKey);
  assert.deepEqual(index.items, []);
  assert.equal(
    kv.operations.filter((operation) => operation.type === "list").length,
    0
  );
});

test("failed delivery keeps the reminder for the next retry", async (t) => {
  const originalFetch = globalThis.fetch;
  const errorMock = t.mock.method(console, "error", () => {});
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => ({ ok: false, status: 500 });

  const dueAt = Date.now() - 1_000;
  const key = "reminder:123:retry";
  const kv = new MockKV([
    [
      key,
      JSON.stringify({
        chatId: 456,
        text: "Повторить отправку",
        dueAt,
      }),
    ],
    [
      INDEX_KEY,
      JSON.stringify({
        version: 1,
        items: [{ key, dueAt }],
        updatedAt: 0,
      }),
    ],
  ]);

  await processDueReminders(
    { CHAT_MEMORY: kv },
    "https://telegram.test/bot"
  );

  const index = JSON.parse(kv.store.get(INDEX_KEY));
  assert.equal(kv.store.has(key), true);
  assert.deepEqual(index.items, [{ key, dueAt }]);
  assert.equal(errorMock.mock.callCount(), 1);
});

test("processDueReminders schedules the next interval occurrence", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => ({ ok: true, status: 200 });

  const dueAt = Date.now() - 4 * 24 * 60 * 60 * 1000;
  const key = "reminder:123:repeat";
  const reminder = {
    chatId: 456,
    text: "Повтор",
    dueAt,
    repeat: "interval",
    intervalDays: 3,
  };
  const kv = new MockKV([
    [key, JSON.stringify(reminder)],
    [
      INDEX_KEY,
      JSON.stringify({
        version: 1,
        items: [{ key, dueAt }],
        updatedAt: 0,
      }),
    ],
  ]);

  await processDueReminders(
    { CHAT_MEMORY: kv },
    "https://telegram.test/bot"
  );

  const savedReminder = JSON.parse(kv.store.get(key));
  const index = JSON.parse(kv.store.get(INDEX_KEY));

  assert.ok(savedReminder.dueAt > Date.now());
  assert.equal(
    savedReminder.dueAt,
    dueAt + 6 * 24 * 60 * 60 * 1000
  );
  assert.deepEqual(index.items, [
    { key, dueAt: savedReminder.dueAt },
  ]);
});
