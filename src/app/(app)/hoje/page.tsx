import Link from "next/link";
import { ArrowRight, Send, Sparkles } from "lucide-react";
import { HojeInteractive } from "@/components/hoje-interactive";
import { Card, CardContent } from "@/components/ui/card";
import { PRIMARY_GOAL_LABELS } from "@/lib/domain/health-profile";
import { getWeekdayKey } from "@/lib/domain/plans";
import { getDailyLog, getTodayDateString } from "@/lib/services/daily-logs";
import { getHealthProfile } from "@/lib/services/health-profile";
import { getActivePlans } from "@/lib/services/plans";
import { listPendingProposals } from "@/lib/services/proposals";
import { requireMember } from "@/lib/session";
import { formatPtBrDate } from "@/lib/utils";

export default async function HojePage() {
  const member = await requireMember();
  const firstName = member.name.split(" ")[0] ?? member.name;
  const todayLabel = formatPtBrDate(new Date());
  const todayDate = getTodayDateString(member.timezone);
  const todayWeekday = getWeekdayKey(new Date());

  const [profile, activePlans, todayLog, pendingProposals] = await Promise.all([
    getHealthProfile(member.id),
    getActivePlans(member.id),
    getDailyLog(member.id, todayDate),
    listPendingProposals(member.id),
  ]);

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

      <HojeInteractive
        todayDate={todayDate}
        todayWeekday={todayWeekday}
        activeDiet={activePlans.diet}
        activeTraining={activePlans.training}
        initialLog={todayLog}
        pendingProposals={pendingProposals}
      />
    </div>
  );
}
