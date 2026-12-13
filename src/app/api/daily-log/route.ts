import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import {
  appendDailyNote,
  getDailyLog,
  getTodayDateString,
  updateDailyLog,
} from "@/lib/services/daily-logs";

const patchDailyLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dietAdherence: z.enum(["on_plan", "adjusted", "off_plan"]).nullable().optional(),
  trainingAdherence: z.enum(["done", "rest", "skipped"]).nullable().optional(),
  workoutOverride: z
    .object({
      weekdayKey: z.enum(["seg", "ter", "qua", "qui", "sex", "sab", "dom"]),
      label: z.string().min(1).max(120),
    })
    .nullable()
    .optional(),
  addNote: z.string().trim().min(1).max(300).optional(),
});

export async function GET() {
  return withMember(async (member) => {
    const dateStr = getTodayDateString(member.timezone);
    const log = await getDailyLog(member.id, dateStr);
    return NextResponse.json({ date: dateStr, log });
  });
}

export async function PATCH(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, patchDailyLogSchema);
    if (!body.ok) return body.response;

    try {
      const dateStr = body.data.date ?? getTodayDateString(member.timezone);
      let log = await updateDailyLog(member.id, dateStr, {
        dietAdherence: body.data.dietAdherence,
        trainingAdherence: body.data.trainingAdherence,
        workoutOverride: body.data.workoutOverride,
      });

      if (body.data.addNote) {
        log = await appendDailyNote(member.id, dateStr, body.data.addNote, "web");
      }

      return NextResponse.json({ log });
    } catch (error) {
      return handleRouteError(error, "Erro ao atualizar registro diário.");
    }
  });
}
