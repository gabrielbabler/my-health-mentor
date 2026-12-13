export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface TelegramReplyMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    text?: string;
    voice?: { file_id: string; mime_type?: string };
    audio?: { file_id: string; mime_type?: string };
    photo?: Array<{ file_id: string; width: number; height: number }>;
  };
  callback_query?: {
    id: string;
    data?: string;
    message?: {
      message_id: number;
      chat: { id: number };
    };
  };
}

function getBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token && token.length > 0 ? token : null;
}

export function isTelegramConfigured(): boolean {
  return Boolean(getBotToken());
}

async function callTelegram<T>(
  method: string,
  body?: Record<string, unknown>
): Promise<T | null> {
  const token = getBotToken();
  if (!token) {
    console.warn(`[telegram] Skipping ${method}: TELEGRAM_BOT_TOKEN not set.`);
    return null;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = (await res.json()) as {
    ok: boolean;
    result?: T;
    description?: string;
  };

  if (!res.ok || !data.ok) {
    throw new Error(
      `Telegram API ${method} failed: ${data.description ?? res.statusText}`
    );
  }

  return data.result ?? null;
}

export async function sendTelegramMessage(params: {
  chatId: string | number;
  text: string;
  replyMarkup?: TelegramReplyMarkup;
}) {
  return callTelegram<{ message_id: number }>("sendMessage", {
    chat_id: params.chatId,
    text: params.text.slice(0, 4000),
    reply_markup: params.replyMarkup,
  });
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string
) {
  return callTelegram("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}

export async function editMessageReplyMarkup(params: {
  chatId: string | number;
  messageId: number;
  replyMarkup?: TelegramReplyMarkup;
}) {
  return callTelegram("editMessageReplyMarkup", {
    chat_id: params.chatId,
    message_id: params.messageId,
    reply_markup: params.replyMarkup ?? { inline_keyboard: [] },
  });
}

export async function setTelegramWebhook(url: string, secretToken: string) {
  return callTelegram("setWebhook", {
    url,
    secret_token: secretToken,
    allowed_updates: ["message", "callback_query"],
  });
}

export async function deleteTelegramWebhook() {
  return callTelegram("deleteWebhook", { drop_pending_updates: false });
}

export async function getTelegramUpdates(
  offset?: number,
  timeoutSeconds = 25
): Promise<TelegramUpdate[]> {
  const result = await callTelegram<TelegramUpdate[]>("getUpdates", {
    offset,
    timeout: timeoutSeconds,
    allowed_updates: ["message", "callback_query"],
  });
  return result ?? [];
}

export async function downloadTelegramFile(
  fileId: string
): Promise<Uint8Array> {
  const token = getBotToken();
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN não configurado.");
  }

  const info = await callTelegram<{ file_path: string }>("getFile", {
    file_id: fileId,
  });
  if (!info?.file_path) {
    throw new Error("Não foi possível localizar o arquivo no Telegram.");
  }

  const res = await fetch(
    `https://api.telegram.org/file/bot${token}/${info.file_path}`
  );
  if (!res.ok) {
    throw new Error(`Falha ao baixar arquivo do Telegram: ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}
