import crypto from "crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  members,
  telegramBotStates,
  telegramLinkTokens,
  weeklyCheckins,
} from "@/db/schema";
import { transcribeAudioNote } from "@/lib/ai/client";
import { getWeekdayKey } from "@/lib/domain/plans";
import { createWeeklyCheckin } from "@/lib/services/checkins";
import {
  getDailyLog,
  getTodayDateString,
  updateDailyLog,
  type DietAdherence,
  type TrainingAdherence,
} from "@/lib/services/daily-logs";
import { sendMentorMessage } from "@/lib/services/mentor";
import { getActivePlans } from "@/lib/services/plans";
import {
  attachProposalTelegramMessageId,
  resolvePlanProposal,
} from "@/lib/services/proposals";
import {
  answerCallbackQuery,
  downloadTelegramFile,
  editMessageReplyMarkup,
  sendTelegramMessage,
  type TelegramUpdate,
} from "./api";
import {
  buildProposalKeyboard,
  formatDailyDigestMessage,
  formatFullDietMessage,
  formatTodayTrainingMessage,
} from "./formatters";

const CHECKIN_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours

interface CheckinFlowPayload {
  weightKg?: number;
  photoFileIds?: string[];
}

async function setBotState(
  memberId: string,
  state: string,
  payload: CheckinFlowPayload = {},
  expiresAt: Date | null = null
) {
  const [existing] = await db
    .select({ id: telegramBotStates.id })
    .from(telegramBotStates)
    .where(eq(telegramBotStates.memberId, memberId))
    .limit(1);

  if (existing) {
    await db
      .update(telegramBotStates)
      .set({
        state,
        payload: payload as unknown as Record<string, unknown>,
        expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(telegramBotStates.memberId, memberId));
    return;
  }

  await db.insert(telegramBotStates).values({
    id: crypto.randomUUID(),
    memberId,
    state,
    payload: payload as unknown as Record<string, unknown>,
    expiresAt,
  });
}

async function getActiveBotState(memberId: string) {
  const [row] = await db
    .select()
    .from(telegramBotStates)
    .where(eq(telegramBotStates.memberId, memberId))
    .limit(1);

  if (!row || row.state === "idle") return null;
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) {
    await setBotState(memberId, "idle", {}, null);
    return null;
  }
  return {
    state: row.state,
    payload: (row.payload as unknown as CheckinFlowPayload) ?? {},
  };
}

async function findMemberByChatId(chatId: string) {
  const [member] = await db
    .select()
    .from(members)
    .where(eq(members.telegramChatId, chatId))
    .limit(1);
  return member ?? null;
}

async function handleStartCommand(chatId: string, token: string) {
  if (!token) {
    await sendTelegramMessage({
      chatId,
      text: "Para vincular sua conta, abra o My Healthy Mentor na web, vá em Perfil e toque em \"Conectar Telegram\".",
    });
    return;
  }

  const now = new Date();
  const [linkRow] = await db
    .select()
    .from(telegramLinkTokens)
    .where(
      and(
        eq(telegramLinkTokens.token, token),
        isNull(telegramLinkTokens.usedAt),
        gt(telegramLinkTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!linkRow) {
    await sendTelegramMessage({
      chatId,
      text: "Este link de vinculação expirou ou já foi usado. Gere um novo link em Perfil no app.",
    });
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(members)
      .set({ telegramChatId: chatId, updatedAt: now })
      .where(eq(members.id, linkRow.memberId));

    await tx
      .update(telegramLinkTokens)
      .set({ usedAt: now })
      .where(eq(telegramLinkTokens.id, linkRow.id));
  });

  await sendTelegramMessage({
    chatId,
    text: "Conta vinculada com sucesso! Comandos rápidos:\n/hoje — resumo do dia\n/dieta — plano alimentar completo\n/treino — treino de hoje\n/peso 80,5 — registrar peso rápido\n/checkin — iniciar check-in semanal guiado\n/cancelar — sair de um fluxo ativo",
  });
}

async function finalizeCheckinFlow(params: {
  memberId: string;
  chatId: string;
  todayDate: string;
  payload: CheckinFlowPayload;
  notes: string | null;
}) {
  const weightKg = params.payload.weightKg;
  if (!weightKg) {
    await setBotState(params.memberId, "idle", {}, null);
    return;
  }

  const photoIds = (params.payload.photoFileIds ?? []).slice(0, 3);
  const downloadedPhotos: Array<{ bytes: Uint8Array; angleLabel: string | null }> =
    [];
  const angleLabels = ["Frente", "Lado", "Costas"];

  for (let i = 0; i < photoIds.length; i++) {
    try {
      const bytes = await downloadTelegramFile(photoIds[i]);
      downloadedPhotos.push({ bytes, angleLabel: angleLabels[i] ?? null });
    } catch (error) {
      console.warn("[telegram/checkin] Failed to download photo:", error);
    }
  }

  await setBotState(params.memberId, "idle", {}, null);

  const result = await createWeeklyCheckin({
    memberId: params.memberId,
    checkinDate: params.todayDate,
    fastingWeightKg: weightKg,
    notes: params.notes,
    photos: downloadedPhotos,
  });

  const lines = [
    `Check-in semanal salvo! (${weightKg.toFixed(1).replace(".", ",")} kg${
      downloadedPhotos.length > 0
        ? ` • ${downloadedPhotos.length} foto(s) salvas localmente`
        : ""
    })`,
  ];

  if (result.checkin.aiReviewPtBr) {
    lines.push("", "ANÁLISE DO MENTOR:", result.checkin.aiReviewPtBr);
  }
  if (result.proposalCreated) {
    lines.push(
      "",
      "Uma nova Proposta de Ajuste foi criada no app (aba Planos) para sua aprovação."
    );
  }

  await sendTelegramMessage({
    chatId: params.chatId,
    text: lines.join("\n"),
  });
}

async function handleCheckinState(params: {
  memberId: string;
  chatId: string;
  todayDate: string;
  state: string;
  payload: CheckinFlowPayload;
  content: string;
  photoFileId: string | null;
}) {
  const lower = params.content.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + CHECKIN_TIMEOUT_MS);

  if (params.state === "awaiting_weight") {
    const parsed = Number(lower.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < 25 || parsed > 350) {
      await sendTelegramMessage({
        chatId: params.chatId,
        text: "Por favor, envie apenas o peso em jejum em kg (ex: 80,5) ou /cancelar.",
      });
      return;
    }
    await setBotState(
      params.memberId,
      "awaiting_photos",
      { weightKg: parsed, photoFileIds: [] },
      expiresAt
    );
    await sendTelegramMessage({
      chatId: params.chatId,
      text: "Peso anotado! Agora envie de 1 a 3 fotos de evolução (elas ficam salvas 100% no seu servidor, nunca enviadas para IA externa).\nQuando terminar, digite \"pronto\" ou \"pular\".",
    });
    return;
  }

  if (params.state === "awaiting_photos") {
    const existingIds = params.payload.photoFileIds ?? [];
    if (params.photoFileId) {
      const nextIds = [...existingIds, params.photoFileId].slice(0, 3);
      if (nextIds.length >= 3) {
        await setBotState(
          params.memberId,
          "awaiting_notes",
          { ...params.payload, photoFileIds: nextIds },
          expiresAt
        );
        await sendTelegramMessage({
          chatId: params.chatId,
          text: "3 fotos recebidas! Quer deixar alguma nota sobre a semana (energia, sono, fome, cintura)? Ou digite \"pular\".",
        });
      } else {
        await setBotState(
          params.memberId,
          "awaiting_photos",
          { ...params.payload, photoFileIds: nextIds },
          expiresAt
        );
        await sendTelegramMessage({
          chatId: params.chatId,
          text: `Foto ${nextIds.length}/3 recebida! Envie mais ou digite "pronto".`,
        });
      }
      return;
    }

    if (lower === "pronto" || lower === "pular" || lower === "ok") {
      await setBotState(
        params.memberId,
        "awaiting_notes",
        params.payload,
        expiresAt
      );
      await sendTelegramMessage({
        chatId: params.chatId,
        text: "Perfeito! Alguma nota sobre a semana (energia, sono, fome, cintura)? Ou digite \"pular\".",
      });
      return;
    }

    await sendTelegramMessage({
      chatId: params.chatId,
      text: "Envie uma foto, digite \"pronto\" para avançar ou /cancelar.",
    });
    return;
  }

  if (params.state === "awaiting_notes") {
    const notes =
      lower === "pular" || lower === "nao" || lower === "não"
        ? null
        : params.content.trim();
    await finalizeCheckinFlow({
      memberId: params.memberId,
      chatId: params.chatId,
      todayDate: params.todayDate,
      payload: params.payload,
      notes,
    });
  }
}

async function handleCallbackQuery(
  query: NonNullable<TelegramUpdate["callback_query"]>
) {
  const chatId = query.message?.chat.id ? String(query.message.chat.id) : null;
  const messageId = query.message?.message_id;
  const data = query.data ?? "";
  if (!chatId || !data) {
    await answerCallbackQuery(query.id);
    return;
  }

  const member = await findMemberByChatId(chatId);
  if (!member) {
    await answerCallbackQuery(query.id, "Conta não vinculada.");
    return;
  }

  const parts = data.split(":");
  if (parts[0] === "adh" && parts.length === 4) {
    const [, kind, value, dateStr] = parts;
    if (kind === "d") {
      await updateDailyLog(member.id, dateStr, {
        dietAdherence: value as DietAdherence,
      });
      await answerCallbackQuery(query.id, "Adesão da dieta registrada!");
    } else if (kind === "t") {
      await updateDailyLog(member.id, dateStr, {
        trainingAdherence: value as TrainingAdherence,
      });
      await answerCallbackQuery(query.id, "Adesão do treino registrada!");
    }
    return;
  }

  if (parts[0] === "prop" && parts.length === 3) {
    const [, action, proposalId] = parts;
    try {
      await resolvePlanProposal(
        member.id,
        proposalId,
        action === "approve" ? "approve" : "reject"
      );
      if (messageId) {
        await editMessageReplyMarkup({ chatId, messageId });
      }
      await answerCallbackQuery(
        query.id,
        action === "approve" ? "Ajuste aprovado!" : "Proposta rejeitada."
      );
      await sendTelegramMessage({
        chatId,
        text:
          action === "approve"
            ? "Proposta aprovada! Seu novo plano já está ativo e a versão anterior foi arquivada."
            : "Proposta rejeitada. Seu plano atual permanece inalterado.",
      });
    } catch (error) {
      await answerCallbackQuery(
        query.id,
        error instanceof Error ? error.message : "Erro ao processar proposta."
      );
    }
    return;
  }

  await answerCallbackQuery(query.id);
}

export async function handleTelegramUpdate(update: TelegramUpdate) {
  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query);
    return;
  }

  const message = update.message;
  if (!message) return;

  const chatId = String(message.chat.id);
  const rawText = message.text?.trim() ?? "";

  if (rawText.startsWith("/start")) {
    const token = rawText.split(/\s+/)[1] ?? "";
    await handleStartCommand(chatId, token);
    return;
  }

  const member = await findMemberByChatId(chatId);
  if (!member) {
    await sendTelegramMessage({
      chatId,
      text: "Conta ainda não vinculada. Abra o My Healthy Mentor na web, vá em Perfil e gere seu link de conexão.",
    });
    return;
  }

  const todayDate = getTodayDateString(member.timezone);
  const todayWeekday = getWeekdayKey(new Date());

  if (rawText === "/cancelar") {
    await setBotState(member.id, "idle", {}, null);
    await sendTelegramMessage({
      chatId,
      text: "Fluxo cancelado. Pode continuar conversando normalmente!",
    });
    return;
  }

  const largestPhoto =
    message.photo && message.photo.length > 0
      ? message.photo[message.photo.length - 1]
      : null;

  // Check active multi-step flow (Weekly Check-in)
  const activeState = await getActiveBotState(member.id);
  if (activeState) {
    await handleCheckinState({
      memberId: member.id,
      chatId,
      todayDate,
      state: activeState.state,
      payload: activeState.payload,
      content: rawText,
      photoFileId: largestPhoto?.file_id ?? null,
    });
    return;
  }

  // Voice note / audio transcription
  let content = rawText;
  const audioFileId = message.voice?.file_id ?? message.audio?.file_id;
  if (!content && audioFileId) {
    try {
      const bytes = await downloadTelegramFile(audioFileId);
      const mimeType =
        message.voice?.mime_type ?? message.audio?.mime_type ?? "audio/ogg";
      content = await transcribeAudioNote({ audioBytes: bytes, mimeType });
    } catch (error) {
      await sendTelegramMessage({
        chatId,
        text:
          error instanceof Error
            ? error.message
            : "Não consegui transcrever seu áudio. Tente enviar em texto.",
      });
      return;
    }
  }

  if (!content) return;

  if (content === "/checkin") {
    await setBotState(
      member.id,
      "awaiting_weight",
      {},
      new Date(Date.now() + CHECKIN_TIMEOUT_MS)
    );
    await sendTelegramMessage({
      chatId,
      text: "Vamos fazer seu Check-in Semanal!\nQual foi seu peso em jejum hoje (em kg, ex: 80,5)?\n(Digite /cancelar a qualquer momento para sair.)",
    });
    return;
  }

  if (content === "/hoje") {
    const [plans, todayLog] = await Promise.all([
      getActivePlans(member.id),
      getDailyLog(member.id, todayDate),
    ]);
    await sendTelegramMessage({
      chatId,
      text: formatDailyDigestMessage({
        memberName: member.name,
        weekday: todayWeekday,
        diet: plans.diet,
        training: plans.training,
        todayLog,
      }),
    });
    return;
  }

  if (content === "/dieta") {
    const plans = await getActivePlans(member.id);
    await sendTelegramMessage({
      chatId,
      text: formatFullDietMessage(plans.diet),
    });
    return;
  }

  if (content === "/treino") {
    const [plans, todayLog] = await Promise.all([
      getActivePlans(member.id),
      getDailyLog(member.id, todayDate),
    ]);
    await sendTelegramMessage({
      chatId,
      text: formatTodayTrainingMessage({
        weekday: todayWeekday,
        training: plans.training,
        todayLog,
      }),
    });
    return;
  }

  if (content.startsWith("/peso")) {
    const weightRaw = content.replace("/peso", "").trim().replace(",", ".");
    const weight = Number(weightRaw);
    if (!Number.isFinite(weight) || weight < 25 || weight > 350) {
      await sendTelegramMessage({
        chatId,
        text: "Informe o peso assim: /peso 80,5",
      });
      return;
    }
    await db.insert(weeklyCheckins).values({
      id: crypto.randomUUID(),
      memberId: member.id,
      checkinDate: todayDate,
      fastingWeightKg: weight.toFixed(2),
      notes: "Peso rápido via Telegram (/peso)",
    });
    await sendTelegramMessage({
      chatId,
      text: `Peso registrado: ${weight.toFixed(1).replace(".", ",")} kg (${todayDate}).`,
    });
    return;
  }

  // Ad-hoc Mentor Turn
  try {
    const result = await sendMentorMessage({
      memberId: member.id,
      channel: "telegram",
      content,
    });

    await sendTelegramMessage({
      chatId,
      text: result.assistantMessage.content,
    });

    if (result.proposal) {
      const sent = await sendTelegramMessage({
        chatId,
        text: `PROPOSTA DE AJUSTE (${
          result.proposal.planType === "diet" ? "Dieta" : "Treino"
        }):\n${result.proposal.summaryPtBr}`,
        replyMarkup: buildProposalKeyboard(result.proposal.id),
      });
      if (sent?.message_id) {
        await attachProposalTelegramMessageId(
          member.id,
          result.proposal.id,
          String(sent.message_id)
        );
      }
    }
  } catch (error) {
    console.error("[telegram] Mentor reply error:", error);
    await sendTelegramMessage({
      chatId,
      text:
        error instanceof Error
          ? error.message
          : "Erro ao consultar o Mentor agora. Tente novamente em instantes.",
    });
  }
}
