import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyLogs } from "@/db/schema";

export type DietAdherence = "on_plan" | "adjusted" | "off_plan";
export type TrainingAdherence = "done" | "rest" | "skipped";

export interface DailyNoteItem {
  text: string;
  source: "web" | "telegram" | "mentor";
  createdAt: string;
}

export interface WorkoutOverridePayload {
  weekdayKey: string;
  label: string;
}

export interface DailyLogDTO {
  id: string;
  date: string;
  dietAdherence: DietAdherence | null;
  trainingAdherence: TrainingAdherence | null;
  workoutOverride: WorkoutOverridePayload | null;
  dailyNotes: DailyNoteItem[];
  updatedAt: string;
}

export function getTodayDateString(
  timezone = "America/Sao_Paulo",
  now: Date = new Date()
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function serializeDailyLog(row: typeof dailyLogs.$inferSelect): DailyLogDTO {
  return {
    id: row.id,
    date: row.date,
    dietAdherence: row.dietAdherence,
    trainingAdherence: row.trainingAdherence,
    workoutOverride:
      (row.workoutOverride as unknown as WorkoutOverridePayload | null) ?? null,
    dailyNotes:
      (row.dailyNotes as unknown as DailyNoteItem[] | null) ?? [],
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function ensureDailyLogRow(memberId: string, dateStr: string) {
  const [existing] = await db
    .select()
    .from(dailyLogs)
    .where(and(eq(dailyLogs.memberId, memberId), eq(dailyLogs.date, dateStr)))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(dailyLogs)
    .values({
      id: crypto.randomUUID(),
      memberId,
      date: dateStr,
      dailyNotes: [],
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [refetched] = await db
    .select()
    .from(dailyLogs)
    .where(and(eq(dailyLogs.memberId, memberId), eq(dailyLogs.date, dateStr)))
    .limit(1);

  return refetched;
}

export async function getDailyLog(
  memberId: string,
  dateStr: string
): Promise<DailyLogDTO | null> {
  const [row] = await db
    .select()
    .from(dailyLogs)
    .where(and(eq(dailyLogs.memberId, memberId), eq(dailyLogs.date, dateStr)))
    .limit(1);

  return row ? serializeDailyLog(row) : null;
}

export async function getRecentDailyLogs(
  memberId: string,
  limit = 7
): Promise<DailyLogDTO[]> {
  const rows = await db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.memberId, memberId))
    .orderBy(desc(dailyLogs.date))
    .limit(limit);

  return rows.map(serializeDailyLog);
}

export async function updateDailyLog(
  memberId: string,
  dateStr: string,
  patch: {
    dietAdherence?: DietAdherence | null;
    trainingAdherence?: TrainingAdherence | null;
    workoutOverride?: WorkoutOverridePayload | null;
  }
): Promise<DailyLogDTO> {
  const row = await ensureDailyLogRow(memberId, dateStr);
  const [updated] = await db
    .update(dailyLogs)
    .set({
      ...(patch.dietAdherence !== undefined
        ? { dietAdherence: patch.dietAdherence }
        : {}),
      ...(patch.trainingAdherence !== undefined
        ? { trainingAdherence: patch.trainingAdherence }
        : {}),
      ...(patch.workoutOverride !== undefined
        ? {
            workoutOverride:
              patch.workoutOverride as unknown as Record<string, unknown> | null,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(dailyLogs.id, row.id), eq(dailyLogs.memberId, memberId)))
    .returning();

  return serializeDailyLog(updated);
}

export async function appendDailyNote(
  memberId: string,
  dateStr: string,
  text: string,
  source: DailyNoteItem["source"]
): Promise<DailyLogDTO> {
  const row = await ensureDailyLogRow(memberId, dateStr);
  const currentNotes =
    (row.dailyNotes as unknown as DailyNoteItem[] | null) ?? [];

  const nextNotes: DailyNoteItem[] = [
    ...currentNotes,
    {
      text: text.trim(),
      source,
      createdAt: new Date().toISOString(),
    },
  ].slice(-12);

  const [updated] = await db
    .update(dailyLogs)
    .set({
      dailyNotes: nextNotes as unknown as Array<Record<string, unknown>>,
      updatedAt: new Date(),
    })
    .where(and(eq(dailyLogs.id, row.id), eq(dailyLogs.memberId, memberId)))
    .returning();

  return serializeDailyLog(updated);
}
