import crypto from "crypto";
import { isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { members, scheduledDispatches } from "@/db/schema";
import { getWeekdayKey } from "@/lib/domain/plans";
import { getDailyLog, getTodayDateString } from "@/lib/services/daily-logs";
import { getActivePlans } from "@/lib/services/plans";
import { isTelegramConfigured, sendTelegramMessage } from "./api";
import {
  buildEveningCheckinKeyboard,
  formatDailyDigestMessage,
} from "./formatters";

export function getMemberLocalClock(
  timezone: string,
  now: Date = new Date()
): { hhmm: string; weekdayNumber: number; dateStr: string } {
  const dateStr = getTodayDateString(timezone, now);

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const hour = timeParts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = timeParts.find((p) => p.type === "minute")?.value ?? "00";

  const weekdayShort = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
  })
    .format(now)
    .toLowerCase();

  const weekdayMap: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };

  return {
    hhmm: `${hour}:${minute}`,
    weekdayNumber: weekdayMap[weekdayShort] ?? 0,
    dateStr,
  };
}

export function isTimeWindowDue(currentHhmm: string, targetHhmm: string): boolean {
  const [ch, cm] = currentHhmm.split(":").map(Number);
  const [th, tm] = targetHhmm.split(":").map(Number);
  if ([ch, cm, th, tm].some((n) => Number.isNaN(n))) return false;
  const currentMins = ch * 60 + cm;
  const targetMins = th * 60 + tm;
  // Fire within [target, target + 5 min) so brief restarts don't miss a window
  return currentMins >= targetMins && currentMins < targetMins + 5;
}

async function claimDispatchSlot(
  memberId: string,
  jobType: "daily_digest" | "evening_checkin" | "weekly_reminder",
  dispatchDate: string
): Promise<boolean> {
  const inserted = await db
    .insert(scheduledDispatches)
    .values({
      id: crypto.randomUUID(),
      memberId,
      jobType,
      dispatchDate,
    })
    .onConflictDoNothing({
      target: [
        scheduledDispatches.memberId,
        scheduledDispatches.jobType,
        scheduledDispatches.dispatchDate,
      ],
    })
    .returning({ id: scheduledDispatches.id });

  return inserted.length > 0;
}

export async function dispatchDueTelegramJobs(now: Date = new Date()) {
  if (!isTelegramConfigured()) return;

  const connectedMembers = await db
    .select()
    .from(members)
    .where(isNotNull(members.telegramChatId));

  for (const member of connectedMembers) {
    if (!member.telegramChatId) continue;

    const clock = getMemberLocalClock(member.timezone, now);

    if (member.digestEnabled && isTimeWindowDue(clock.hhmm, member.digestTime)) {
      const claimed = await claimDispatchSlot(
        member.id,
        "daily_digest",
        clock.dateStr
      );
      if (claimed) {
        try {
          const [plans, todayLog] = await Promise.all([
            getActivePlans(member.id),
            getDailyLog(member.id, clock.dateStr),
          ]);
          await sendTelegramMessage({
            chatId: member.telegramChatId,
            text: formatDailyDigestMessage({
              memberName: member.name,
              weekday: getWeekdayKey(now),
              diet: plans.diet,
              training: plans.training,
              todayLog,
            }),
          });
        } catch (error) {
          console.error(
            `[scheduler] Failed daily_digest for ${member.id}:`,
            error
          );
        }
      }
    }

    if (
      member.eveningCheckinEnabled &&
      isTimeWindowDue(clock.hhmm, member.eveningCheckinTime)
    ) {
      const claimed = await claimDispatchSlot(
        member.id,
        "evening_checkin",
        clock.dateStr
      );
      if (claimed) {
        try {
          await sendTelegramMessage({
            chatId: member.telegramChatId,
            text: "Como foi seu dia hoje? Marque com 2 toques:",
            replyMarkup: buildEveningCheckinKeyboard(clock.dateStr),
          });
        } catch (error) {
          console.error(
            `[scheduler] Failed evening_checkin for ${member.id}:`,
            error
          );
        }
      }
    }

    if (
      member.weeklyCheckinEnabled &&
      clock.weekdayNumber === member.weeklyCheckinWeekday &&
      isTimeWindowDue(clock.hhmm, member.weeklyCheckinTime)
    ) {
      const claimed = await claimDispatchSlot(
        member.id,
        "weekly_reminder",
        clock.dateStr
      );
      if (claimed) {
        try {
          await sendTelegramMessage({
            chatId: member.telegramChatId,
            text: "Bom dia! Hoje é dia do seu Check-in Semanal. Registre seu peso em jejum com /peso 80,5 (ou envie na aba Evolução do app).",
          });
        } catch (error) {
          console.error(
            `[scheduler] Failed weekly_reminder for ${member.id}:`,
            error
          );
        }
      }
    }
  }
}
