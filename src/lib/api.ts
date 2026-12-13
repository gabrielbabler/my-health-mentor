import { NextResponse } from "next/server";
import { type z } from "zod";
import { getCurrentMember, type AuthenticatedMember } from "./session";

export class ServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export function handleRouteError(error: unknown, fallbackMessage: string) {
  if (error instanceof ServiceError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }
  console.error("[api] Unhandled error:", error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export async function withMember(
  handler: (member: AuthenticatedMember) => Promise<NextResponse>
): Promise<NextResponse> {
  const member = await getCurrentMember();
  if (!member) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  return handler(member);
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  fallbackError = "Dados inválidos."
): Promise<
  | { ok: true; data: T }
  | { ok: false; response: NextResponse }
> {
  const raw = await request.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? fallbackError },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: parsed.data };
}
