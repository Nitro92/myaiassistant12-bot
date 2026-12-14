import { sendTelegram } from "./telegram.js";

const REMINDER_INDEX_KEY = "system:reminder-index:v1";

export async function processDueReminders(env, telegramApi) {
  if (!env.CHAT_MEMORY) return;

  const now = Date.now();
  const reminderIndex = await loadReminderIndex(env);
  const reminderMap = new Map(
    reminderIndex.map((entry) => [entry.key, entry])
  );
  const dueEntries = reminderIndex.filter(
    (entry) => entry.dueAt <= now
  );
  let indexChanged = false;

  for (const entry of dueEntries) {
    const reminder = await env.CHAT_MEMORY.get(
      entry.key,
      "json"
    );

    if (!reminder) {
      reminderMap.delete(entry.key);
      indexChanged = true;
      continue;
    }

    const actualDueAt = Number(reminder.dueAt);

    if (!Number.isFinite(actualDueAt)) {
      await env.CHAT_MEMORY.delete(entry.key);
      reminderMap.delete(entry.key);
      indexChanged = true;
      continue;
    }

    if (actualDueAt > now) {
      reminderMap.set(entry.key, {
        key: entry.key,
        dueAt: actualDueAt,
      });
      indexChanged = true;
      continue;
    }

    const reminderHash =
      entry.key.split(":").pop() || "";
    const reminderToken = reminderHash.slice(0, 24);
    const dueCode = actualDueAt.toString(36);
    const actionKey =
      `reminder-action:${reminderToken}:${dueCode}`;
    const reminderUserId = entry.key.split(":")[1];

    await env.CHAT_MEMORY.put(
      actionKey,
      JSON.stringify({
        userId: reminderUserId,
        chatId: reminder.chatId,
        text: reminder.text,
        scheduledFor: actualDueAt,
      }),
      { expirationTtl: 60 * 60 * 24 * 30 }
    );

    const response = await sendTelegram(
      telegramApi,
      reminder.chatId,
      `🔔 Напоминание\n${reminder.text}`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "✅ Выполнено",
                callback_data:
                  `done:${reminderToken}:${dueCode}`,
              },
            ],
            [
              {
                text: "⏰ На 15 минут",
                callback_data:
                  `snooze:15:${reminderToken}:${dueCode}`,
              },
              {
                text: "⏰ На 1 час",
                callback_data:
                  `snooze:60:${reminderToken}:${dueCode}`,
              },
            ],
          ],
        },
      }
    );

    if (!response.ok) {
      console.error(
        "Reminder delivery failed:",
        response.status
      );
      continue;
    }

    if (
      reminder.repeat === "weekly" ||
      reminder.repeat === "interval"
    ) {
      const repeatDays =
        reminder.repeat === "weekly"
          ? 7
          : Number(reminder.intervalDays);
      const repeatMs =
        repeatDays * 24 * 60 * 60 * 1000;

      do {
        reminder.dueAt += repeatMs;
      } while (reminder.dueAt <= now);

      await env.CHAT_MEMORY.put(
        entry.key,
        JSON.stringify(reminder)
      );
      reminderMap.set(entry.key, {
        key: entry.key,
        dueAt: Number(reminder.dueAt),
      });
    } else {
      await env.CHAT_MEMORY.delete(entry.key);
      reminderMap.delete(entry.key);
    }

    indexChanged = true;
  }

  if (indexChanged) {
    await saveReminderIndex(
      env,
      Array.from(reminderMap.values())
    );
  }
}

export function normalizeReminderIndex(items) {
  const remindersByKey = new Map();

  for (const item of Array.isArray(items) ? items : []) {
    const key = String(item?.key || "");
    const dueAt = Number(item?.dueAt);

    if (
      !key.startsWith("reminder:") ||
      !Number.isFinite(dueAt)
    ) {
      continue;
    }

    remindersByKey.set(key, { key, dueAt });
  }

  return Array.from(remindersByKey.values()).sort(
    (a, b) => a.dueAt - b.dueAt
  );
}

export async function saveReminderIndex(env, items) {
  const normalizedItems = normalizeReminderIndex(items);

  await env.CHAT_MEMORY.put(
    REMINDER_INDEX_KEY,
    JSON.stringify({
      version: 1,
      items: normalizedItems,
      updatedAt: Date.now(),
    })
  );

  return normalizedItems;
}

export async function rebuildReminderIndex(env) {
  const items = [];
  let cursor;

  do {
    const page = await env.CHAT_MEMORY.list({
      prefix: "reminder:",
      cursor,
    });

    const pageItems = await Promise.all(
      page.keys.map(async ({ name }) => {
        const reminder = await env.CHAT_MEMORY.get(
          name,
          "json"
        );
        const dueAt = Number(reminder?.dueAt);

        return Number.isFinite(dueAt)
          ? { key: name, dueAt }
          : null;
      })
    );

    items.push(...pageItems.filter(Boolean));
    cursor = page.list_complete
      ? undefined
      : page.cursor;
  } while (cursor);

  return saveReminderIndex(env, items);
}

export async function loadReminderIndex(env) {
  try {
    const savedIndex = await env.CHAT_MEMORY.get(
      REMINDER_INDEX_KEY,
      "json"
    );

    if (
      savedIndex?.version === 1 &&
      Array.isArray(savedIndex.items)
    ) {
      return normalizeReminderIndex(savedIndex.items);
    }
  } catch (error) {
    console.error(
      "Reminder index read failed:",
      error.message
    );
  }

  return rebuildReminderIndex(env);
}

export async function saveReminderRecord(env, key, reminder) {
  await env.CHAT_MEMORY.put(
    key,
    JSON.stringify(reminder)
  );

  const index = await loadReminderIndex(env);
  const nextIndex = index.filter(
    (entry) => entry.key !== key
  );

  nextIndex.push({
    key,
    dueAt: Number(reminder.dueAt),
  });

  await saveReminderIndex(env, nextIndex);
}

export async function deleteReminderRecord(env, key) {
  await env.CHAT_MEMORY.delete(key);

  const index = await loadReminderIndex(env);
  const nextIndex = index.filter(
    (entry) => entry.key !== key
  );

  if (nextIndex.length !== index.length) {
    await saveReminderIndex(env, nextIndex);
  }
}

export async function listUserReminders(env, userId) {
  const prefix = `reminder:${userId}:`;
  const index = await loadReminderIndex(env);
  const userEntries = index.filter(
    (entry) =>
      entry.key.startsWith(prefix) &&
      entry.dueAt > Date.now()
  );

  const reminders = await Promise.all(
    userEntries.map(async (entry) => {
      const reminder = await env.CHAT_MEMORY.get(
        entry.key,
        "json"
      );

      return reminder
        ? { key: entry.key, ...reminder }
        : null;
    })
  );

  return reminders
    .filter(
      (reminder) =>
        reminder && Number(reminder.dueAt) > Date.now()
    )
    .sort((a, b) => a.dueAt - b.dueAt);
}

export async function createReminderKey(userId, dueAt, text, repeat) {
  const normalizedText = String(text)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const moscowDate = new Date(
    Number(dueAt) + 3 * 60 * 60 * 1000
  );

  const schedule =
    repeat === "weekly"
      ? `${moscowDate.getUTCDay()}:${moscowDate.getUTCHours()}:${moscowDate.getUTCMinutes()}`
      : String(Number(dueAt));

  const source =
    `${userId}|${repeat || "none"}|${schedule}|${normalizedText}`;

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(source)
  );

  const hash = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  return `reminder:${userId}:${hash}`;
}
export async function hasDuplicateReminder(
  env,
  userId,
  dueAt,
  text,
  repeat
) {
  const normalizedText = String(text)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const targetDate = new Date(
    Number(dueAt) + 3 * 60 * 60 * 1000
  );
  const reminders = await listUserReminders(
    env,
    userId
  );

  return reminders.some((reminder) => {
    const savedText = String(reminder.text)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
    const sameRepeat =
      (reminder.repeat || null) === (repeat || null);
    let sameSchedule =
      Number(reminder.dueAt) === Number(dueAt);

    if (
      repeat === "weekly" &&
      reminder.repeat === "weekly"
    ) {
      const savedDate = new Date(
        Number(reminder.dueAt) +
          3 * 60 * 60 * 1000
      );

      sameSchedule =
        savedDate.getUTCDay() === targetDate.getUTCDay() &&
        savedDate.getUTCHours() ===
          targetDate.getUTCHours() &&
        savedDate.getUTCMinutes() ===
          targetDate.getUTCMinutes();
    }

    return (
      savedText === normalizedText &&
      sameRepeat &&
      sameSchedule
    );
  });
}

export async function parseReminderWithAI(openaiKey, userText) {
  const moscowNow = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

  const response = await fetch(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5.6-luna",
        instructions:
          `Разбери русскую фразу как напоминание. ` +
          `Текущее московское время: ${moscowNow}. ` +
          `Воскресенье — 0, понедельник — 1, вторник — 2, ` +
          `среда — 3, четверг — 4, пятница — 5, суббота — 6. ` +
          `Если сказано "каждые N дней", установи repeat="interval", intervalDays=N. ` +
`Для еженедельного повтора установи repeat="weekly", иначе repeat="none". ` +
`Если repeat не "interval", установи intervalDays=0. ` +
          `Для неоднозначной фразы выбери intent clarify и задай короткий вопрос. ` +
          `Не придумывай отсутствующие дату или время.`,
        input: userText,
        max_output_tokens: 500,
        text: {
          format: {
            type: "json_schema",
            name: "reminder_parser",
            strict: true,
            schema: {
              type: "object",
              properties: {
                intent: {
                  type: "string",
                  enum: ["reminder", "clarify", "not_reminder"],
                },
              repeat: {
  type: "string",
  enum: ["none", "weekly", "interval"],
},
intervalDays: {
  type: "integer",
  minimum: 0,
  description: "Количество дней для interval, иначе 0",
},
                date: {
                  type: "string",
                  description: "Дата YYYY-MM-DD первого срабатывания для none или interval, для weekly пустая строка",
                },
                time: {
                  type: "string",
                  description: "Время HH:MM или пустая строка",
                },
                weekdays: {
                  type: "array",
                  items: {
                    type: "integer",
                    enum: [0, 1, 2, 3, 4, 5, 6],
                  },
                },
                text: {
                  type: "string",
                  description: "Что именно нужно напомнить",
                },
                question: {
                  type: "string",
                  description:
                    "Уточняющий вопрос или пустая строка",
                },
              },
              required: [
                "intent",
                "repeat",
                "intervalDays",
                "date",
                "time",
                "weekdays",
                "text",
                "question",
              ],
              additionalProperties: false,
            },
          },
        },
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Reminder AI parsing failed"
    );
  }

  const outputText = data.output
    ?.flatMap((item) => item.content || [])
    .find((item) => item.type === "output_text")
    ?.text;

  if (!outputText) {
    throw new Error("Reminder AI returned no text");
  }

  return JSON.parse(outputText);
}
