export async function transcribeTelegramVoice(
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
export async function sendTelegram(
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

export async function sendChatAction(api, chatId) {
  return fetch(`${api}/sendChatAction`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      action: "typing",
    }),
  });
}
