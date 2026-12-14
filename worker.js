const REMINDER_INDEX_KEY = "system:reminder-index:v1";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const telegramToken = env.TELEGRAM_BOT_TOKEN;
    const openaiKey = env.OPENAI_API_KEY;

    if (!telegramToken) {
      return new Response("Missing TELEGRAM_BOT_TOKEN", { status: 500 });
    }

    const telegramApi = `https://api.telegram.org/bot${telegramToken}`;

    if (request.method === "GET" && url.pathname === "/") {
      return new Response("Telegram AI Worker is running");
    }

    if (request.method === "GET" && url.pathname === "/setup") {
      return new Response("Not found", { status: 404 });
      const webhookData = {
        url: `${url.origin}/telegram`,
        drop_pending_updates: true,
      };

      if (env.WEBHOOK_SECRET) {
        webhookData.secret_token = env.WEBHOOK_SECRET;
      }

      const setup = await (
        await fetch(`${telegramApi}/setWebhook`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(webhookData),
        })
      ).json();

      const bot = await (await fetch(`${telegramApi}/getMe`)).json();
      const webhook = await (
        await fetch(`${telegramApi}/getWebhookInfo`)
      ).json();

      return Response.json({ setup, bot, webhook });
    }

    if (request.method === "POST" && url.pathname === "/telegram") {
      if (
        env.WEBHOOK_SECRET &&
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !==
          env.WEBHOOK_SECRET
      ) {
        return new Response("Forbidden", { status: 403 });
      }

      const update = await request.json();
      const updateId = update.update_id;

if (Number.isInteger(updateId)) {
  const processedUpdateKey = `telegram:update:${updateId}`;
  const alreadyProcessed = await env.CHAT_MEMORY.get(processedUpdateKey);

  if (alreadyProcessed) {
    return new Response("ok");
  }

  await env.CHAT_MEMORY.put(processedUpdateKey, "1", {
    expirationTtl: 86400,
  });
}
      const callbackQuery = update.callback_query;

      if (callbackQuery?.data?.startsWith("done:")) {
        const callbackUserId = callbackQuery.from?.id;
        const callbackChatId = callbackQuery.message?.chat?.id;
        const callbackMessageId = callbackQuery.message?.message_id;
        const callbackDataMatch = callbackQuery.data.match(
          /^done:([a-f0-9]{24}):([a-z0-9]+)$/
        );
        const allowedUserId = env.ALLOWED_USER_ID?.trim();

        const answerCallback = async (text) => {
          await fetch(`${telegramApi}/answerCallbackQuery`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text,
            }),
          });
        };

        if (
          !callbackUserId ||
          !callbackChatId ||
          !callbackMessageId
        ) {
          await answerCallback("Не удалось обработать нажатие.");
          return new Response("ok");
        }

        if (
          allowedUserId &&
          String(callbackUserId) !== allowedUserId
        ) {
          await answerCallback("Доступ запрещён.");
          return new Response("ok");
        }

        if (!callbackDataMatch) {
          await answerCallback("Некорректная кнопка.");
          return new Response("ok");
        }

        const reminderToken = callbackDataMatch[1];
        const dueCode = callbackDataMatch[2];
        const scheduledFor = parseInt(dueCode, 36);

        if (!Number.isSafeInteger(scheduledFor)) {
          await answerCallback("Некорректная дата напоминания.");
          return new Response("ok");
        }

        const actionKey =
          `reminder-action:${reminderToken}:${dueCode}`;
        const action = await env.CHAT_MEMORY.get(
          actionKey,
          "json"
        );

        if (
          !action ||
          String(action.userId) !== String(callbackUserId)
        ) {
          await answerCallback("Кнопка устарела.");
          return new Response("ok");
        }

        const completionKey =
          `completed:${callbackUserId}:${scheduledFor}:${reminderToken}`;
        const alreadyCompleted =
          await env.CHAT_MEMORY.get(completionKey);

        if (alreadyCompleted) {
          await answerCallback("Уже отмечено как выполненное ✅");
          return new Response("ok");
        }

        const completedAt = Date.now();

        await env.CHAT_MEMORY.put(
          completionKey,
          JSON.stringify({
            userId: callbackUserId,
            chatId: callbackChatId,
            text: action.text,
            scheduledFor,
            completedAt,
          })
        );

        const completedTime = new Intl.DateTimeFormat(
          "ru-RU",
          {
            timeZone: "Europe/Moscow",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }
        ).format(new Date(completedAt));

        const originalText =
          callbackQuery.message?.text || "🔔 Напоминание";
        const completedText =
          `${originalText}\n\n✅ Выполнено ${completedTime}`;

        await fetch(`${telegramApi}/editMessageText`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: callbackChatId,
            message_id: callbackMessageId,
            text: completedText,
            reply_markup: { inline_keyboard: [] },
          }),
        });

        await answerCallback("Выполнение записано ✅");
        return new Response("ok");
      }

      if (callbackQuery?.data?.startsWith("snooze:")) {
        const callbackUserId = callbackQuery.from?.id;
        const callbackChatId = callbackQuery.message?.chat?.id;
        const callbackMessageId = callbackQuery.message?.message_id;
        const callbackDataMatch = callbackQuery.data.match(
          /^snooze:(15|60):([a-f0-9]{24}):([a-z0-9]+)$/
        );
        const allowedUserId = env.ALLOWED_USER_ID?.trim();

        const answerCallback = async (text) => {
          await fetch(`${telegramApi}/answerCallbackQuery`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              callback_query_id: callbackQuery.id,
              text,
            }),
          });
        };

        if (
          !callbackUserId ||
          !callbackChatId ||
          !callbackMessageId
        ) {
          await answerCallback("Не удалось обработать нажатие.");
          return new Response("ok");
        }

        if (
          allowedUserId &&
          String(callbackUserId) !== allowedUserId
        ) {
          await answerCallback("Доступ запрещён.");
          return new Response("ok");
        }

        if (!callbackDataMatch) {
          await answerCallback("Некорректная кнопка.");
          return new Response("ok");
        }

        const snoozeMinutes = Number(callbackDataMatch[1]);
        const reminderToken = callbackDataMatch[2];
        const dueCode = callbackDataMatch[3];
        const scheduledFor = parseInt(dueCode, 36);

        if (!Number.isSafeInteger(scheduledFor)) {
          await answerCallback("Некорректная дата напоминания.");
          return new Response("ok");
        }

        const actionKey =
          `reminder-action:${reminderToken}:${dueCode}`;
        const action = await env.CHAT_MEMORY.get(
          actionKey,
          "json"
        );

        if (
          !action ||
          String(action.userId) !== String(callbackUserId) ||
          String(action.chatId) !== String(callbackChatId)
        ) {
          await answerCallback("Кнопка устарела.");
          return new Response("ok");
        }

        const snoozedUntil =
          Date.now() + snoozeMinutes * 60 * 1000;
        const snoozedReminderKey = await createReminderKey(
          callbackUserId,
          snoozedUntil,
          action.text,
          "none"
        );

        await saveReminderRecord(
          env,
          snoozedReminderKey,
          {
            chatId: callbackChatId,
            dueAt: snoozedUntil,
            text: action.text,
            repeat: "none",
          }
        );

        const snoozedTime = new Intl.DateTimeFormat(
          "ru-RU",
          {
            timeZone: "Europe/Moscow",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }
        ).format(new Date(snoozedUntil));

        const originalText =
          callbackQuery.message?.text || "🔔 Напоминание";
        const snoozedText =
          `${originalText}\n\n⏰ Отложено до ${snoozedTime}`;

        await fetch(`${telegramApi}/editMessageText`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: callbackChatId,
            message_id: callbackMessageId,
            text: snoozedText,
            reply_markup: { inline_keyboard: [] },
          }),
        });

        await answerCallback(
          `Отложено на ${snoozeMinutes} минут ⏰`
        );
        return new Response("ok");
      }

      const message = update.message;
      const chatId = message?.chat?.id;
      const userId = message?.from?.id;
      let userText = message?.text?.trim();
      const voiceFileId = message?.voice?.file_id;

      if (!chatId) return new Response("ok");

      if (userText === "/id") {
        await sendTelegram(
          telegramApi,
          chatId,
          `Ваш Telegram ID: ${userId}`
        );
        return new Response("ok");
      }

      const allowedUserId = env.ALLOWED_USER_ID?.trim();

      if (allowedUserId && String(userId) !== allowedUserId) {
        await sendTelegram(
          telegramApi,
          chatId,
          "Доступ к этому боту закрыт."
        );
        return new Response("ok");
      }
if (voiceFileId) {
  userText = await transcribeTelegramVoice(
    telegramApi,
    telegramToken,
    openaiKey,
    voiceFileId
  );
}
      const memoryKey = `chat:${userId}`;
      const factsKey = `facts:${userId}`;
      const profileKey = `life:${userId}:profile`;

if (userText === "/profile") {
  const defaultProfile = {
    name: "Вячеслав",
    skills: {
      english: {
        title: "🇬🇧 English",
        level: 23,
        xp: 380,
        status: "A2+",
        goal: "B1"
      },
      automation: {
        title: "🤖 AI Automation",
        level: 12,
        xp: 640,
        status: "Telegram Bot + API",
        goal: "Первые коммерческие проекты"
      },
      fitness: {
        title: "🏋️ Fitness",
        level: 18,
        xp: 510,
        status: "Подтягивания: 27",
        goal: "50 подтягиваний"
      },
      voice: {
        title: "🗣 Дикция / голос",
        level: 6,
        xp: 280,
        status: "Тренировка речи",
        goal: "Уверенная дикция"
      }
    }
  };

  let profile = await env.CHAT_MEMORY.get(profileKey, "json");

  if (!profile) {
    profile = defaultProfile;
    await env.CHAT_MEMORY.put(
      profileKey,
      JSON.stringify(profile)
    );
  }

  const progressBar = (xp) => {
    const filled = Math.min(10, Math.floor(xp / 100));
    return "█".repeat(filled) + "░".repeat(10 - filled);
  };

  const skills = Object.values(profile.skills);

  const profileText = [
    `👤 PROFILE — ${profile.name}`,
    "",
    ...skills.map((skill) =>
      `${skill.title}\n` +
      `LVL ${skill.level}\n` +
      `${progressBar(skill.xp)} ${skill.xp} / 1000 XP\n` +
      `Сейчас: ${skill.status}\n` +
      `Цель: ${skill.goal}`
    )
  ].join("\n\n");

  await sendTelegram(
    telegramApi,
    chatId,
    profileText
  );

  return new Response("ok");
}
  if (
  userText?.startsWith("/xp") ||
  userText?.startsWith("/session")
) {
  const parts = userText.trim().split(/\s+/);
  const isSession =
    parts[0]?.toLowerCase() === "/session";
  const skillKey = parts[1]?.toLowerCase();
  const value = Number(parts[2]);
  const amount = isSession
    ? Math.floor(value / 5)
    : value;
  const allowedSkills = [
    "english",
    "automation",
    "fitness",
    "voice"
  ];

if (
  !allowedSkills.includes(skillKey) ||
  !Number.isInteger(value) ||
  value <= 0 ||
  (isSession && value < 5) ||
  value > (isSession ? 600 : 1000)
) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Использование:\n/session automation 45 Работа над ботом\n/session english 30 Урок\n\nРучное начисление:\n/xp automation 10"
    );

    return new Response("ok");
  }

  const profile = await env.CHAT_MEMORY.get(profileKey, "json");

  if (!profile) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Сначала создайте профиль командой /profile"
    );

    return new Response("ok");
  }

  const skill = profile.skills[skillKey];
  const oldLevel = skill.level;
  const oldXp = skill.xp;

  skill.xp += amount;

  while (skill.xp >= 1000 && skill.level < 100) {
    skill.xp -= 1000;
    skill.level += 1;
  }

  if (skill.level >= 100) {
    skill.level = 100;
    skill.xp = 1000;
  }

  await env.CHAT_MEMORY.put(
    profileKey,
    JSON.stringify(profile)
  );
const historyKey = `life:${userId}:history`;

const savedHistory = await env.CHAT_MEMORY.get(
  historyKey,
  "json"
);

const history = Array.isArray(savedHistory)
  ? savedHistory
  : [];

history.unshift({
  skill: skillKey,
  title: skill.title,
  xp: amount,
  type: isSession ? "session" : "manual",
  minutes: isSession ? value : null,
  level: skill.level,
  previousLevel: oldLevel,
  previousXp: oldXp,
  reason:
    parts.slice(3).join(" ").trim() ||
    "Без описания",
  createdAt: new Date().toISOString()
});

await env.CHAT_MEMORY.put(
  historyKey,
  JSON.stringify(history.slice(0, 100))
);
  const levelMessage =
    skill.level > oldLevel
      ? "\n🎉 Новый уровень!"
      : "";
    const gainMessage = isSession
  ? `⏱ ${skill.title}: ${value} мин → +${amount} XP\n`
  : `${skill.title} +${amount} XP\n`;

  await sendTelegram(
    telegramApi,
    chatId,
    gainMessage +
      `LVL ${skill.level} — ${skill.xp} / 1000 XP` +
      levelMessage
  );

  return new Response("ok");
}
      if (userText === "/undo") {
  const historyKey = `life:${userId}:history`;

  const history = await env.CHAT_MEMORY.get(
    historyKey,
    "json"
  );

  if (!Array.isArray(history) || history.length === 0) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Нет начислений XP для отмены."
    );

    return new Response("ok");
  }

  const lastEntry = history[0];

  const profile = await env.CHAT_MEMORY.get(
    profileKey,
    "json"
  );

  const skill =
    profile?.skills?.[lastEntry.skill];

  if (!profile || !skill) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Не удалось найти навык для отмены."
    );

    return new Response("ok");
  }

  if (
    !Number.isInteger(lastEntry.previousLevel) ||
    !Number.isInteger(lastEntry.previousXp)
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Это старое начисление нельзя отменить автоматически."
    );

    return new Response("ok");
  }

  skill.level = lastEntry.previousLevel;
  skill.xp = lastEntry.previousXp;

  history.shift();

  await Promise.all([
    env.CHAT_MEMORY.put(
      profileKey,
      JSON.stringify(profile)
    ),
    env.CHAT_MEMORY.put(
      historyKey,
      JSON.stringify(history)
    )
  ]);

  await sendTelegram(
    telegramApi,
    chatId,
    `↩️ Отменено: ${lastEntry.title} +${lastEntry.xp} XP\n` +
      `Теперь: LVL ${skill.level} — ${skill.xp} / 1000 XP`
  );

  return new Response("ok");
}
      if (userText === "/history") {
  const historyKey = `life:${userId}:history`;

  const history = await env.CHAT_MEMORY.get(
    historyKey,
    "json"
  );

  if (!Array.isArray(history) || history.length === 0) {
    await sendTelegram(
      telegramApi,
      chatId,
      "История XP пока пуста."
    );

    return new Response("ok");
  }

  const formatter = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  const historyText = history
    .slice(0, 10)
    .map((item, index) => {
      const date = formatter.format(
        new Date(item.createdAt)
      );
      const sessionInfo =
  item.type === "session" &&
  Number.isInteger(item.minutes)
    ? ` (${item.minutes} мин)`
    : "";

      return (
        `${index + 1}. ${date} — ${item.title}${sessionInfo} +${item.xp} XP\n` +
        `   ${item.reason}`
      );
    })
    .join("\n\n");

  await sendTelegram(
    telegramApi,
    chatId,
    `📊 Последние начисления XP:\n\n${historyText}`
  );

  return new Response("ok");
}
      if (userText === "/stats") {
  const historyKey = `life:${userId}:history`;

  const savedHistory = await env.CHAT_MEMORY.get(
    historyKey,
    "json"
  );

  const history = Array.isArray(savedHistory)
    ? savedHistory
    : [];

  const moscowOffset = 3 * 60 * 60 * 1000;
  const now = Date.now();
  const nowMoscow = new Date(now + moscowOffset);

  const startToday =
    Date.UTC(
      nowMoscow.getUTCFullYear(),
      nowMoscow.getUTCMonth(),
      nowMoscow.getUTCDate()
    ) - moscowOffset;

  const startWeek =
    startToday - 6 * 24 * 60 * 60 * 1000;

  const validHistory = history.filter((item) =>
    Number.isFinite(Date.parse(item.createdAt))
  );

  const todayHistory = validHistory.filter(
    (item) => Date.parse(item.createdAt) >= startToday
  );

  const weekHistory = validHistory.filter(
    (item) => Date.parse(item.createdAt) >= startWeek
  );

  const sumXp = (items) =>
    items.reduce(
      (sum, item) => sum + (Number(item.xp) || 0),
      0
    );
        const sumMinutes = (items) =>
  items.reduce(
    (sum, item) =>
      sum + (Number(item.minutes) || 0),
    0
  );

  const bySkill = weekHistory.reduce((result, item) => {
    const key = item.skill || item.title;

    if (!result[key]) {
      result[key] = {
        title: item.title || key,
        xp: 0
      };
    }

    result[key].xp += Number(item.xp) || 0;
    return result;
  }, {});

  const skillText =
    Object.values(bySkill)
      .sort((a, b) => b.xp - a.xp)
      .map((item) => `${item.title}: +${item.xp} XP`)
      .join("\n") || "Нет начислений.";
const actionWord = (count) => {
  const lastTwo = count % 100;
  const last = count % 10;

  if (lastTwo >= 11 && lastTwo <= 14) return "действий";
  if (last === 1) return "действие";
  if (last >= 2 && last <= 4) return "действия";
  return "действий";
};
  await sendTelegram(
    telegramApi,
    chatId,
    `📊 Статистика XP\n\n` +
   `Сегодня: +${sumXp(todayHistory)} XP ` +
`(${todayHistory.length} ${actionWord(todayHistory.length)})\n` +
`⏱ Занятия сегодня: ${sumMinutes(todayHistory)} мин\n\n` +
`За 7 дней: +${sumXp(weekHistory)} XP ` +
`(${weekHistory.length} ${actionWord(weekHistory.length)})\n` +
`⏱ Занятия за 7 дней: ${sumMinutes(weekHistory)} мин\n\n` +
`По навыкам за 7 дней:\n${skillText}`
  );

  return new Response("ok");
}
const rememberMatch = userText?.match(
  /^\/remember(?:\s+(.*))?$|^запомни\s*,?\s*:?\s*(.*)$/i
);

if (rememberMatch) {
  const fact = String(
    rememberMatch[1] || rememberMatch[2] || ""
  )
    .trim()
    .replace(/^что\s+/i, "")
    .trim();

  if (!fact) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Напиши, что нужно запомнить.\nНапример: Запомни, что моя цель — выйти на уровень B1."
    );
    return new Response("ok");
  }

  const facts = await loadFacts(env, factsKey);
  const normalizedFact = normalizeMemoryFact(fact);
  const duplicateExists = facts.some(
    (savedFact) =>
      normalizeMemoryFact(savedFact) === normalizedFact
  );

  if (duplicateExists) {
    await sendTelegram(
      telegramApi,
      chatId,
      `Этот факт уже есть в памяти ✅\n${fact}`
    );
    return new Response("ok");
  }

  facts.push(fact);
  await saveFacts(env, factsKey, facts);

  await sendTelegram(
    telegramApi,
    chatId,
    `Запомнил ✅\n${fact}`
  );
  return new Response("ok");
}

const autoMemoryPatterns = [
  /^меня зовут/i,
  /^я живу/i,
  /^моя цель/i,
  /^я работаю/i,
  /^я изучаю/i,
  /^мне нравится/i,
  /^я предпочитаю/i,
  /^обычно я/i,
  /^мой любимый/i,
  /^для меня важно/i,
];

if (
  env.CHAT_MEMORY &&
  userText &&
  !userText.startsWith("/") &&
  autoMemoryPatterns.some((pattern) => pattern.test(userText))
) {
  const facts = await loadFacts(env, factsKey);
  const normalizedFact = normalizeMemoryFact(userText);
  const duplicateExists = facts.some(
    (savedFact) =>
      normalizeMemoryFact(savedFact) === normalizedFact
  );

  if (!duplicateExists) {
    facts.push(userText.trim());
    await saveFacts(env, factsKey, facts);
  }
}

if (userText === "/clear") {
  if (env.CHAT_MEMORY) {
    await env.CHAT_MEMORY.delete(memoryKey);
  }

  await sendTelegram(
    telegramApi,
    chatId,
    "История текущего диалога очищена ✅\nПостоянные факты сохранены."
  );
  return new Response("ok");
}

if (
  userText === "/memory" ||
  /^что ты (?:обо мне )?помнишь[?？]?$/i.test(userText)
) {
  const facts = await loadFacts(env, factsKey);
  const memoryText = facts.length
    ? `Постоянная память (${facts.length}):\n\n${facts
        .map((fact, index) => `${index + 1}. ${fact}`)
        .join("\n")}`
    : "Постоянная память пока пуста.";

  await sendTelegram(
    telegramApi,
    chatId,
    memoryText
  );
  return new Response("ok");
}

const forgetMatch = userText?.match(
  /^\/forget(?:\s+(.+))?$|^(?:забудь|удали из памяти)(?:\s+(?:факт|запись))?\s*(?:номер|№)?\s*(.*)$/i
);

if (forgetMatch) {
  const forgetValue = String(
    forgetMatch[1] || forgetMatch[2] || ""
  ).trim().toLowerCase();

  if (["all", "всё", "все"].includes(forgetValue)) {
    await env.CHAT_MEMORY.delete(factsKey);
    await sendTelegram(
      telegramApi,
      chatId,
      "Постоянная память полностью очищена ✅"
    );
    return new Response("ok");
  }

  const factNumber = Number(forgetValue);
  const facts = await loadFacts(env, factsKey);
  const factIndex = factNumber - 1;

  if (
    !Number.isInteger(factNumber) ||
    factIndex < 0 ||
    factIndex >= facts.length
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажи номер факта из команды /memory.\nНапример: /forget 3\nДля полной очистки: /forget all"
    );
    return new Response("ok");
  }

  const [deletedFact] = facts.splice(factIndex, 1);

  if (facts.length) {
    await saveFacts(env, factsKey, facts);
  } else {
    await env.CHAT_MEMORY.delete(factsKey);
  }

  await sendTelegram(
    telegramApi,
    chatId,
    `Удалено из памяти ✅\n${deletedFact}`
  );
  return new Response("ok");
}

  const cancelMatch = userText?.match(
  /^\/(?:cancel|delete)(?:\s+(.+))?$|^(?:отмени|удали)\s+(?:напоминание|пункт)?\s*(?:номер|№)?\s*(.+)$/i
);

if (cancelMatch) {
  const cancelValue = (
    cancelMatch[1] ||
    cancelMatch[2] ||
    ""
  ).trim().toLowerCase().replace(/[.,!?]/g, "");

  const numberWords = {
    один: 1,
    первое: 1,
    два: 2,
    второе: 2,
    три: 3,
    третье: 3,
    четыре: 4,
    четвертое: 4,
    четвёртое: 4,
    пять: 5,
    пятое: 5,
    шесть: 6,
    шестое: 6,
    семь: 7,
    седьмое: 7,
    восемь: 8,
    восьмое: 8,
    девять: 9,
    девятое: 9,
    десять: 10,
    десятое: 10
  };

  const digits = cancelValue.match(/\d+/)?.[0];
  const reminderNumber = digits
    ? Number(digits)
    : numberWords[cancelValue];

  const reminders = await listUserReminders(
    env,
    userId
  );

  const reminderIndex = reminderNumber - 1;

  if (
    !Number.isInteger(reminderNumber) ||
    reminderIndex < 0 ||
    reminderIndex >= reminders.length
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажите номер напоминания из команды /reminders.\nНапример: /cancel 1 или /delete 1"
    );

    return new Response("ok");
  }

  const reminder = reminders[reminderIndex];

  await deleteReminderRecord(env, reminder.key);

  const date = new Date(reminder.dueAt).toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  await sendTelegram(
    telegramApi,
    chatId,
    `Напоминание отменено ✅\n${date}\n${reminder.text}`
  );

  return new Response("ok");
}    
      if (userText === "/reschedule" || userText.startsWith("/reschedule ")) {
  const parts = userText.trim().split(/\s+/);
  const reminderNumber = Number(parts[1]);
  const dateText = parts[2];
  const timeText = parts[3];

  if (
    parts.length !== 4 ||
    !Number.isInteger(reminderNumber) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateText || "") ||
    !/^\d{2}:\d{2}$/.test(timeText || "")
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажите номер и новую дату.\nНапример: /reschedule 1 2026-09-22 18:00"
    );

    return new Response("ok");
  }

  const newDueAt = Date.parse(`${dateText}T${timeText}:00+03:00`);
  let validDate = Number.isFinite(newDueAt);

  if (validDate) {
    const moscowCheck = new Date(
      newDueAt + 3 * 60 * 60 * 1000
    ).toISOString();

    validDate =
      moscowCheck.slice(0, 10) === dateText &&
      moscowCheck.slice(11, 16) === timeText;
  }

  if (!validDate || newDueAt <= Date.now()) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажите корректную будущую дату и время по Москве."
    );

    return new Response("ok");
  }

  const reminders = await listUserReminders(
    env,
    userId
  );

  const reminderIndex = reminderNumber - 1;

  if (
    reminderIndex < 0 ||
    reminderIndex >= reminders.length
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажите номер напоминания из команды /reminders."
    );

    return new Response("ok");
  }

  const reminder = reminders[reminderIndex];

  if (newDueAt === reminder.dueAt) {
    await sendTelegram(
      telegramApi,
      chatId,
      "У напоминания уже установлены эти дата и время."
    );

    return new Response("ok");
  }

  const repeat = reminder.repeat || "none";

  const newReminderKey = await createReminderKey(
    userId,
    newDueAt,
    reminder.text,
    repeat
  );

  if (
    newReminderKey !== reminder.key &&
    (await env.CHAT_MEMORY.get(newReminderKey))
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Такое напоминание уже существует ✅"
    );

    return new Response("ok");
  }

  try {
    await saveReminderRecord(
      env,
      newReminderKey,
      {
        chatId,
        text: reminder.text,
        dueAt: newDueAt,
        repeat,
        ...(reminder.intervalDays
          ? { intervalDays: reminder.intervalDays }
          : {}),
      }
    );

    if (newReminderKey !== reminder.key) {
      await deleteReminderRecord(env, reminder.key);
    }
  } catch (error) {
    console.error("Reminder reschedule failed:", error);

    await sendTelegram(
      telegramApi,
      chatId,
      "Не удалось перенести напоминание. Попробуйте ещё раз."
    );

    return new Response("ok");
  }

  const date = new Date(newDueAt).toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  await sendTelegram(
    telegramApi,
    chatId,
    `Напоминание перенесено ✅\n${date} по Москве\n${reminder.text}`
  );

  return new Response("ok");
}
      if (userText === "/reminders") {
  const reminders = await listUserReminders(
    env,
    userId
  );

  const remindersText = reminders.length
    ? `Будущие напоминания:\n\n${reminders
        .map((reminder, index) => {
          const date = new Date(reminder.dueAt).toLocaleString("ru-RU", {
            timeZone: "Europe/Moscow",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          });
const repeatText =
  reminder.repeat === "weekly"
    ? " (еженедельно)"
    : reminder.repeat === "interval"
      ? ` (каждые ${reminder.intervalDays} дн.)`
      : "";
          return `${index + 1}. ${date}${repeatText}\n${reminder.text}`;
        })
        .join("\n\n")}`
    : "Будущих напоминаний пока нет.";

  await sendTelegram(
    telegramApi,
    chatId,
    remindersText
  );

  return new Response("ok");
}
      if (userText === "/completed") {
        const completedTasks = [];
        let completedCursor;

        do {
          const completedPage = await env.CHAT_MEMORY.list({
            prefix: `completed:${userId}:`,
            cursor: completedCursor,
          });

          const pageTasks = await Promise.all(
            completedPage.keys.map(async ({ name }) => {
              const task = await env.CHAT_MEMORY.get(name, "json");
              return task ? { key: name, ...task } : null;
            })
          );

          completedTasks.push(
            ...pageTasks.filter(
              (task) =>
                task &&
                Number.isFinite(Number(task.completedAt))
            )
          );

          completedCursor = completedPage.list_complete
            ? undefined
            : completedPage.cursor;
        } while (completedCursor);

        completedTasks.sort(
          (a, b) => Number(b.completedAt) - Number(a.completedAt)
        );

        const now = Date.now();
        const moscowOffsetMs = 3 * 60 * 60 * 1000;
        const moscowNow = new Date(now + moscowOffsetMs);
        const todayStart =
          Date.UTC(
            moscowNow.getUTCFullYear(),
            moscowNow.getUTCMonth(),
            moscowNow.getUTCDate()
          ) - moscowOffsetMs;
        const weekStart =
          todayStart - 6 * 24 * 60 * 60 * 1000;

        const completedToday = completedTasks.filter(
          (task) => Number(task.completedAt) >= todayStart
        ).length;
        const completedThisWeek = completedTasks.filter(
          (task) => Number(task.completedAt) >= weekStart
        ).length;

        const recentTasks = completedTasks.slice(0, 10);
        const recentText = recentTasks.length
          ? recentTasks
              .map((task, index) => {
                const completedDate = new Date(
                  Number(task.completedAt)
                ).toLocaleString("ru-RU", {
                  timeZone: "Europe/Moscow",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                });
                const taskText = String(
                  task.text || "Без названия"
                )
                  .replace(/\s+/g, " ")
                  .trim()
                  .slice(0, 180);

                return `${index + 1}. ${completedDate}\n${taskText}`;
              })
              .join("\n\n")
          : "Выполненных задач пока нет.";

        const completedText = [
          "✅ Выполненные задачи",
          "",
          `Сегодня: ${completedToday}`,
          `За последние 7 дней: ${completedThisWeek}`,
          "",
          "Последние выполнения:",
          "",
          recentText,
        ].join("\n");

        await sendTelegram(
          telegramApi,
          chatId,
          completedText
        );

        return new Response("ok");
      }

let reminderInput = userText;
let reminderRepeat = null;
      const pendingReminderKey = `pending-reminder:${userId}`;

const pendingReminder = await env.CHAT_MEMORY.get(
  pendingReminderKey,
  "json"
);

if (
  pendingReminder?.originalInput &&
  !userText?.startsWith("/")
) {
  reminderInput =
    `${pendingReminder.originalInput}\n` +
    `Уточнение пользователя: ${userText}`;

  await env.CHAT_MEMORY.delete(pendingReminderKey);
}
      
const relativeReminderMatch = userText?.match(
  /^напомни(?:\s+мне)?\s+через\s+(\d+|час)\s*(минуту|минуты|минут|час|часа|часов)?\s+(.+)$/i
);

if (relativeReminderMatch) {
  const [, amountText, unitText, reminderText] =
    relativeReminderMatch;

  const isHours =
    amountText.toLowerCase() === "час" ||
    unitText?.startsWith("час");

  const amount =
    amountText.toLowerCase() === "час"
      ? 1
      : Number(amountText);

  const delayMs =
    amount * (isHours ? 60 * 60 * 1000 : 60 * 1000);

  const moscowDate = new Date(
    Date.now() + delayMs + 3 * 60 * 60 * 1000
  );

  const dateText = moscowDate
    .toISOString()
    .slice(0, 10);

  const timeText = moscowDate
    .toISOString()
    .slice(11, 16);

  reminderInput =
    `/remind ${dateText} ${timeText} ${reminderText}`;
}
const weeklyReminderMatch = userText?.match(
  /^напоминай(?:\s+мне)?\s+каждый\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\s+в\s+([01]?\d|2[0-3]):([0-5]\d)\s+(.+)$/i
);
let weekdayReminderText = userText;

if (weeklyReminderMatch) {
  const [, weekdayText, hourText, minuteText, reminderText] =
    weeklyReminderMatch;

  weekdayReminderText =
    `Напомни мне в ${weekdayText} в ${hourText}:${minuteText} ${reminderText}`;

  reminderRepeat = "weekly";
}      
const weekdayReminderMatch = weekdayReminderText?.match(
  /^напомни(?:\s+мне)?\s+в\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\s+в\s+([01]?\d|2[0-3]):([0-5]\d)\s+(.+)$/i
);

if (weekdayReminderMatch) {
  const [, weekdayText, hourText, minuteText, reminderText] =
    weekdayReminderMatch;

  const weekdayNumbers = {
    "воскресенье": 0,
    "понедельник": 1,
    "вторник": 2,
    "среду": 3,
    "четверг": 4,
    "пятницу": 5,
    "субботу": 6,
  };

  const moscowDate = new Date(
    Date.now() + 3 * 60 * 60 * 1000
  );

  const targetDay =
    weekdayNumbers[weekdayText.toLowerCase()];

  let daysAhead =
    (targetDay - moscowDate.getUTCDay() + 7) % 7;

  const targetMinutes =
    Number(hourText) * 60 + Number(minuteText);

  const currentMinutes =
    moscowDate.getUTCHours() * 60 +
    moscowDate.getUTCMinutes();

  if (daysAhead === 0 && targetMinutes <= currentMinutes) {
    daysAhead = 7;
  }

  moscowDate.setUTCDate(
    moscowDate.getUTCDate() + daysAhead
  );

  const dateText = [
    moscowDate.getUTCFullYear(),
    String(moscowDate.getUTCMonth() + 1).padStart(2, "0"),
    String(moscowDate.getUTCDate()).padStart(2, "0"),
  ].join("-");

  const timeText =
    `${String(hourText).padStart(2, "0")}:${minuteText}`;

  reminderInput =
    `/remind ${dateText} ${timeText} ${reminderText}`;
}      
const naturalReminderMatch = userText?.match(
  /^напомни(?:\s+мне)?\s+(сегодня|завтра)\s+в\s+(\d{1,2}):(\d{2})\s+(.+)$/i
);

if (naturalReminderMatch) {
  const [, dayWord, hourText, minuteText, reminderText] =
    naturalReminderMatch;

  const moscowDate = new Date(
    Date.now() + 3 * 60 * 60 * 1000
  );

  if (dayWord.toLowerCase() === "завтра") {
    moscowDate.setUTCDate(moscowDate.getUTCDate() + 1);
  }

  const dateText = [
    moscowDate.getUTCFullYear(),
    String(moscowDate.getUTCMonth() + 1).padStart(2, "0"),
    String(moscowDate.getUTCDate()).padStart(2, "0"),
  ].join("-");

  const timeText =
    `${String(hourText).padStart(2, "0")}:${minuteText}`;

  reminderInput =
    `/remind ${dateText} ${timeText} ${reminderText}`;
}
if (
  !reminderInput?.startsWith("/remind") &&
  (
    voiceFileId ||
    /напом|не забудь|уведом/i.test(userText) ||
    pendingReminder?.originalInput
  )
) {
  try {
    const parsedReminder = await parseReminderWithAI(
      openaiKey,
      reminderInput
    );

    if (parsedReminder.intent === "clarify") {
      await env.CHAT_MEMORY.put(
        pendingReminderKey,
        JSON.stringify({
          originalInput: reminderInput,
          createdAt: Date.now(),
        }),
        { expirationTtl: 900 }
      );

      await sendTelegram(
        telegramApi,
        chatId,
        parsedReminder.question ||
          "Уточни, пожалуйста, дату или время напоминания."
      );

      return new Response("ok");
    }
    if (parsedReminder.intent === "clarify") {
      await sendTelegram(
        telegramApi,
        chatId,
        parsedReminder.question ||
          "Уточни, пожалуйста, дату или время напоминания."
      );

      return new Response("ok");
    }

    if (
      parsedReminder.intent === "reminder" &&
      parsedReminder.repeat === "weekly"
    ) {
      const weekdays = Array.isArray(parsedReminder.weekdays)
        ? [...new Set(parsedReminder.weekdays)]
        : [];

      const timeMatch =
        parsedReminder.time?.match(/^(\d{2}):(\d{2})$/);

      if (
        !timeMatch ||
        weekdays.length === 0 ||
        !parsedReminder.text
      ) {
        await sendTelegram(
          telegramApi,
          chatId,
          parsedReminder.question ||
            "Уточни дни недели, время и текст напоминания."
        );

        return new Response("ok");
      }

      const hour = Number(timeMatch[1]);
      const minute = Number(timeMatch[2]);

      if (
        hour > 23 ||
        minute > 59
      ) {
        await sendTelegram(
          telegramApi,
          chatId,
          "Укажи правильное время напоминания."
        );

        return new Response("ok");
      }

      const moscowNow = new Date(
        Date.now() + 3 * 60 * 60 * 1000
      );

      const weekdayNames = [
        "воскресенье",
        "понедельник",
        "вторник",
        "среда",
        "четверг",
        "пятница",
        "суббота",
      ];

      const savedDays = [];

      for (const weekday of weekdays) {
        let daysAhead =
          (weekday - moscowNow.getUTCDay() + 7) % 7;

        let dueAt = Date.UTC(
          moscowNow.getUTCFullYear(),
          moscowNow.getUTCMonth(),
          moscowNow.getUTCDate() + daysAhead,
          hour - 3,
          minute
        );

        if (dueAt <= Date.now()) {
          dueAt += 7 * 24 * 60 * 60 * 1000;
        }
const duplicateExists = await hasDuplicateReminder(
  env,
  userId,
  dueAt,
  parsedReminder.text,
  "weekly"
);

if (duplicateExists) {
  continue;
}
        const reminderKey = await createReminderKey(
  userId,
  dueAt,
  parsedReminder.text,
  "weekly"
);
       try {
  await saveReminderRecord(
    env,
    reminderKey,
    {
      chatId,
      text: parsedReminder.text,
      dueAt,
      repeat: "weekly",
    }
  );
} catch (error) {
  console.error("Weekly reminder save failed:", error);

  await sendTelegram(
    telegramApi,
    chatId,
    "Не удалось сохранить еженедельное напоминание. Попробуйте ещё раз."
  );

  return new Response("ok");
}

        savedDays.push(weekdayNames[weekday]);
      }
if (savedDays.length === 0) {
  await sendTelegram(
    telegramApi,
    chatId,
    "Такое напоминание уже существует ✅"
  );

  return new Response("ok");
}
      await sendTelegram(
        telegramApi,
        chatId,
        `Напоминание сохранено ✅\n` +
          `${savedDays.join(", ")} в ${parsedReminder.time} по Москве\n` +
          `${parsedReminder.text}`
      );

      return new Response("ok");
    }
if (
  parsedReminder.intent === "reminder" &&
  parsedReminder.repeat === "interval"
) {
  const intervalDays = Number(parsedReminder.intervalDays);

  const dateMatch =
    parsedReminder.date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  const timeMatch =
    parsedReminder.time?.match(/^(\d{2}):(\d{2})$/);

  if (
    !dateMatch ||
    !timeMatch ||
    !parsedReminder.text ||
    !Number.isInteger(intervalDays) ||
    intervalDays < 1
  ) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Уточни дату, время и количество дней между напоминаниями."
    );

    return new Response("ok");
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (hour > 23 || minute > 59) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Укажи правильное время напоминания."
    );

    return new Response("ok");
  }

  const dueAt =
    Date.UTC(year, month - 1, day, hour, minute) -
    3 * 60 * 60 * 1000;

  if (dueAt <= Date.now()) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Дата первого напоминания уже прошла. Укажи будущую дату."
    );

    return new Response("ok");
  }

  const duplicateExists = await hasDuplicateReminder(
    env,
    userId,
    dueAt,
    parsedReminder.text,
    "interval"
  );

  if (duplicateExists) {
    await sendTelegram(
      telegramApi,
      chatId,
      "Такое напоминание уже существует ✅"
    );

    return new Response("ok");
  }

  const reminderKey = await createReminderKey(
    userId,
    dueAt,
    parsedReminder.text,
    "interval"
  );

  await saveReminderRecord(
    env,
    reminderKey,
    {
      chatId,
      dueAt,
      text: parsedReminder.text,
      repeat: "interval",
      intervalDays,
    }
  );

  await sendTelegram(
    telegramApi,
    chatId,
    `Напоминание сохранено ✅\n${parsedReminder.date} в ${parsedReminder.time} по Москве\n${parsedReminder.text}\nПовторять каждые ${intervalDays} дней.`
  );

  return new Response("ok");
}
    if (
      parsedReminder.intent === "reminder" &&
      parsedReminder.repeat === "none"
    ) {
      if (
        !parsedReminder.date ||
        !parsedReminder.time ||
        !parsedReminder.text
      ) {
        await env.CHAT_MEMORY.put(
  `pending-reminder:${userId}`,
  JSON.stringify({
    originalInput: reminderInput,
    createdAt: Date.now(),
  }),
  { expirationTtl: 900 }
);
        await sendTelegram(
          telegramApi,
          chatId,
          parsedReminder.question ||
            "Уточни дату, время и текст напоминания."
        );

        return new Response("ok");
      }

      reminderInput =
        `/remind ${parsedReminder.date} ` +
        `${parsedReminder.time} ${parsedReminder.text}`;
    }
  } catch (error) {
    console.error("Reminder AI error:", error);

    await sendTelegram(
      telegramApi,
      chatId,
      "Не получилось разобрать напоминание. Попробуй сформулировать ещё раз."
    );

    return new Response("ok");
  }
}
if (reminderInput?.startsWith("/remind")) {
  const match = reminderInput.match(
          /^\/remind\s+(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s+(.+)$/s
        );

        if (!match) {
          await sendTelegram(
            telegramApi,
            chatId,
            "Используйте формат:\n/remind ГГГГ-ММ-ДД ЧЧ:ММ текст\n\nНапример:\n/remind 2026-09-08 19:00 Оплатить кредит"
          );
          return new Response("ok");
        }

        const [, dateText, timeText, reminderText] = match;
        const [year, month, day] = dateText.split("-").map(Number);
        const [hour, minute] = timeText.split(":").map(Number);

        const dateCheck = new Date(
          Date.UTC(year, month - 1, day, hour, minute)
        );

        const validDate =
          dateCheck.getUTCFullYear() === year &&
          dateCheck.getUTCMonth() === month - 1 &&
          dateCheck.getUTCDate() === day &&
          dateCheck.getUTCHours() === hour &&
          dateCheck.getUTCMinutes() === minute;

        const dueAt = Date.UTC(
          year,
          month - 1,
          day,
          hour - 3,
          minute
        );

        if (!validDate || dueAt <= Date.now()) {
          await sendTelegram(
            telegramApi,
            chatId,
            "Укажите правильные будущие дату и время по Москве."
          );
          return new Response("ok");
        }
const duplicateExists = await hasDuplicateReminder(
  env,
  userId,
  dueAt,
  reminderText,
  reminderRepeat
);

if (duplicateExists) {
  await sendTelegram(
    telegramApi,
    chatId,
    "Такое напоминание уже существует ✅"
  );

  return new Response("ok");
}
       const reminderKey = await createReminderKey(
  userId,
  dueAt,
  reminderText,
  reminderRepeat
);

      try {
  await saveReminderRecord(
    env,
    reminderKey,
    {
      chatId,
      text: reminderText,
      dueAt,
      repeat: reminderRepeat,
    }
  );
} catch (error) {
  console.error("Reminder save failed:", error);

  await sendTelegram(
    telegramApi,
    chatId,
    "Не удалось сохранить напоминание. Попробуйте ещё раз."
  );

  return new Response("ok");
}
  await sendTelegram(
          telegramApi,
          chatId,
          `Напоминание сохранено ✅\n${dateText} в ${timeText} по Москве\n${reminderText}`
        );

        return new Response("ok");
      }

      if (userText === "/start") {
        await sendTelegram(
          telegramApi,
          chatId,
          "Привет, Вячеслав! Я твой личный ИИ-помощник ✅"
        );
        return new Response("ok");
      }

      if (userText === "/help") {
  await sendTelegram(
    telegramApi,
    chatId,
    [
      "🤖 Команды помощника:",
      "",
      "/start — запустить бота",
      "/help — показать команды",
      "/id — показать Telegram ID",
      "/clear — очистить историю диалога",
      "/remember текст — сохранить факт",
      "/memory — показать сохранённые факты",
      "/forget N — удалить факт по номеру",
      "/forget all — удалить все факты",
      "/remind YYYY-MM-DD HH:MM текст — создать напоминание",
      "/reminders — показать будущие напоминания",
      "/completed — история выполненных задач",
      "/cancel N — отменить напоминание",
      "/reschedule N YYYY-MM-DD HH:MM — перенести напоминание",
      "",
      "Можно написать обычной фразой:",
      "Напомни мне завтра в 12:00 позвонить",
      "Напомни мне через 30 минут проверить почту",
"Напомни мне в пятницу в 18:00 проверить отчёт",
      "Напоминай мне каждый понедельник в 09:00 отправить отчёт",
    ].join("\n")
  );

  return new Response("ok");
}

      if (!userText) {
        await sendTelegram(
          telegramApi,
          chatId,
          "Пока я умею работать только с текстовыми сообщениями."
        );
        return new Response("ok");
      }

      if (!openaiKey) {
        await sendTelegram(
          telegramApi,
          chatId,
          "Ошибка: OPENAI_API_KEY не подключён."
        );
        return new Response("ok");
      }

      try {
        await sendChatAction(telegramApi, chatId);

        const history = await loadMemory(env, memoryKey);
        const savedFacts = env.CHAT_MEMORY
  ? await env.CHAT_MEMORY.get(factsKey, "json")
  : [];
const facts = Array.isArray(savedFacts) ? savedFacts : [];

        const conversation = [
          ...(facts.length
  ? [{
      role: "developer",
      content: `Постоянные факты о пользователе:\n${facts
        .map((fact) => `• ${fact}`)
        .join("\n")}`,
    }]
  : []),
...history,
          {
            role: "user",
            content: userText,
          },
        ];

        const openaiResponse = await fetch(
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
                "Ты личный ИИ-помощник Вячеслава. Отвечай по-русски, понятно, доброжелательно и без лишней воды.  Не используй Markdown. Пиши обычным текстом без решёток и звёздочек.",
              input: conversation,
              max_output_tokens: 700,
            }),
          }
        );

        const data = await openaiResponse.json();

        if (!openaiResponse.ok) {
          console.log("OpenAI error:", JSON.stringify(data));
          await sendTelegram(
            telegramApi,
            chatId,
            "OpenAI пока не ответил. Проверьте баланс API."
          );
          return new Response("ok");
        }

        const answer =
          data.output
            ?.flatMap((item) => item.content || [])
            .find((part) => part.type === "output_text")?.text ||
          "Не удалось получить ответ.";

        await saveMemory(env, memoryKey, [
          ...history,
          {
            role: "user",
            content: userText,
          },
          {
            role: "assistant",
            content: answer,
          },
        ]);

        await sendTelegram(telegramApi, chatId, answer.slice(0, 4000));
        return new Response("ok");
      } catch (error) {
        console.log("Worker error:", error.message);
        await sendTelegram(
          telegramApi,
          chatId,
          "Произошла техническая ошибка. Попробуйте ещё раз."
        );
        return new Response("ok");
      }
    }

    return new Response("Not found", { status: 404 });
  },

    async scheduled(event, env, ctx) {
    const telegramToken = env.TELEGRAM_BOT_TOKEN;
    const chatId = env.ALLOWED_USER_ID?.trim();

    if (!telegramToken) return;

    const telegramApi =
      `https://api.telegram.org/bot${telegramToken}`;

    if (event.cron === "0 19 * * *" && chatId) {
  const moscowDate = new Date(
    event.scheduledTime + 3 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 10);

  const dailyReminderKey =
    `daily-automation-reminder:${moscowDate}`;

  ctx.waitUntil(
    (async () => {
      await rebuildReminderIndex(env);

      const alreadySent =
        await env.CHAT_MEMORY.get(dailyReminderKey);

      if (alreadySent) return;

      await env.CHAT_MEMORY.put(
        dailyReminderKey,
        "sent",
        { expirationTtl: 172800 }
      );

      await sendTelegram(
        telegramApi,
        chatId,
        "🔔 Уже 22:00 — время заниматься автоматизацией!"
      );
    })()
  );

  return;
}

    if (
      event.cron === "* * * * *" ||
      event.cron === "*/5 * * * *"
    ) {
      ctx.waitUntil(processDueReminders(env, telegramApi));
    }
  },
};
async function processDueReminders(env, telegramApi) {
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

function normalizeMemoryFact(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "");
}

async function loadFacts(env, factsKey) {
  if (!env.CHAT_MEMORY) return [];

  try {
    const savedFacts = await env.CHAT_MEMORY.get(
      factsKey,
      "json"
    );
    return Array.isArray(savedFacts)
      ? savedFacts.filter(
          (fact) =>
            typeof fact === "string" && fact.trim()
        )
      : [];
  } catch (error) {
    console.log("Facts read error:", error.message);
    return [];
  }
}

async function saveFacts(env, factsKey, facts) {
  if (!env.CHAT_MEMORY) return;

  const uniqueFacts = [];
  const seenFacts = new Set();

  for (const fact of facts) {
    const cleanFact = String(fact || "").trim();
    const normalizedFact = normalizeMemoryFact(cleanFact);

    if (!cleanFact || seenFacts.has(normalizedFact)) {
      continue;
    }

    seenFacts.add(normalizedFact);
    uniqueFacts.push(cleanFact);
  }

  await env.CHAT_MEMORY.put(
    factsKey,
    JSON.stringify(uniqueFacts.slice(-100))
  );
}

async function loadMemory(env, memoryKey) {
  if (!env.CHAT_MEMORY) return [];

  try {
    const history = await env.CHAT_MEMORY.get(memoryKey, "json");
    return Array.isArray(history) ? history : [];
  } catch (error) {
    console.log("Memory read error:", error.message);
    return [];
  }
}

async function saveMemory(env, memoryKey, conversation) {
  if (!env.CHAT_MEMORY) return;

  try {
    const recentMessages = conversation.slice(-12);

    await env.CHAT_MEMORY.put(
      memoryKey,
      JSON.stringify(recentMessages),
      {
        expirationTtl: 60 * 60 * 24 * 30,
      }
    );
  } catch (error) {
    console.log("Memory write error:", error.message);
  }
}
async function transcribeTelegramVoice(
  telegramApi,
  telegramToken,
  openaiKey,
  voiceFileId
) {
  if (!openaiKey) {
    throw new Error("Missing OPENAI_API_KEY");
  }

  const fileInfoResponse = await fetch(
    `${telegramApi}/getFile?file_id=${encodeURIComponent(voiceFileId)}`
  );
  const fileInfo = await fileInfoResponse.json();

  if (!fileInfoResponse.ok || !fileInfo.ok || !fileInfo.result?.file_path) {
    throw new Error("Telegram getFile failed");
  }

  const audioResponse = await fetch(
    `https://api.telegram.org/file/bot${telegramToken}/${fileInfo.result.file_path}`
  );

  if (!audioResponse.ok) {
    throw new Error("Telegram audio download failed");
  }

  const audioBlob = await audioResponse.blob();
  const formData = new FormData();

  formData.append("model", "gpt-4o-mini-transcribe");
  formData.append("language", "ru");
  formData.append("file", audioBlob, "voice.ogg");

  const transcriptionResponse = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
      },
      body: formData,
    }
  );

  const transcription = await transcriptionResponse.json();

  if (!transcriptionResponse.ok || !transcription.text?.trim()) {
    throw new Error(
      transcription.error?.message || "OpenAI transcription failed"
    );
  }

  return transcription.text.trim();
}
async function sendTelegram(
  api,
  chatId,
  text,
  options = {}
) {
  return fetch(`${api}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      ...options,
    }),
  });
}

async function sendChatAction(api, chatId) {
  return fetch(`${api}/sendChatAction`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      action: "typing",
    }),
  });
}
function normalizeReminderIndex(items) {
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

async function saveReminderIndex(env, items) {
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

async function rebuildReminderIndex(env) {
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

async function loadReminderIndex(env) {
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

async function saveReminderRecord(env, key, reminder) {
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

async function deleteReminderRecord(env, key) {
  await env.CHAT_MEMORY.delete(key);

  const index = await loadReminderIndex(env);
  const nextIndex = index.filter(
    (entry) => entry.key !== key
  );

  if (nextIndex.length !== index.length) {
    await saveReminderIndex(env, nextIndex);
  }
}

async function listUserReminders(env, userId) {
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

async function createReminderKey(userId, dueAt, text, repeat) {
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
async function hasDuplicateReminder(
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

async function parseReminderWithAI(openaiKey, userText) {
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
