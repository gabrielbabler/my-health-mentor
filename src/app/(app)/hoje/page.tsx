import Link from "next/link";
import { ArrowRight, Dumbbell, Send, Sparkles, Utensils } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PRIMARY_GOAL_LABELS } from "@/lib/domain/health-profile";
import { getWeekdayKey } from "@/lib/domain/plans";
import { getHealthProfile } from "@/lib/services/health-profile";
import { getActivePlans } from "@/lib/services/plans";
import { requireMember } from "@/lib/session";
import { formatPtBrDate } from "@/lib/utils";

export default async function HojePage() {
  const member = await requireMember();
  const firstName = member.name.split(" ")[0] ?? member.name;
  const todayLabel = formatPtBrDate(new Date());
  const weekday = getWeekdayKey(new Date());

  const [profile, activePlans] = await Promise.all([
    getHealthProfile(member.id),
    getActivePlans(member.id),
  ]);

  const activeDiet = activePlans.diet;
  const dietTargets = activeDiet?.dailyTargets ?? null;
  const meals = activeDiet?.meals ?? [];
  const todayTraining = activePlans.training?.weeklySplit[weekday] ?? null;

  const goalLabel = profile?.primaryGoal
    ? PRIMARY_GOAL_LABELS[profile.primaryGoal]
    : null;

  return (
    <div className="space-y-4 py-2">
      {/* Greeting Header */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            {todayLabel}
          </span>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-high text-[11px] text-on-surface-variant">
            <Send className="w-3 h-3 text-primary" />
            <span>
              {member.telegramChatId
                ? "Telegram conectado"
                : "Telegram pendente"}
            </span>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            Olá, {firstName}
          </h1>
          {goalLabel ? (
            <span className="text-[11px] font-semibold text-primary px-2.5 py-0.5 rounded-md bg-primary/10">
              {goalLabel.split(" (")[0]}
            </span>
          ) : (
            <Link
              href="/perfil/editar"
              className="text-[11px] font-semibold text-tertiary px-2.5 py-1 rounded-md bg-tertiary/10 hover:bg-tertiary/15 transition-colors"
            >
              Completar Perfil
            </Link>
          )}
        </div>
      </section>

      {/* Onboarding Banner if Profile missing */}
      {!profile && (
        <Card className="bg-surface-container-high border-primary/25">
          <CardContent className="p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-2 min-w-0 flex-1">
              <div>
                <p className="text-sm font-semibold">
                  Comece pelo seu Perfil de Saúde
                </p>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Conte seu objetivo, rotina e preferências para o Mentor gerar
                  seu plano ou personalizar as respostas.
                </p>
              </div>
              <Link
                href="/perfil/editar"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Preencher agora</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Treino de Hoje */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                <Dumbbell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Treino de Hoje
                </p>
                <h2 className="text-base font-semibold truncate">
                  {todayTraining
                    ? todayTraining.label
                    : "Nenhum plano de treino ativo"}
                </h2>
              </div>
            </div>
            {todayTraining &&
            !todayTraining.isRestDay &&
            todayTraining.estimatedMinutes ? (
              <span className="text-[11px] px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant flex-shrink-0">
                ~{todayTraining.estimatedMinutes} min
              </span>
            ) : null}
          </div>

          {todayTraining ? (
            todayTraining.isRestDay ? (
              <p className="text-xs text-on-surface-variant">
                Hoje é dia de descanso programado. Foque em hidratação e
                recuperação!
              </p>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs text-on-surface-variant">
                  {todayTraining.exercises?.length ?? 0} exercícios programados.
                </p>
                <Link
                  href="/planos"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Ver ficha completa</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )
          ) : (
            <Link
              href="/planos"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Importar ou gerar Plano de Treino</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Dieta de Hoje */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center flex-shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Dieta de Hoje
              </p>
              <h2 className="text-base font-semibold truncate">
                {activeDiet
                  ? activeDiet.title
                  : "Nenhum plano alimentar ativo"}
              </h2>
            </div>
          </div>

          {dietTargets ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                <span className="font-semibold text-primary">
                  {Math.round(dietTargets.calories)} kcal
                </span>
                <span>•</span>
                <span>{Math.round(dietTargets.proteinG)}g P</span>
                <span>•</span>
                <span className="text-secondary">
                  {Math.round(dietTargets.carbsG)}g C
                </span>
                <span>•</span>
                <span className="text-tertiary">
                  {Math.round(dietTargets.fatG)}g G
                </span>
                <span>•</span>
                <span>
                  {(dietTargets.waterLiters ?? 3).toString().replace(".", ",")}L
                  Água
                </span>
              </div>

              <div className="space-y-1">
                {meals.slice(0, 4).map((meal, idx) => (
                  <div
                    key={`${meal.name}-${idx}`}
                    className="flex items-center justify-between text-xs py-1 border-b border-outline-variant/20 last:border-0"
                  >
                    <span className="font-medium">{meal.name}</span>
                    <span className="text-on-surface-variant">{meal.time}</span>
                  </div>
                ))}
              </div>

              <Link
                href="/planos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <span>Ver todas as refeições e substituições</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <Link
              href="/planos"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Importar ou gerar Plano Alimentar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
