import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { members } from "@/db/schema";
import { parseJsonBody, withMember } from "@/lib/api";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const updateSettingsSchema = z.object({
  timezone: z.string().min(1).max(64).optional(),
  digestEnabled: z.boolean().optional(),
  digestTime: z.string().regex(timeRegex, "Horário inválido (HH:MM).").optional(),
  eveningCheckinEnabled: z.boolean().optional(),
  eveningCheckinTime: z
    .string()
    .regex(timeRegex, "Horário inválido (HH:MM).")
    .optional(),
  weeklyCheckinEnabled: z.boolean().optional(),
  weeklyCheckinWeekday: z.coerce.number().int().min(0).max(6).optional(),
  weeklyCheckinTime: z
    .string()
    .regex(timeRegex, "Horário inválido (HH:MM).")
    .optional(),
});

export async function PATCH(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, updateSettingsSchema);
    if (!body.ok) return body.response;

    const [updated] = await db
      .update(members)
      .set({
        ...body.data,
        updatedAt: new Date(),
      })
      .where(eq(members.id, member.id))
      .returning({
        timezone: members.timezone,
        digestEnabled: members.digestEnabled,
        digestTime: members.digestTime,
        eveningCheckinEnabled: members.eveningCheckinEnabled,
        eveningCheckinTime: members.eveningCheckinTime,
        weeklyCheckinEnabled: members.weeklyCheckinEnabled,
        weeklyCheckinWeekday: members.weeklyCheckinWeekday,
        weeklyCheckinTime: members.weeklyCheckinTime,
      });

    return NextResponse.json({ settings: updated });
  });
}
