import { NextRequest, NextResponse } from "next/server";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { healthProfileSchema } from "@/lib/domain/health-profile";
import {
  getHealthProfile,
  upsertHealthProfile,
} from "@/lib/services/health-profile";

export async function GET() {
  return withMember(async (member) => {
    const profile = await getHealthProfile(member.id);
    return NextResponse.json({ profile });
  });
}

export async function PUT(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(
      request,
      healthProfileSchema,
      "Dados do Perfil de Saúde inválidos."
    );
    if (!body.ok) return body.response;

    try {
      const { profile, created } = await upsertHealthProfile(
        member.id,
        body.data
      );
      return NextResponse.json({ profile }, { status: created ? 201 : 200 });
    } catch (error) {
      return handleRouteError(error, "Erro ao salvar Perfil de Saúde.");
    }
  });
}
