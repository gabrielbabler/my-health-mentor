import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  conversationSummaries,
  members,
  mentorMessages,
  weeklyCheckins,
} from "@/db/schema";
import { formatHealthProfileForPrompt } from "@/lib/ai/prompts/plans";
import {
  getWeekdayKey,
  WEEKDAY_FULL_LABELS,
  type WeekdayKey,
} from "@/lib/domain/plans";
import { getRecentDailyLogs, getTodayDateString } from "@/lib/services/daily-logs";
import { getHealthProfile } from "@/lib/services/health-profile";
import { getActivePlans } from "@/lib/services/plans";

export async function assembleMentorContext(memberId: string) {
  const [memberRow] = await db
    .select({
      name: members.name,
      timezone: members.timezone,
    })
    .from(members)
    .where(eq(members.id, memberId))
    .limit(1);

  const timezone = memberRow?.timezone ?? "America/Sao_Paulo";
  const todayDate = getTodayDateString(timezone);
  const todayWeekday = getWeekdayKey(new Date());

  const [
    profile,
    activePlans,
    recentLogs,
    recentCheckins,
    [summaryRow],
    recentMessagesDesc,
  ] = await Promise.all([
    getHealthProfile(memberId),
    getActivePlans(memberId),
    getRecentDailyLogs(memberId, 7),
    db
      .select()
      .from(weeklyCheckins)
      .where(eq(weeklyCheckins.memberId, memberId))
      .orderBy(desc(weeklyCheckins.checkinDate))
      .limit(4),
    db
      .select()
      .from(conversationSummaries)
      .where(eq(conversationSummaries.memberId, memberId))
      .limit(1),
    db
      .select()
      .from(mentorMessages)
      .where(eq(mentorMessages.memberId, memberId))
      .orderBy(desc(mentorMessages.createdAt))
      .limit(14),
  ]);

  const todayLog = recentLogs.find((l) => l.date === todayDate) ?? null;

  // Layer 1: Health Profile & Goals
  const profileSection = profile
    ? formatHealthProfileForPrompt(profile)
    : "- Perfil de Saúde ainda não preenchido.";

  // Layer 2: Active Diet Plan & Training Plan
  const dietSection = activePlans.diet
    ? [
        `Título: ${activePlans.diet.title} (v${activePlans.diet.version})`,
        `Metas diárias: ${activePlans.diet.dailyTargets.calories} kcal | ${activePlans.diet.dailyTargets.proteinG}g P | ${activePlans.diet.dailyTargets.carbsG}g C | ${activePlans.diet.dailyTargets.fatG}g G | ${activePlans.diet.dailyTargets.waterLiters ?? 3}L água`,
        ...activePlans.diet.meals.map(
          (m) =>
            `- ${m.name} (${m.time || "sem horário"}): ${m.foods
              .map((f) => `${f.quantity} ${f.name}`)
              .join(", ")}${
              m.substitutions?.length
                ? ` [Trocas: ${m.substitutions.join("; ")}]`
                : ""
            }`
        ),
      ].join("\n")
    : "Nenhum Plano Alimentar ativo no momento.";

  const effectiveWeekday =
    (todayLog?.workoutOverride?.weekdayKey as WeekdayKey | undefined) ??
    todayWeekday;
  const todayWorkout =
    activePlans.training?.weeklySplit[effectiveWeekday] ?? null;

  const trainingSection = activePlans.training
    ? [
        `Título: ${activePlans.training.title} (v${activePlans.training.version})`,
        `Hoje (${WEEKDAY_FULL_LABELS[todayWeekday]}): ${
          todayWorkout
            ? `${todayWorkout.label}${
                todayLog?.workoutOverride
                  ? " [Treino trocado para hoje]"
                  : ""
              }`
            : "Sem treino"
        }`,
        todayWorkout && !todayWorkout.isRestDay
          ? `Exercícios de hoje: ${todayWorkout.exercises
              .map((e) => `${e.name} (${e.sets}x ${e.reps})`)
              .join(", ")}`
          : "Dia de descanso.",
      ].join("\n")
    : "Nenhum Plano de Treino ativo no momento.";

  // Layer 3: Recent Progress (Last 4 Check-ins + Last 7 Daily Logs)
  const checkinsSection =
    recentCheckins.length > 0
      ? recentCheckins
          .map(
            (c) =>
              `- ${c.checkinDate}: ${c.fastingWeightKg} kg${
                c.waistCm ? ` | Cintura: ${c.waistCm} cm` : ""
              }${c.notes ? ` | Notas: ${c.notes}` : ""}`
          )
          .join("\n")
      : "Nenhum check-in semanal registrado ainda.";

  const logsSection =
    recentLogs.length > 0
      ? recentLogs
          .map((l) => {
            const notesStr =
              l.dailyNotes.length > 0
                ? ` | Notas: ${l.dailyNotes.map((n) => n.text).join("; ")}`
                : "";
            return `- ${l.date}: Dieta=${l.dietAdherence ?? "não marcada"}, Treino=${
              l.trainingAdherence ?? "não marcado"
            }${notesStr}`;
          })
          .join("\n")
      : "Nenhum registro diário recente.";

  // Layer 4: Rolling Conversation Summary
  const summarySection = summaryRow?.summaryText
    ? summaryRow.summaryText
    : "Sem resumo anterior acumulado.";

  // Layer 5: Recent Mentor Thread Window (chronological)
  const recentMessages = [...recentMessagesDesc].reverse();
  const threadSection =
    recentMessages.length > 0
      ? recentMessages
          .map(
            (m) =>
              `[${m.role === "user" ? "Membro" : "Mentor"} via ${m.channel}]: ${m.content}`
          )
          .join("\n")
      : "Início da conversa.";

  const systemPrompt = `Você é o My Healthy Mentor, coach pessoal de dieta e treino de ${memberRow?.name ?? "um membro"}.
Comunique-se sempre em português do Brasil (pt-BR), com tom direto, prático, motivador e baseado em evidências.
${
  profile?.communicationToneNote
    ? `Preferência de tom do membro: ${profile.communicationToneNote}`
    : ""
}

REGRAS CRÍTICAS:
1. Nunca esqueça o objetivo, alergias, lesões ou planos ativos abaixo.
2. Para dúvidas pontuais (ex: "vou comer pizza hoje à noite", "posso trocar frango por ovo?"), dê conselhos práticos imediatos para o dia SEM alterar o plano salvo.
3. Se o membro relatar uma refeição livre planejada ou desvio do dia, preencha "dailyNotePtBr" com um resumo curto (ex: "Jantar: pizza planejada — almoço reduzido em carboidratos") para ficar registrado no dia.
4. NUNCA altere o Plano Alimentar ou Plano de Treino silenciosamente. Apenas se o membro pedir explicitamente uma mudança PERMANENTE no plano (ou concordar com um ajuste estrutural), preencha "proposal" com o novo plano completo e um resumo curto em "summaryPtBr". Caso contrário, deixe "proposal": null.

=== 1. PERFIL DE SAÚDE E OBJETIVO ===
${profileSection}

=== 2. PLANOS ATIVOS (HOJE: ${todayDate}) ===
[DIETA ATIVA]
${dietSection}

[TREINO ATIVO]
${trainingSection}

=== 3. PROGRESSO RECENTE ===
[Últimos Check-ins Semanais]
${checkinsSection}

[Últimos 7 Registros Diários]
${logsSection}

=== 4. RESUMO HISTÓRICO DA CONVERSA ===
${summarySection}

=== 5. MENSAGENS RECENTES ===
${threadSection}`;

  return {
    timezone,
    todayDate,
    todayWeekday,
    activePlans,
    todayLog,
    systemPrompt,
  };
}
