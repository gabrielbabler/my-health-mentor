import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { activatePlan } from "@/lib/services/plans";

const activateSchema = z.object({
  planType: z.enum(["diet", "training"]),
  planId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(
      request,
      activateSchema,
      "Parâmetros inválidos."
    );
    if (!body.ok) return body.response;

    try {
      const plan = await activatePlan(
        member.id,
        body.data.planType,
        body.data.planId
      );
      return NextResponse.json({ plan });
    } catch (error) {
      return handleRouteError(error, "Erro ao ativar plano.");
    }
  });
}
