export function normalizeMemoryFact(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/g, "");
}

export async function loadFacts(env, factsKey) {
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

export async function saveFacts(env, factsKey, facts) {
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

export async function loadMemory(env, memoryKey) {
  if (!env.CHAT_MEMORY) return [];

  try {
    const history = await env.CHAT_MEMORY.get(memoryKey, "json");
    return Array.isArray(history) ? history : [];
  } catch (error) {
    console.log("Memory read error:", error.message);
    return [];
  }
}

export async function saveMemory(env, memoryKey, conversation) {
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
