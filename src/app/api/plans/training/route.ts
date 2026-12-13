import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { trainingPlanPayloadSchema } from "@/lib/domain/plans";
import {
  createTrainingPlanDraft,
  updateTrainingPlan,
} from "@/lib/services/plans";

const patchTrainingSchema = trainingPlanPayloadSchema.extend({
  id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(
      request,
      trainingPlanPayloadSchema,
      "Plano de treino inválido."
    );
    if (!body.ok) return body.response;

    try {
      const plan = await createTrainingPlanDraft(
        member.id,
        body.data,
        "manual"
      );
      return NextResponse.json({ plan }, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao criar plano de treino.");
    }
  });
}

export async function PATCH(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, patchTrainingSchema);
    if (!body.ok) return body.response;

    try {
      const { id, ...payload } = body.data;
      const plan = await updateTrainingPlan(member.id, id, payload);
      return NextResponse.json({ plan });
    } catch (error) {
      return handleRouteError(error, "Erro ao atualizar plano de treino.");
    }
  });
}
