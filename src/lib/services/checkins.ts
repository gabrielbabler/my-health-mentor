import crypto from "crypto";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { progressPhotos, weeklyCheckins } from "@/db/schema";
import { AiUnavailableError, generateStructuredJson } from "@/lib/ai/client";
import { assembleMentorContext } from "@/lib/ai/context";
import {
  dietPlanPayloadSchema,
  trainingPlanPayloadSchema,
} from "@/lib/domain/plans";
import { getRecentDailyLogs } from "./daily-logs";
import { sanitizeAndSaveProgressPhoto } from "./photos";
import { createPlanProposal } from "./proposals";

export interface ProgressPhotoDTO {
  id: string;
  checkinId: string;
  angleLabel: string | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  url: string;
  createdAt: string;
}

export interface WeeklyCheckinDTO {
  id: string;
  checkinDate: string;
  fastingWeightKg: number;
  waistCm: number | null;
  notes: string | null;
  aiReviewPtBr: string | null;
  photos: ProgressPhotoDTO[];
  createdAt: string;
}

export interface WeightTrendsSummary {
  latestWeightKg: number | null;
  previousDeltaKg: number | null;
  fourWeekAvgKg: number | null;
  baselineDeltaKg: number | null;
}

/**
 * Clean adapter boundary (ADR-0002): in v1 no progress photo bytes or URLs
 * are sent to external cloud vision APIs. Future self-hosted/zero-retention
 * vision analyzers can implement this interface.
 */
export interface ProgressPhotoAnalyzer {
  analyze?(photos: ProgressPhotoDTO[]): Promise<string | null>;
}

const weeklyReviewResponseSchema = z.object({
  reviewPtBr: z.string().min(1),
  proposal: z
    .object({
      planType: z.enum(["diet", "training"]),
      summaryPtBr: z.string().min(1),
      proposedPayload: z.record(z.unknown()),
    })
    .nullable()
    .optional(),
});

export function computeWeightTrends(
  checkinsDesc: Array<{ fastingWeightKg: number }>
): WeightTrendsSummary {
  if (checkinsDesc.length === 0) {
    return {
      latestWeightKg: null,
      previousDeltaKg: null,
      fourWeekAvgKg: null,
      baselineDeltaKg: null,
    };
  }

  const latest = checkinsDesc[0].fastingWeightKg;
  const previous = checkinsDesc[1]?.fastingWeightKg ?? null;
  const baseline = checkinsDesc[checkinsDesc.length - 1].fastingWeightKg;
  const window4 = checkinsDesc.slice(0, 4);
  const avg4 =
    window4.reduce((sum, item) => sum + item.fastingWeightKg, 0) /
    window4.length;

  return {
    latestWeightKg: Number(latest.toFixed(1)),
    previousDeltaKg:
      previous !== null ? Number((latest - previous).toFixed(1)) : null,
    fourWeekAvgKg: Number(avg4.toFixed(1)),
    baselineDeltaKg:
      checkinsDesc.length > 1 ? Number((latest - baseline).toFixed(1)) : null,
  };
}

export async function listWeeklyCheckins(memberId: string): Promise<{
  checkins: WeeklyCheckinDTO[];
  trends: WeightTrendsSummary;
}> {
  const [checkinRows, photoRows] = await Promise.all([
    db
      .select()
      .from(weeklyCheckins)
      .where(eq(weeklyCheckins.memberId, memberId))
      .orderBy(desc(weeklyCheckins.checkinDate), desc(weeklyCheckins.createdAt)),
    db
      .select()
      .from(progressPhotos)
      .where(eq(progressPhotos.memberId, memberId)),
  ]);

  const photosByCheckin = new Map<string, ProgressPhotoDTO[]>();
  for (const p of photoRows) {
    const list = photosByCheckin.get(p.checkinId) ?? [];
    list.push({
      id: p.id,
      checkinId: p.checkinId,
      angleLabel: p.angleLabel,
      width: p.width,
      height: p.height,
      sizeBytes: p.sizeBytes,
      url: `/api/photos/${p.id}`,
      createdAt: p.createdAt.toISOString(),
    });
    photosByCheckin.set(p.checkinId, list);
  }

  const checkins: WeeklyCheckinDTO[] = checkinRows.map((row) => ({
    id: row.id,
    checkinDate: row.checkinDate,
    fastingWeightKg: Number(row.fastingWeightKg),
    waistCm: row.waistCm !== null ? Number(row.waistCm) : null,
    notes: row.notes,
    aiReviewPtBr: row.aiReviewPtBr,
    photos: photosByCheckin.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    checkins,
    trends: computeWeightTrends(checkins),
  };
}

/**
 * Creates a Weekly Check-in, sanitizes up to 3 Progress Photos locally,
 * and generates a TEXT-ONLY AI weekly review (photos NEVER leave the VPS).
 */
export async function createWeeklyCheckin(params: {
  memberId: string;
  checkinDate: string;
  fastingWeightKg: number;
  waistCm?: number | null;
  notes?: string | null;
  photos?: Array<{ bytes: Buffer | Uint8Array; angleLabel?: string | null }>;
  photoAnalyzer?: ProgressPhotoAnalyzer;
}): Promise<{
  checkin: WeeklyCheckinDTO;
  proposalCreated: boolean;
}> {
  const checkinId = crypto.randomUUID();
  const [inserted] = await db
    .insert(weeklyCheckins)
    .values({
      id: checkinId,
      memberId: params.memberId,
      checkinDate: params.checkinDate,
      fastingWeightKg: params.fastingWeightKg.toFixed(2),
      waistCm:
        params.waistCm != null ? params.waistCm.toFixed(1) : null,
      notes: params.notes?.trim() || null,
    })
    .returning();

  const savedPhotos: ProgressPhotoDTO[] = [];
  for (const photo of (params.photos ?? []).slice(0, 3)) {
    const saved = await sanitizeAndSaveProgressPhoto({
      memberId: params.memberId,
      checkinId,
      inputBytes: photo.bytes,
      angleLabel: photo.angleLabel,
    });
    savedPhotos.push(saved);
  }

  // Optional future pluggable analyzer boundary (unused in v1)
  const visionNotes = params.photoAnalyzer?.analyze
    ? await params.photoAnalyzer.analyze(savedPhotos)
    : null;

  let aiReviewPtBr: string | null = null;
  let proposalCreated = false;

  try {
    const [{ checkins, trends }, recentLogs, context] = await Promise.all([
      listWeeklyCheckins(params.memberId),
      getRecentDailyLogs(params.memberId, 7),
      assembleMentorContext(params.memberId),
    ]);

    const adherenceSummary = recentLogs
      .map(
        (l) =>
          `${l.date}: dieta=${l.dietAdherence ?? "-"}, treino=${
            l.trainingAdherence ?? "-"
          }`
      )
      .join(" | ");

    const { data } = await generateStructuredJson({
      slot: "chat",
      temperature: 0.35,
      system: context.systemPrompt,
      prompt: `Analise o Check-in Semanal abaixo em português do Brasil (pt-BR).
(Nota: as fotos de evolução permanecem 100% locais e privadas — analise apenas os dados textuais e tendências de peso.)

- Data: ${params.checkinDate}
- Peso em jejum atual: ${params.fastingWeightKg.toFixed(1)} kg
- Delta vs check-in anterior: ${
        trends.previousDeltaKg !== null ? `${trends.previousDeltaKg} kg` : "primeiro registro"
      }
- Média das últimas 4 semanas: ${trends.fourWeekAvgKg ?? params.fastingWeightKg} kg
- Delta desde o início (${checkins.length} check-ins): ${
        trends.baselineDeltaKg !== null ? `${trends.baselineDeltaKg} kg` : "N/A"
      }
- Cintura: ${params.waistCm != null ? `${params.waistCm} cm` : "não informada"}
- Notas do membro: ${params.notes?.trim() || "nenhuma"}
- Adesão recente (7 dias): ${adherenceSummary || "sem registros"}
${visionNotes ? `- Observações visuais (adapter): ${visionNotes}` : ""}

Retorne EXATAMENTE um JSON:
{
  "reviewPtBr": "feedback direto e prático em pt-BR (3-6 frases) analisando a tendência de peso, adesão e próximo passo da semana",
  "proposal": {
    "planType": "diet" | "training",
    "summaryPtBr": "resumo curto antes -> depois",
    "proposedPayload": { ...plano completo... }
  } | null
}
Só preencha "proposal" se houver motivo claro de ajuste (ex: platô de 3+ semanas).`,
      schema: weeklyReviewResponseSchema,
    });

    aiReviewPtBr = data.reviewPtBr.trim();

    await db
      .update(weeklyCheckins)
      .set({ aiReviewPtBr })
      .where(eq(weeklyCheckins.id, checkinId));

    if (data.proposal) {
      const p = data.proposal;
      const valid =
        p.planType === "diet"
          ? dietPlanPayloadSchema.safeParse(p.proposedPayload).success
          : trainingPlanPayloadSchema.safeParse(p.proposedPayload).success;

      if (valid) {
        await createPlanProposal({
          memberId: params.memberId,
          planType: p.planType,
          basePlanId:
            p.planType === "diet"
              ? (context.activePlans.diet?.id ?? null)
              : (context.activePlans.training?.id ?? null),
          proposedPayload: p.proposedPayload,
          summaryPtBr: p.summaryPtBr,
        });
        proposalCreated = true;
      }
    }
  } catch (error) {
    if (!(error instanceof AiUnavailableError)) {
      console.warn("[checkins] AI weekly review skipped:", error);
    }
  }

  return {
    checkin: {
      id: inserted.id,
      checkinDate: inserted.checkinDate,
      fastingWeightKg: Number(inserted.fastingWeightKg),
      waistCm: inserted.waistCm !== null ? Number(inserted.waistCm) : null,
      notes: inserted.notes,
      aiReviewPtBr,
      photos: savedPhotos,
      createdAt: inserted.createdAt.toISOString(),
    },
    proposalCreated,
  };
}
