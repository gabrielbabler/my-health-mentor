import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { importPlanDraftsFromText } from "@/lib/services/plans";

const importTextSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(20, "Cole um texto com pelo menos 20 caracteres."),
});

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(
      request,
      importTextSchema,
      "Texto inválido."
    );
    if (!body.ok) return body.response;

    try {
      const result = await importPlanDraftsFromText(
        member.id,
        body.data.rawText
      );
      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao importar texto com IA.");
    }
  });
}
