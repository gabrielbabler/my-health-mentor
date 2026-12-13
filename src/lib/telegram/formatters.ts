import {
  WEEKDAY_FULL_LABELS,
  type WeekdayKey,
} from "@/lib/domain/plans";
import type { DailyLogDTO } from "@/lib/services/daily-logs";
import type { DietPlanDTO, TrainingPlanDTO } from "@/lib/services/plans";
import type { TelegramReplyMarkup } from "./api";

export function formatDailyDigestMessage(params: {
  memberName: string;
  weekday: WeekdayKey;
  diet: DietPlanDTO | null;
  training: TrainingPlanDTO | null;
  todayLog: DailyLogDTO | null;
}): string {
  const firstName = params.memberName.split(" ")[0] ?? params.memberName;
  const effectiveWeekday =
    (params.todayLog?.workoutOverride?.weekdayKey as WeekdayKey | undefined) ??
    params.weekday;
  const workout = params.training?.weeklySplit[effectiveWeekday] ?? null;

  const lines: string[] = [
    `Bom dia, ${firstName}! (${WEEKDAY_FULL_LABELS[params.weekday]})`,
    "",
  ];

  if (workout) {
    lines.push(
      `TREINO DE HOJE: ${workout.label}${
        params.todayLog?.workoutOverride ? " (trocado)" : ""
      }`
    );
    if (!workout.isRestDay && workout.exercises?.length) {
      lines.push(
        ...workout.exercises
          .slice(0, 6)
          .map((e) => `• ${e.name}: ${e.sets}x ${e.reps}`)
      );
      if (workout.exercises.length > 6) {
        lines.push(`• ... +${workout.exercises.length - 6} exercícios (/treino)`);
      }
    } else {
      lines.push("• Dia de descanso programado.");
    }
  } else {
    lines.push("TREINO DE HOJE: Nenhum plano de treino ativo.");
  }

  lines.push("");

  if (params.diet) {
    const t = params.diet.dailyTargets;
    lines.push(
      `DIETA: ${Math.round(t.calories)} kcal | ${Math.round(t.proteinG)}g P | ${Math.round(t.carbsG)}g C | ${Math.round(t.fatG)}g G | ${(t.waterLiters ?? 3).toString().replace(".", ",")}L água`
    );
    lines.push(
      ...params.diet.meals.map((m) => `• ${m.name}${m.time ? ` (${m.time})` : ""}`)
    );
    lines.push("Use /dieta para ver quantidades e substituições.");
  } else {
    lines.push("DIETA: Nenhum plano alimentar ativo.");
  }

  lines.push(
    "",
    "Se tiver refeição livre ou dúvida hoje, é só me mandar mensagem ou áudio!"
  );

  return lines.join("\n");
}

export function formatFullDietMessage(diet: DietPlanDTO | null): string {
  if (!diet) {
    return "Você ainda não tem um Plano Alimentar ativo. Ative um no app em Planos.";
  }

  const t = diet.dailyTargets;
  const lines: string[] = [
    `PLANO ALIMENTAR: ${diet.title} (v${diet.version})`,
    `Metas: ${Math.round(t.calories)} kcal | ${Math.round(t.proteinG)}g P | ${Math.round(t.carbsG)}g C | ${Math.round(t.fatG)}g G | ${(t.waterLiters ?? 3).toString().replace(".", ",")}L água`,
    "",
  ];

  for (const meal of diet.meals) {
    lines.push(`${meal.name}${meal.time ? ` (${meal.time})` : ""}`);
    for (const food of meal.foods) {
      lines.push(`• ${food.quantity} — ${food.name}`);
    }
    if (meal.substitutions?.length) {
      lines.push(`  Trocas: ${meal.substitutions.join(" / ")}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

export function formatTodayTrainingMessage(params: {
  weekday: WeekdayKey;
  training: TrainingPlanDTO | null;
  todayLog: DailyLogDTO | null;
}): string {
  if (!params.training) {
    return "Você ainda não tem um Plano de Treino ativo. Ative um no app em Planos.";
  }

  const effectiveWeekday =
    (params.todayLog?.workoutOverride?.weekdayKey as WeekdayKey | undefined) ??
    params.weekday;
  const day = params.training.weeklySplit[effectiveWeekday];

  if (!day || day.isRestDay || !day.exercises?.length) {
    return `Hoje (${WEEKDAY_FULL_LABELS[params.weekday]}) é dia de descanso no plano ${params.training.title}.`;
  }

  const lines: string[] = [
    `TREINO DE HOJE: ${day.label}${
      params.todayLog?.workoutOverride ? " (trocado)" : ""
    }`,
    "",
    ...day.exercises.map(
      (e) =>
        `• ${e.name} — ${e.sets}x ${e.reps}${
          e.restSeconds ? ` (${e.restSeconds}s)` : ""
        }${e.notes ? `\n  Obs: ${e.notes}` : ""}`
    ),
  ];

  if (day.cardioNotes) {
    lines.push("", `Cardio: ${day.cardioNotes}`);
  }

  return lines.join("\n");
}

export function buildEveningCheckinKeyboard(
  dateStr: string
): TelegramReplyMarkup {
  return {
    inline_keyboard: [
      [
        { text: "Dieta: 100%", callback_data: `adh:d:on_plan:${dateStr}` },
        { text: "Adaptada", callback_data: `adh:d:adjusted:${dateStr}` },
        { text: "Fora", callback_data: `adh:d:off_plan:${dateStr}` },
      ],
      [
        { text: "Treino: Feito", callback_data: `adh:t:done:${dateStr}` },
        { text: "Descanso", callback_data: `adh:t:rest:${dateStr}` },
        { text: "Pulei", callback_data: `adh:t:skipped:${dateStr}` },
      ],
    ],
  };
}

export function buildProposalKeyboard(proposalId: string): TelegramReplyMarkup {
  return {
    inline_keyboard: [
      [
        { text: "Aprovar Ajuste", callback_data: `prop:approve:${proposalId}` },
        { text: "Rejeitar", callback_data: `prop:reject:${proposalId}` },
      ],
    ],
  };
}
