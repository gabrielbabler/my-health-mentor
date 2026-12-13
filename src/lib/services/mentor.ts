import crypto from "crypto";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { conversationSummaries, mentorMessages } from "@/db/schema";
import {
  AiUnavailableError,
  generateMentorText,
  generateStructuredJson,
} from "@/lib/ai/client";
import { assembleMentorContext } from "@/lib/ai/context";
import { ServiceError } from "@/lib/api";
import {
  dietPlanPayloadSchema,
  trainingPlanPayloadSchema,
} from "@/lib/domain/plans";
import { appendDailyNote } from "./daily-logs";
import { createPlanProposal, type PlanProposalDTO } from "./proposals";

export interface MentorMessageDTO {
  id: string;
  role: "user" | "assistant";
  channel: "web" | "telegram";
  content: string;
  createdAt: string;
}

const mentorTurnResponseSchema = z.object({
  replyPtBr: z.string().min(1),
  dailyNotePtBr: z.string().nullable().optional(),
  proposal: z
    .object({
      planType: z.enum(["diet", "training"]),
      summaryPtBr: z.string().min(1),
      proposedPayload: z.record(z.unknown()),
    })
    .nullable()
    .optional(),
});

function serializeMessage(
  row: typeof mentorMessages.$inferSelect
): MentorMessageDTO {
  return {
    id: row.id,
    role: row.role,
    channel: row.channel,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getMentorThread(
  memberId: string,
  limit = 60
): Promise<MentorMessageDTO[]> {
  const rows = await db
    .select()
    .from(mentorMessages)
    .where(eq(mentorMessages.memberId, memberId))
    .orderBy(asc(mentorMessages.createdAt));

  return rows.slice(-limit).map(serializeMessage);
}

async function maybeUpdateRollingSummary(memberId: string) {
  const [summaryRow] = await db
    .select()
    .from(conversationSummaries)
    .where(eq(conversationSummaries.memberId, memberId))
    .limit(1);

  const allRows = await db
    .select()
    .from(mentorMessages)
    .where(eq(mentorMessages.memberId, memberId))
    .orderBy(asc(mentorMessages.createdAt));

  // Keep last 14 raw messages unsummarized; summarize when 20+ older messages accumulate
  if (allRows.length < 34) return;

  const cutoffIndex = allRows.length - 14;
  const candidateRows = allRows.slice(0, cutoffIndex);
  const lastCoveredId = candidateRows[candidateRows.length - 1]?.id;
  if (!lastCoveredId || summaryRow?.coveredUntilMessageId === lastCoveredId) {
    return;
  }

  let newMessages = candidateRows;
  if (summaryRow?.coveredUntilMessageId) {
    const idx = candidateRows.findIndex(
      (m) => m.id === summaryRow.coveredUntilMessageId
    );
    if (idx !== -1) {
      newMessages = candidateRows.slice(idx + 1);
    }
  }

  if (newMessages.length < 16) return;

  const transcript = newMessages
    .map((m) => `${m.role === "user" ? "Membro" : "Mentor"}: ${m.content}`)
    .join("\n");

  const { text } = await generateMentorText({
    slot: "chat",
    temperature: 0.2,
    system:
      "Resuma de forma concisa em pt-BR (máximo 12 linhas) os fatos importantes, preferências, dores, aprendizados e decisões desta conversa de coaching de dieta e treino.",
    prompt: `Resumo anterior:\n${summaryRow?.summaryText ?? "Nenhum"}\n\nNovas mensagens:\n${transcript}`,
  });

  if (summaryRow) {
    await db
      .update(conversationSummaries)
      .set({
        summaryText: text.trim(),
        coveredUntilMessageId: lastCoveredId,
        updatedAt: new Date(),
      })
      .where(eq(conversationSummaries.memberId, memberId));
  } else {
    await db.insert(conversationSummaries).values({
      id: crypto.randomUUID(),
      memberId,
      summaryText: text.trim(),
      coveredUntilMessageId: lastCoveredId,
    });
  }
}

export async function sendMentorMessage(params: {
  memberId: string;
  channel: "web" | "telegram";
  content: string;
}): Promise<{
  userMessage: MentorMessageDTO;
  assistantMessage: MentorMessageDTO;
  proposal: PlanProposalDTO | null;
}> {
  const trimmed = params.content.trim();
  if (!trimmed) {
    throw new ServiceError(400, "A mensagem não pode estar vazia.");
  }

  const context = await assembleMentorContext(params.memberId);

  const [userRow] = await db
    .insert(mentorMessages)
    .values({
      id: crypto.randomUUID(),
      memberId: params.memberId,
      role: "user",
      channel: params.channel,
      content: trimmed,
    })
    .returning();

  let parsedReply: z.infer<typeof mentorTurnResponseSchema>;
  try {
    const { data } = await generateStructuredJson({
      slot: "chat",
      temperature: 0.4,
      system: context.systemPrompt,
      prompt: `Nova mensagem do membro (via ${params.channel}):
"${trimmed}"

Responda em JSON exatamente neste formato:
{
  "replyPtBr": "sua resposta prática e direta em pt-BR",
  "dailyNotePtBr": "nota curta para salvar no dia de hoje se houver refeição livre/desvio/adaptação relevante, ou null",
  "proposal": {
    "planType": "diet" | "training",
    "summaryPtBr": "resumo antes -> depois da mudança permanente proposta",
    "proposedPayload": { ...objeto completo do plano proposto seguindo o mesmo formato do plano ativo... }
  } | null
}`,
      schema: mentorTurnResponseSchema,
    });
    parsedReply = data;
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      throw new ServiceError(503, error.message);
    }
    throw error;
  }

  if (parsedReply.dailyNotePtBr?.trim()) {
    await appendDailyNote(
      params.memberId,
      context.todayDate,
      parsedReply.dailyNotePtBr.trim(),
      "mentor"
    );
  }

  let createdProposal: PlanProposalDTO | null = null;
  if (parsedReply.proposal) {
    const p = parsedReply.proposal;
    const isValidPayload =
      p.planType === "diet"
        ? dietPlanPayloadSchema.safeParse(p.proposedPayload).success
        : trainingPlanPayloadSchema.safeParse(p.proposedPayload).success;

    if (isValidPayload) {
      createdProposal = await createPlanProposal({
        memberId: params.memberId,
        planType: p.planType,
        basePlanId:
          p.planType === "diet"
            ? (context.activePlans.diet?.id ?? null)
            : (context.activePlans.training?.id ?? null),
        proposedPayload: p.proposedPayload,
        summaryPtBr: p.summaryPtBr,
      });
    }
  }

  const [assistantRow] = await db
    .insert(mentorMessages)
    .values({
      id: crypto.randomUUID(),
      memberId: params.memberId,
      role: "assistant",
      channel: params.channel,
      content: parsedReply.replyPtBr.trim(),
      metadata: createdProposal ? { proposalId: createdProposal.id } : {},
    })
    .returning();

  // Best-effort async rolling summary check (never fail the chat turn)
  maybeUpdateRollingSummary(params.memberId).catch((err) => {
    console.warn("[mentor] Summary update skipped:", err);
  });

  return {
    userMessage: serializeMessage(userRow),
    assistantMessage: serializeMessage(assistantRow),
    proposal: createdProposal,
  };
}
