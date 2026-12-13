"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Plus,
  RefreshCw,
  Sparkles,
  StickyNote,
  Utensils,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  WEEKDAYS,
  WEEKDAY_FULL_LABELS,
  type WeekdayKey,
} from "@/lib/domain/plans";
import type {
  DailyLogDTO,
  DietAdherence,
  TrainingAdherence,
} from "@/lib/services/daily-logs";
import type { DietPlanDTO, TrainingPlanDTO } from "@/lib/services/plans";
import type { PlanProposalDTO } from "@/lib/services/proposals";
import { cn } from "@/lib/utils";

const DIET_OPTIONS: Array<{ value: DietAdherence; label: string }> = [
  { value: "on_plan", label: "100%" },
  { value: "adjusted", label: "Adaptada" },
  { value: "off_plan", label: "Fora" },
];

const TRAINING_OPTIONS: Array<{ value: TrainingAdherence; label: string }> = [
  { value: "done", label: "Feito" },
  { value: "rest", label: "Descanso" },
  { value: "skipped", label: "Pulei" },
];

export function HojeInteractive({
  todayDate,
  todayWeekday,
  activeDiet,
  activeTraining,
  initialLog,
  pendingProposals,
}: {
  todayDate: string;
  todayWeekday: WeekdayKey;
  activeDiet: DietPlanDTO | null;
  activeTraining: TrainingPlanDTO | null;
  initialLog: DailyLogDTO | null;
  pendingProposals: PlanProposalDTO[];
}) {
  const router = useRouter();
  const [log, setLog] = useState<DailyLogDTO | null>(initialLog);
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);

  const effectiveWeekday =
    (log?.workoutOverride?.weekdayKey as WeekdayKey | undefined) ??
    todayWeekday;
  const todayWorkout = activeTraining?.weeklySplit[effectiveWeekday] ?? null;

  async function patchDailyLog(payload: Record<string, unknown>) {
    setSaving(true);
    try {
      const res = await fetch("/api/daily-log", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: todayDate, ...payload }),
      });
      if (res.ok) {
        const data = await res.json();
        setLog(data.log);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await patchDailyLog({ addNote: noteInput.trim() });
    setNoteInput("");
  }

  return (
    <div className="space-y-4">
      {/* Pending Proposal Alert Banner */}
      {pendingProposals.length > 0 && (
        <Card className="bg-surface-container-high border-tertiary/40">
          <CardContent className="p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-tertiary/15 text-tertiary flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-tertiary">
                  Ajuste Inteligente
                </p>
                <p className="text-sm font-semibold">
                  Nova proposta de ajuste do Mentor
                </p>
                <p className="text-xs text-on-surface-variant line-clamp-2 mt-0.5">
                  {pendingProposals[0].summaryPtBr}
                </p>
              </div>
              <Link
                href="/planos"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-tertiary text-on-tertiary text-xs font-bold"
              >
                <span>Revisar Proposta</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Treino de Hoje */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                <Dumbbell className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Treino de Hoje{" "}
                  {log?.workoutOverride ? "(Trocado)" : ""}
                </p>
                <h2 className="text-base font-semibold truncate">
                  {todayWorkout
                    ? todayWorkout.label
                    : "Nenhum plano de treino ativo"}
                </h2>
              </div>
            </div>

            {activeTraining && (
              <button
                type="button"
                onClick={() => setShowOverrideModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors flex-shrink-0"
                title="Trocar treino de hoje"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Trocar</span>
              </button>
            )}
          </div>

          {todayWorkout ? (
            <>
              {todayWorkout.isRestDay ? (
                <p className="text-xs text-on-surface-variant">
                  Hoje é dia de descanso programado. Foque em hidratação e
                  recuperação!
                </p>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs text-on-surface-variant">
                    {todayWorkout.exercises?.length ?? 0} exercícios
                    {todayWorkout.estimatedMinutes
                      ? ` • ~${todayWorkout.estimatedMinutes} min`
                      : ""}
                  </p>
                  <Link
                    href="/planos"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Ver ficha completa</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* 2-tap Training Adherence */}
              <div className="pt-1 space-y-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant block">
                  Status do Treino
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {TRAINING_OPTIONS.map((opt) => {
                    const active = log?.trainingAdherence === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          patchDailyLog({
                            trainingAdherence: active ? null : opt.value,
                          })
                        }
                        className={cn(
                          "h-9 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all",
                          active
                            ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                            : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                        )}
                      >
                        {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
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
        <CardContent className="p-4 space-y-4">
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

          {activeDiet ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                <span className="font-semibold text-primary">
                  {Math.round(activeDiet.dailyTargets.calories)} kcal
                </span>
                <span>•</span>
                <span>{Math.round(activeDiet.dailyTargets.proteinG)}g P</span>
                <span>•</span>
                <span className="text-secondary">
                  {Math.round(activeDiet.dailyTargets.carbsG)}g C
                </span>
                <span>•</span>
                <span className="text-tertiary">
                  {Math.round(activeDiet.dailyTargets.fatG)}g G
                </span>
                <span>•</span>
                <span>
                  {(activeDiet.dailyTargets.waterLiters ?? 3)
                    .toString()
                    .replace(".", ",")}
                  L Água
                </span>
              </div>

              <div className="space-y-1">
                {activeDiet.meals.slice(0, 4).map((meal, idx) => (
                  <div
                    key={`${meal.name}-${idx}`}
                    className="flex items-center justify-between text-xs py-1 border-b border-outline-variant/20 last:border-0"
                  >
                    <span className="font-medium">{meal.name}</span>
                    <span className="text-on-surface-variant">{meal.time}</span>
                  </div>
                ))}
              </div>

              {/* 2-tap Diet Adherence */}
              <div className="pt-1 space-y-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant block">
                  Adesão à Dieta
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {DIET_OPTIONS.map((opt) => {
                    const active = log?.dietAdherence === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          patchDailyLog({
                            dietAdherence: active ? null : opt.value,
                          })
                        }
                        className={cn(
                          "h-9 px-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all",
                          active
                            ? "bg-secondary/15 text-secondary ring-1 ring-secondary/40"
                            : "bg-surface-container-high text-on-surface-variant hover:text-on-surface"
                        )}
                      >
                        {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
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

      {/* Notas do Dia */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-tertiary" />
            <h3 className="text-sm font-semibold">Notas do Dia</h3>
          </div>

          {log?.dailyNotes && log.dailyNotes.length > 0 ? (
            <ul className="space-y-1.5">
              {log.dailyNotes.map((note, idx) => (
                <li
                  key={idx}
                  className="text-xs bg-surface-container-low rounded-lg px-3 py-2 text-on-surface-variant"
                >
                  {note.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-on-surface-variant">
              Ex.: refeição livre planejada, cansaço ou adaptação de hoje.
            </p>
          )}

          <form onSubmit={handleAddNote} className="flex gap-2">
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Adicionar nota rápida de hoje..."
              className="flex-1 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-3 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <Button type="submit" size="sm" disabled={saving}>
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Workout Override Modal */}
      {showOverrideModal && activeTraining && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <Card className="w-full sm:max-w-md rounded-b-none sm:rounded-xl">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">Trocar treino de hoje</h3>
                <button
                  type="button"
                  onClick={() => setShowOverrideModal(false)}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-on-surface-variant">
                Escolha qual treino da sua divisão você quer fazer hoje (sem
                alterar o plano fixo):
              </p>
              <div className="space-y-1.5">
                {WEEKDAYS.map((day) => {
                  const info = activeTraining.weeklySplit[day];
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={async () => {
                        await patchDailyLog({
                          workoutOverride:
                            day === todayWeekday
                              ? null
                              : { weekdayKey: day, label: info.label },
                        });
                        setShowOverrideModal(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container-high flex items-center justify-between text-xs text-left transition-colors"
                    >
                      <span className="font-semibold">
                        {WEEKDAY_FULL_LABELS[day]}
                      </span>
                      <span className="text-on-surface-variant truncate max-w-[60%]">
                        {info.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
