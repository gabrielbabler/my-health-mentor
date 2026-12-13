import { NextResponse } from "next/server";
import { handleRouteError, withMember } from "@/lib/api";
import { generatePlanDraftsFromProfile } from "@/lib/services/plans";

export async function POST() {
  return withMember(async (member) => {
    try {
      const result = await generatePlanDraftsFromProfile(member.id);
      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao gerar rascunhos com IA.");
    }
  });
}
