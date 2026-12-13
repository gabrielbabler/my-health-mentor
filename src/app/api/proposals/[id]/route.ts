import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { resolvePlanProposal } from "@/lib/services/proposals";

const resolveSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, resolveSchema);
    if (!body.ok) return body.response;

    const { id } = await context.params;
    try {
      const result = await resolvePlanProposal(
        member.id,
        id,
        body.data.action
      );
      return NextResponse.json(result);
    } catch (error) {
      return handleRouteError(error, "Erro ao processar proposta.");
    }
  });
}
