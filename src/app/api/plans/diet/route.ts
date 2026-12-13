import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { dietPlanPayloadSchema } from "@/lib/domain/plans";
import { createDietPlanDraft, updateDietPlan } from "@/lib/services/plans";

const patchDietSchema = dietPlanPayloadSchema.extend({
  id: z.string().min(1),
});

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(
      request,
      dietPlanPayloadSchema,
      "Plano alimentar inválido."
    );
    if (!body.ok) return body.response;

    try {
      const plan = await createDietPlanDraft(member.id, body.data, "manual");
      return NextResponse.json({ plan }, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao criar plano alimentar.");
    }
  });
}

export async function PATCH(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, patchDietSchema);
    if (!body.ok) return body.response;

    try {
      const { id, ...payload } = body.data;
      const plan = await updateDietPlan(member.id, id, payload);
      return NextResponse.json({ plan });
    } catch (error) {
      return handleRouteError(error, "Erro ao atualizar plano alimentar.");
    }
  });
}
