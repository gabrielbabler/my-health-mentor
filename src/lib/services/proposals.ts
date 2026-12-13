import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { planProposals } from "@/db/schema";
import { ServiceError } from "@/lib/api";
import {
  dietPlanPayloadSchema,
  trainingPlanPayloadSchema,
} from "@/lib/domain/plans";
import {
  activatePlan,
  createDietPlanDraft,
  createTrainingPlanDraft,
  type PlanType,
} from "./plans";

export interface PlanProposalDTO {
  id: string;
  planType: PlanType;
  basePlanId: string | null;
  proposedPayload: Record<string, unknown>;
  summaryPtBr: string;
  status: "pending" | "approved" | "rejected";
  telegramMessageId: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

function serializeProposal(
  row: typeof planProposals.$inferSelect
): PlanProposalDTO {
  return {
    id: row.id,
    planType: row.planType,
    basePlanId: row.basePlanId,
    proposedPayload: row.proposedPayload,
    summaryPtBr: row.summaryPtBr,
    status: row.status,
    telegramMessageId: row.telegramMessageId,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}

export async function listPendingProposals(
  memberId: string
): Promise<PlanProposalDTO[]> {
  const rows = await db
    .select()
    .from(planProposals)
    .where(
      and(
        eq(planProposals.memberId, memberId),
        eq(planProposals.status, "pending")
      )
    )
    .orderBy(desc(planProposals.createdAt));

  return rows.map(serializeProposal);
}

export async function createPlanProposal(params: {
  memberId: string;
  planType: PlanType;
  basePlanId: string | null;
  proposedPayload: Record<string, unknown>;
  summaryPtBr: string;
}): Promise<PlanProposalDTO> {
  const [created] = await db
    .insert(planProposals)
    .values({
      id: crypto.randomUUID(),
      memberId: params.memberId,
      planType: params.planType,
      basePlanId: params.basePlanId,
      proposedPayload: params.proposedPayload,
      summaryPtBr: params.summaryPtBr,
      status: "pending",
    })
    .returning();

  return serializeProposal(created);
}

export async function attachProposalTelegramMessageId(
  memberId: string,
  proposalId: string,
  telegramMessageId: string
) {
  await db
    .update(planProposals)
    .set({ telegramMessageId })
    .where(
      and(
        eq(planProposals.id, proposalId),
        eq(planProposals.memberId, memberId)
      )
    );
}

export async function resolvePlanProposal(
  memberId: string,
  proposalId: string,
  action: "approve" | "reject"
): Promise<{ proposal: PlanProposalDTO }> {
  const [existing] = await db
    .select()
    .from(planProposals)
    .where(
      and(
        eq(planProposals.id, proposalId),
        eq(planProposals.memberId, memberId)
      )
    )
    .limit(1);

  if (!existing) {
    throw new ServiceError(404, "Proposta não encontrada.");
  }

  if (existing.status !== "pending") {
    throw new ServiceError(400, "Esta proposta já foi resolvida.");
  }

  if (action === "approve") {
    if (existing.planType === "diet") {
      const parsed = dietPlanPayloadSchema.safeParse(existing.proposedPayload);
      if (!parsed.success) {
        throw new ServiceError(
          422,
          "A proposta de dieta está incompleta para ativação."
        );
      }
      const draft = await createDietPlanDraft(
        memberId,
        parsed.data,
        "proposal"
      );
      await activatePlan(memberId, "diet", draft.id);
    } else {
      const parsed = trainingPlanPayloadSchema.safeParse(
        existing.proposedPayload
      );
      if (!parsed.success) {
        throw new ServiceError(
          422,
          "A proposta de treino está incompleta para ativação."
        );
      }
      const draft = await createTrainingPlanDraft(
        memberId,
        parsed.data,
        "proposal"
      );
      await activatePlan(memberId, "training", draft.id);
    }
  }

  const [updated] = await db
    .update(planProposals)
    .set({
      status: action === "approve" ? "approved" : "rejected",
      resolvedAt: new Date(),
    })
    .where(
      and(
        eq(planProposals.id, proposalId),
        eq(planProposals.memberId, memberId)
      )
    )
    .returning();

  return { proposal: serializeProposal(updated) };
}
