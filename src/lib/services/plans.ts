import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { dietPlans, trainingPlans } from "@/db/schema";
import { AiUnavailableError, generateStructuredJson } from "@/lib/ai/client";
import {
  buildGeneratePlansPrompt,
  buildTextImportPrompt,
  PLAN_GENERATION_SYSTEM_PROMPT,
  TEXT_IMPORT_SYSTEM_PROMPT,
} from "@/lib/ai/prompts/plans";
import { ServiceError } from "@/lib/api";
import {
  generatedPlansResultSchema,
  parsedImportResultSchema,
  type DietPlanPayload,
  type TrainingPlanPayload,
} from "@/lib/domain/plans";
import { getHealthProfile } from "./health-profile";

export type PlanType = "diet" | "training";
export type PlanSource = "ai_generated" | "text_import" | "manual" | "proposal";

export interface DietPlanDTO {
  id: string;
  version: number;
  status: "draft" | "active" | "archived";
  title: string;
  dailyTargets: DietPlanPayload["dailyTargets"];
  meals: DietPlanPayload["meals"];
  source: PlanSource;
  activatedAt: string | null;
  createdAt: string;
}

export interface TrainingPlanDTO {
  id: string;
  version: number;
  status: "draft" | "active" | "archived";
  title: string;
  weeklySplit: TrainingPlanPayload["weeklySplit"];
  source: PlanSource;
  activatedAt: string | null;
  createdAt: string;
}

function serializeDiet(row: typeof dietPlans.$inferSelect): DietPlanDTO {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    title: row.title,
    dailyTargets:
      row.dailyTargets as unknown as DietPlanPayload["dailyTargets"],
    meals: row.meals as unknown as DietPlanPayload["meals"],
    source: row.source,
    activatedAt: row.activatedAt ? row.activatedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeTraining(
  row: typeof trainingPlans.$inferSelect
): TrainingPlanDTO {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    title: row.title,
    weeklySplit:
      row.weeklySplit as unknown as TrainingPlanPayload["weeklySplit"],
    source: row.source,
    activatedAt: row.activatedAt ? row.activatedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function getPlanTable(planType: PlanType) {
  return planType === "diet" ? dietPlans : trainingPlans;
}

async function getNextPlanVersion(
  memberId: string,
  planType: PlanType
): Promise<number> {
  const table = getPlanTable(planType);
  const [latest] = await db
    .select({ version: table.version })
    .from(table)
    .where(eq(table.memberId, memberId))
    .orderBy(desc(table.version))
    .limit(1);

  return (latest?.version ?? 0) + 1;
}

export async function getMemberPlans(memberId: string) {
  const [diets, trainings] = await Promise.all([
    db
      .select()
      .from(dietPlans)
      .where(eq(dietPlans.memberId, memberId))
      .orderBy(desc(dietPlans.createdAt)),
    db
      .select()
      .from(trainingPlans)
      .where(eq(trainingPlans.memberId, memberId))
      .orderBy(desc(trainingPlans.createdAt)),
  ]);

  const dietList = diets.map(serializeDiet);
  const trainingList = trainings.map(serializeTraining);

  return {
    diet: {
      active: dietList.find((p) => p.status === "active") ?? null,
      drafts: dietList.filter((p) => p.status === "draft"),
      archived: dietList.filter((p) => p.status === "archived"),
    },
    training: {
      active: trainingList.find((p) => p.status === "active") ?? null,
      drafts: trainingList.filter((p) => p.status === "draft"),
      archived: trainingList.filter((p) => p.status === "archived"),
    },
  };
}

export async function getActivePlans(memberId: string) {
  const [[diet], [training]] = await Promise.all([
    db
      .select()
      .from(dietPlans)
      .where(and(eq(dietPlans.memberId, memberId), eq(dietPlans.status, "active")))
      .limit(1),
    db
      .select()
      .from(trainingPlans)
      .where(
        and(
          eq(trainingPlans.memberId, memberId),
          eq(trainingPlans.status, "active")
        )
      )
      .limit(1),
  ]);

  return {
    diet: diet ? serializeDiet(diet) : null,
    training: training ? serializeTraining(training) : null,
  };
}

export async function createDietPlanDraft(
  memberId: string,
  payload: DietPlanPayload,
  source: PlanSource = "manual"
): Promise<DietPlanDTO> {
  const version = await getNextPlanVersion(memberId, "diet");
  const [created] = await db
    .insert(dietPlans)
    .values({
      id: crypto.randomUUID(),
      memberId,
      version,
      status: "draft",
      title: payload.title,
      dailyTargets: payload.dailyTargets,
      meals: payload.meals,
      source,
    })
    .returning();

  return serializeDiet(created);
}

export async function updateDietPlan(
  memberId: string,
  planId: string,
  payload: DietPlanPayload
): Promise<DietPlanDTO> {
  const [existing] = await db
    .select({ id: dietPlans.id, status: dietPlans.status })
    .from(dietPlans)
    .where(and(eq(dietPlans.id, planId), eq(dietPlans.memberId, memberId)))
    .limit(1);

  if (!existing) {
    throw new ServiceError(404, "Plano alimentar não encontrado.");
  }
  if (existing.status === "archived") {
    throw new ServiceError(400, "Versões arquivadas são somente leitura.");
  }

  const [updated] = await db
    .update(dietPlans)
    .set({
      title: payload.title,
      dailyTargets: payload.dailyTargets,
      meals: payload.meals,
    })
    .where(and(eq(dietPlans.id, planId), eq(dietPlans.memberId, memberId)))
    .returning();

  return serializeDiet(updated);
}

export async function createTrainingPlanDraft(
  memberId: string,
  payload: TrainingPlanPayload,
  source: PlanSource = "manual"
): Promise<TrainingPlanDTO> {
  const version = await getNextPlanVersion(memberId, "training");
  const [created] = await db
    .insert(trainingPlans)
    .values({
      id: crypto.randomUUID(),
      memberId,
      version,
      status: "draft",
      title: payload.title,
      weeklySplit: payload.weeklySplit,
      source,
    })
    .returning();

  return serializeTraining(created);
}

export async function updateTrainingPlan(
  memberId: string,
  planId: string,
  payload: TrainingPlanPayload
): Promise<TrainingPlanDTO> {
  const [existing] = await db
    .select({ id: trainingPlans.id, status: trainingPlans.status })
    .from(trainingPlans)
    .where(
      and(eq(trainingPlans.id, planId), eq(trainingPlans.memberId, memberId))
    )
    .limit(1);

  if (!existing) {
    throw new ServiceError(404, "Plano de treino não encontrado.");
  }
  if (existing.status === "archived") {
    throw new ServiceError(400, "Versões arquivadas são somente leitura.");
  }

  const [updated] = await db
    .update(trainingPlans)
    .set({
      title: payload.title,
      weeklySplit: payload.weeklySplit,
    })
    .where(
      and(eq(trainingPlans.id, planId), eq(trainingPlans.memberId, memberId))
    )
    .returning();

  return serializeTraining(updated);
}

/**
 * Atomically archives the currently active plan for this member (as a read-only
 * Plan Version) and activates the specified target plan.
 * Shared by both Web API routes and Telegram Plan Proposal approvals.
 */
export async function activatePlan(
  memberId: string,
  planType: PlanType,
  planId: string
): Promise<DietPlanDTO | TrainingPlanDTO> {
  const table = getPlanTable(planType);
  const notFoundMessage =
    planType === "diet"
      ? "Rascunho de dieta não encontrado."
      : "Rascunho de treino não encontrado.";

  const activated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(table)
      .where(and(eq(table.id, planId), eq(table.memberId, memberId)))
      .limit(1);

    if (!target) {
      return null;
    }

    await tx
      .update(table)
      .set({ status: "archived" })
      .where(and(eq(table.memberId, memberId), eq(table.status, "active")));

    const [updated] = await tx
      .update(table)
      .set({ status: "active", activatedAt: new Date() })
      .where(and(eq(table.id, target.id), eq(table.memberId, memberId)))
      .returning();

    return updated;
  });

  if (!activated) {
    throw new ServiceError(404, notFoundMessage);
  }

  return planType === "diet"
    ? serializeDiet(activated as typeof dietPlans.$inferSelect)
    : serializeTraining(activated as typeof trainingPlans.$inferSelect);
}

export async function generatePlanDraftsFromProfile(memberId: string) {
  const profile = await getHealthProfile(memberId);
  if (!profile) {
    throw new ServiceError(
      400,
      "Preencha seu Perfil de Saúde em Perfil antes de gerar um plano com IA."
    );
  }

  try {
    const { data, provider, modelId } = await generateStructuredJson({
      slot: "structured",
      system: PLAN_GENERATION_SYSTEM_PROMPT,
      prompt: buildGeneratePlansPrompt(profile),
      schema: generatedPlansResultSchema,
      temperature: 0.4,
    });

    const [dietDraft, trainingDraft] = await Promise.all([
      createDietPlanDraft(memberId, data.dietPlan, "ai_generated"),
      createTrainingPlanDraft(memberId, data.trainingPlan, "ai_generated"),
    ]);

    return {
      dietDraft,
      trainingDraft,
      rationalePtBr: data.rationalePtBr,
      provider,
      modelId,
    };
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      throw new ServiceError(503, error.message);
    }
    throw error;
  }
}

export async function importPlanDraftsFromText(
  memberId: string,
  rawText: string
) {
  try {
    const { data, provider, modelId } = await generateStructuredJson({
      slot: "structured",
      system: TEXT_IMPORT_SYSTEM_PROMPT,
      prompt: buildTextImportPrompt(rawText),
      schema: parsedImportResultSchema,
      temperature: 0.1,
    });

    if (!data.dietPlan && !data.trainingPlan) {
      throw new ServiceError(
        422,
        "Não foi possível identificar uma dieta ou treino estruturado nesse texto. Tente incluir mais detalhes."
      );
    }

    const [dietDraft, trainingDraft] = await Promise.all([
      data.dietPlan
        ? createDietPlanDraft(memberId, data.dietPlan, "text_import")
        : Promise.resolve(null),
      data.trainingPlan
        ? createTrainingPlanDraft(memberId, data.trainingPlan, "text_import")
        : Promise.resolve(null),
    ]);

    return {
      dietDraft,
      trainingDraft,
      notesPtBr: data.notesPtBr,
      provider,
      modelId,
    };
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      throw new ServiceError(503, error.message);
    }
    throw error;
  }
}
