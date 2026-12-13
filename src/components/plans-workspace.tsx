"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  FileText,
  History,
  Loader2,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  WEEKDAYS,
  WEEKDAY_FULL_LABELS,
  WEEKDAY_LABELS,
  type DietPlanPayload,
  type TrainingDay,
  type TrainingPlanPayload,
  type WeekdayKey,
} from "@/lib/domain/plans";
import type { PlanProposalDTO } from "@/lib/services/proposals";
import { cn } from "@/lib/utils";

export interface StoredDietPlan {
  id: string;
  version: number;
  status: "draft" | "active" | "archived";
  title: string;
  dailyTargets: DietPlanPayload["dailyTargets"];
  meals: DietPlanPayload["meals"];
  source: string;
  activatedAt: string | null;
  createdAt: string;
}

export interface StoredTrainingPlan {
  id: string;
  version: number;
  status: "draft" | "active" | "archived";
  title: string;
  weeklySplit: TrainingPlanPayload["weeklySplit"];
  source: string;
  activatedAt: string | null;
  createdAt: string;
}

const SOURCE_LABELS: Record<string, string> = {
  ai_generated: "Gerado por IA",
  text_import: "Importado por texto",
  manual: "Manual",
  proposal: "Proposta aprovada",
};

function DietPlanView({
  plan,
  isDraft,
  onActivate,
  activating,
}: {
  plan: StoredDietPlan;
  isDraft?: boolean;
  onActivate?: (id: string) => void;
  activating?: boolean;
}) {
  const [expandedMeal, setExpandedMeal] = useState<number | null>(0);
  const targets = plan.dailyTargets;

  return (
    <Card className={cn(isDraft && "border-tertiary/50")}>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  "text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full",
                  plan.status === "active"
                    ? "bg-primary/15 text-primary"
                    : plan.status === "draft"
                      ? "bg-tertiary/15 text-tertiary"
                      : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {plan.status === "active"
                  ? "Ativo"
                  : plan.status === "draft"
                    ? "Rascunho"
                    : "Arquivado"}{" "}
                • v{plan.version}
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {SOURCE_LABELS[plan.source] ?? plan.source}
              </span>
            </div>
            <h3 className="text-base font-semibold mt-1">{plan.title}</h3>
          </div>

          {isDraft && onActivate && (
            <Button
              size="sm"
              disabled={activating}
              onClick={() => onActivate(plan.id)}
            >
              {activating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Ativar</span>
            </Button>
          )}
        </div>

        {/* Daily Macro Targets */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="rounded-lg bg-surface-container-lowest p-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-on-surface-variant">
              Calorias
            </p>
            <p className="text-base font-bold text-primary">
              {Math.round(targets.calories)}
            </p>
            <p className="text-[10px] text-on-surface-variant">kcal</p>
          </div>
          <div className="rounded-lg bg-surface-container-lowest p-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-on-surface-variant">
              Proteína
            </p>
            <p className="text-base font-bold">{Math.round(targets.proteinG)}g</p>
          </div>
          <div className="rounded-lg bg-surface-container-lowest p-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-on-surface-variant">
              Carbo
            </p>
            <p className="text-base font-bold text-secondary">
              {Math.round(targets.carbsG)}g
            </p>
          </div>
          <div className="rounded-lg bg-surface-container-lowest p-2.5 text-center">
            <p className="text-[10px] font-semibold uppercase text-on-surface-variant">
              Gordura
            </p>
            <p className="text-base font-bold text-tertiary">
              {Math.round(targets.fatG)}g
            </p>
          </div>
          <div className="rounded-lg bg-surface-container-lowest p-2.5 text-center col-span-2 sm:col-span-1">
            <p className="text-[10px] font-semibold uppercase text-on-surface-variant">
              Água
            </p>
            <p className="text-base font-bold">
              {(targets.waterLiters ?? 3).toString().replace(".", ",")}L
            </p>
          </div>
        </div>

        {targets.trainingDayNotes && (
          <p className="text-xs text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-2">
            <strong className="text-on-surface">Dia de treino:</strong>{" "}
            {targets.trainingDayNotes}
          </p>
        )}

        {/* Ordered Meals */}
        <div className="space-y-2">
          {plan.meals.map((meal, index) => {
            const isOpen = expandedMeal === index;
            return (
              <div
                key={`${meal.name}-${index}`}
                className="rounded-lg bg-surface-container-low border border-outline-variant/30 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedMeal(isOpen ? null : index)}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-container-high/50 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-semibold truncate">
                      {meal.name}
                    </span>
                    {meal.time && (
                      <span className="text-[11px] text-on-surface-variant flex items-center gap-1 flex-shrink-0">
                        <Clock className="w-3 h-3" />
                        {meal.time}
                      </span>
                    )}
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-on-surface-variant flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-on-surface-variant flex-shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-3 pb-3 pt-1 space-y-2 border-t border-outline-variant/20">
                    <ul className="space-y-1.5">
                      {meal.foods.map((food, fIdx) => (
                        <li
                          key={`${food.name}-${fIdx}`}
                          className="flex items-baseline justify-between gap-2 text-xs"
                        >
                          <span className="text-on-surface">{food.name}</span>
                          <span className="text-on-surface-variant font-medium flex-shrink-0">
                            {food.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {meal.substitutions && meal.substitutions.length > 0 && (
                      <div className="pt-1.5 border-t border-outline-variant/20">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary mb-1">
                          Substituições
                        </p>
                        <ul className="space-y-1 text-xs text-on-surface-variant">
                          {meal.substitutions.map((sub, sIdx) => (
                            <li key={sIdx}>• {sub}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {meal.notes && (
                      <p className="text-[11px] text-on-surface-variant italic">
                        {meal.notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function TrainingPlanView({
  plan,
  isDraft,
  onActivate,
  activating,
}: {
  plan: StoredTrainingPlan;
  isDraft?: boolean;
  onActivate?: (id: string) => void;
  activating?: boolean;
}) {
  const [selectedDay, setSelectedDay] = useState<WeekdayKey>("seg");
  const dayData: TrainingDay | undefined = plan.weeklySplit[selectedDay];

  return (
    <Card className={cn(isDraft && "border-tertiary/50")}>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={cn(
                  "text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full",
                  plan.status === "active"
                    ? "bg-primary/15 text-primary"
                    : plan.status === "draft"
                      ? "bg-tertiary/15 text-tertiary"
                      : "bg-surface-container-high text-on-surface-variant"
                )}
              >
                {plan.status === "active"
                  ? "Ativo"
                  : plan.status === "draft"
                    ? "Rascunho"
                    : "Arquivado"}{" "}
                • v{plan.version}
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {SOURCE_LABELS[plan.source] ?? plan.source}
              </span>
            </div>
            <h3 className="text-base font-semibold mt-1">{plan.title}</h3>
          </div>

          {isDraft && onActivate && (
            <Button
              size="sm"
              disabled={activating}
              onClick={() => onActivate(plan.id)}
            >
              {activating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Ativar</span>
            </Button>
          )}
        </div>

        {/* Day-of-week selector */}
        <div className="grid grid-cols-7 gap-1 p-1 bg-surface-container-lowest rounded-xl">
          {WEEKDAYS.map((day) => {
            const active = selectedDay === day;
            const info = plan.weeklySplit[day];
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={cn(
                  "py-2 rounded-lg text-[11px] font-semibold transition-all flex flex-col items-center gap-0.5",
                  active
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                )}
              >
                <span>{WEEKDAY_LABELS[day]}</span>
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    info?.isRestDay
                      ? active
                        ? "bg-on-primary/40"
                        : "bg-outline/40"
                      : active
                        ? "bg-on-primary"
                        : "bg-primary"
                  )}
                />
              </button>
            );
          })}
        </div>

        {/* Selected day workout */}
        {dayData && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-on-surface-variant">
                  {WEEKDAY_FULL_LABELS[selectedDay]}
                </p>
                <p className="text-sm font-semibold">{dayData.label}</p>
              </div>
              {!dayData.isRestDay && dayData.estimatedMinutes ? (
                <span className="text-[11px] px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-medium">
                  ~{dayData.estimatedMinutes} min
                </span>
              ) : null}
            </div>

            {dayData.isRestDay || !dayData.exercises?.length ? (
              <div className="rounded-lg bg-surface-container-low p-4 text-center text-xs text-on-surface-variant">
                Dia de descanso / recuperação ativa.
              </div>
            ) : (
              <ul className="space-y-2">
                {dayData.exercises.map((ex, idx) => (
                  <li
                    key={`${ex.name}-${idx}`}
                    className="rounded-lg bg-surface-container-low border border-outline-variant/30 p-3 space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold">{ex.name}</span>
                      <span className="text-xs font-semibold text-primary flex-shrink-0">
                        {ex.sets}x {ex.reps}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-on-surface-variant">
                      {ex.restSeconds ? (
                        <span>Descanso: {ex.restSeconds}s</span>
                      ) : null}
                      {ex.notes && <span>• {ex.notes}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {dayData.cardioNotes && (
              <p className="text-xs text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-2">
                <strong className="text-on-surface">Cardio:</strong>{" "}
                {dayData.cardioNotes}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PlansWorkspace({
  initialDiet,
  initialTraining,
  hasHealthProfile,
  initialProposals = [],
}: {
  initialDiet: {
    active: StoredDietPlan | null;
    drafts: StoredDietPlan[];
    archived: StoredDietPlan[];
  };
  initialTraining: {
    active: StoredTrainingPlan | null;
    drafts: StoredTrainingPlan[];
    archived: StoredTrainingPlan[];
  };
  hasHealthProfile: boolean;
  initialProposals?: PlanProposalDTO[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"diet" | "training">("diet");
  const [showImport, setShowImport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [importText, setImportText] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  async function handleGenerateWithAi() {
    setBusyAction("generate");
    setFeedback(null);
    try {
      const res = await fetch("/api/plans/generate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Não foi possível gerar os planos com IA.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text:
          data.rationalePtBr ||
          "Rascunhos de dieta e treino gerados com sucesso! Revise abaixo e clique em Ativar.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Falha de comunicação ao gerar planos.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!importText.trim()) return;
    setBusyAction("import");
    setFeedback(null);
    try {
      const res = await fetch("/api/plans/import-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: importText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Erro ao importar texto.",
        });
        return;
      }
      setImportText("");
      setShowImport(false);
      setFeedback({
        type: "ok",
        text:
          data.notesPtBr ||
          "Rascunho importado com sucesso! Revise abaixo e clique em Ativar.",
      });
      if (!data.dietDraft && data.trainingDraft) {
        setTab("training");
      } else {
        setTab("diet");
      }
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Falha de comunicação ao importar texto.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleActivate(planType: "diet" | "training", planId: string) {
    setBusyAction(`activate-${planId}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/plans/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planType, planId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Erro ao ativar plano.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text:
          planType === "diet"
            ? "Plano alimentar ativado! A versão anterior foi arquivada no histórico."
            : "Plano de treino ativado! A versão anterior foi arquivada no histórico.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Falha ao ativar plano.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResolveProposal(
    proposalId: string,
    action: "approve" | "reject"
  ) {
    setBusyAction(`proposal-${proposalId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/proposals/${proposalId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Erro ao resolver proposta.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text:
          action === "approve"
            ? "Proposta aprovada! O novo plano está ativo e a versão anterior foi arquivada."
            : "Proposta rejeitada. Seu plano atual foi mantido.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Falha ao processar proposta." });
    } finally {
      setBusyAction(null);
    }
  }

  const currentDiet = initialDiet;
  const currentTraining = initialTraining;

  return (
    <div className="space-y-4 py-2">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Prescrições & Versões
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Planos</h1>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => setShowHistory((v) => !v)}
          title="Histórico de Versões"
        >
          <History className="w-4 h-4" />
        </Button>
      </div>

      {/* Segmented Toggle */}
      <div className="grid grid-cols-2 p-1 bg-surface-container-lowest rounded-xl border border-outline-variant/40">
        <button
          type="button"
          onClick={() => setTab("diet")}
          className={cn(
            "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all",
            tab === "diet"
              ? "bg-surface-container-high text-on-surface shadow-sm"
              : "text-on-surface-variant hover:text-on-surface"
          )}
        >
          <Utensils
            className={cn("w-4 h-4", tab === "diet" && "text-primary")}
          />
          <span>Dieta</span>
          {currentDiet.drafts.length > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("training")}
          className={cn(
            "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all",
            tab === "training"
              ? "bg-surface-container-high text-on-surface shadow-sm"
              : "text-on-surface-variant hover:text-on-surface"
          )}
        >
          <Dumbbell
            className={cn("w-4 h-4", tab === "training" && "text-primary")}
          />
          <span>Treino</span>
          {currentTraining.drafts.length > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
          )}
        </button>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShowImport(true)}
          disabled={Boolean(busyAction)}
        >
          <FileText className="w-4 h-4 text-secondary" />
          <span>Importar Texto</span>
        </Button>

        <Button
          type="button"
          onClick={handleGenerateWithAi}
          disabled={Boolean(busyAction) || !hasHealthProfile}
          title={
            hasHealthProfile
              ? "Gerar rascunhos de dieta e treino com IA"
              : "Preencha seu Perfil de Saúde primeiro"
          }
        >
          {busyAction === "generate" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{busyAction === "generate" ? "Gerando..." : "Gerar com IA"}</span>
        </Button>
      </div>

      {!hasHealthProfile && (
        <div className="rounded-lg bg-tertiary/10 border border-tertiary/30 px-3 py-2 text-xs text-on-surface-variant">
          Preencha seu{" "}
          <a href="/perfil/editar" className="text-tertiary font-semibold underline">
            Perfil de Saúde
          </a>{" "}
          para liberar a geração automática com IA (ou já use &ldquo;Importar
          Texto&rdquo; acima!).
        </div>
      )}

      {feedback && (
        <div
          className={cn(
            "rounded-lg px-3 py-2.5 text-xs border",
            feedback.type === "ok"
              ? "bg-primary/10 border-primary/30 text-primary"
              : "bg-error/10 border-error/30 text-error"
          )}
        >
          {feedback.text}
        </div>
      )}

      {/* Pending Mentor Plan Proposals */}
      {initialProposals.length > 0 && (
        <div className="space-y-2.5">
          {initialProposals.map((proposal) => (
            <Card
              key={proposal.id}
              className="border-tertiary/50 bg-surface-container-low"
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-tertiary/15 text-tertiary">
                      Proposta Pendente •{" "}
                      {proposal.planType === "diet" ? "Dieta" : "Treino"}
                    </span>
                    <p className="text-sm font-semibold mt-1.5">
                      {proposal.summaryPtBr}
                    </p>
                  </div>
                  <Sparkles className="w-5 h-5 text-tertiary flex-shrink-0" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busyAction === `proposal-${proposal.id}`}
                    onClick={() => handleResolveProposal(proposal.id, "reject")}
                  >
                    Rejeitar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyAction === `proposal-${proposal.id}`}
                    onClick={() =>
                      handleResolveProposal(proposal.id, "approve")
                    }
                  >
                    Aprovar Ajuste
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Import Text Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <Card className="w-full sm:max-w-lg rounded-b-none sm:rounded-xl border-outline-variant shadow-2xl">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                    Parser Inteligente
                  </p>
                  <h2 className="text-lg font-bold">Importar por Texto</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                Cole aqui sua dieta, ficha de treino ou uma conversa inteira do
                Gemini. A IA vai separar e estruturar em rascunhos editáveis
                antes de você ativar.
              </p>

              <form onSubmit={handleImportSubmit} className="space-y-3">
                <textarea
                  rows={8}
                  required
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Cole sua dieta, treino ou conversa do Gemini aqui..."
                  className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 p-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                />

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowImport(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={busyAction === "import"}>
                    {busyAction === "import" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      {busyAction === "import"
                        ? "Estruturando..."
                        : "Extrair e Estruturar com IA"}
                    </span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Active & Draft Views */}
      {tab === "diet" ? (
        <div className="space-y-4">
          {currentDiet.drafts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-tertiary">
                Rascunhos Pendentes ({currentDiet.drafts.length})
              </p>
              {currentDiet.drafts.map((draft) => (
                <DietPlanView
                  key={draft.id}
                  plan={draft}
                  isDraft
                  activating={busyAction === `activate-${draft.id}`}
                  onActivate={(id) => handleActivate("diet", id)}
                />
              ))}
            </div>
          )}

          {currentDiet.active ? (
            <DietPlanView plan={currentDiet.active} />
          ) : (
            <Card>
              <CardContent className="p-6 text-center space-y-2">
                <Utensils className="w-8 h-8 text-on-surface-variant mx-auto" />
                <p className="text-sm font-semibold">
                  Nenhum Plano Alimentar ativo
                </p>
                <p className="text-xs text-on-surface-variant">
                  Use &ldquo;Importar Texto&rdquo; para colar sua dieta do
                  Gemini ou clique em &ldquo;Gerar com IA&rdquo;.
                </p>
              </CardContent>
            </Card>
          )}

          {showHistory && currentDiet.archived.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Histórico de Versões ({currentDiet.archived.length})
              </p>
              {currentDiet.archived.map((version) => (
                <DietPlanView key={version.id} plan={version} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {currentTraining.drafts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-tertiary">
                Rascunhos Pendentes ({currentTraining.drafts.length})
              </p>
              {currentTraining.drafts.map((draft) => (
                <TrainingPlanView
                  key={draft.id}
                  plan={draft}
                  isDraft
                  activating={busyAction === `activate-${draft.id}`}
                  onActivate={(id) => handleActivate("training", id)}
                />
              ))}
            </div>
          )}

          {currentTraining.active ? (
            <TrainingPlanView plan={currentTraining.active} />
          ) : (
            <Card>
              <CardContent className="p-6 text-center space-y-2">
                <Dumbbell className="w-8 h-8 text-on-surface-variant mx-auto" />
                <p className="text-sm font-semibold">
                  Nenhum Plano de Treino ativo
                </p>
                <p className="text-xs text-on-surface-variant">
                  Use &ldquo;Importar Texto&rdquo; para colar sua ficha do
                  Gemini ou clique em &ldquo;Gerar com IA&rdquo;.
                </p>
              </CardContent>
            </Card>
          )}

          {showHistory && currentTraining.archived.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Histórico de Versões ({currentTraining.archived.length})
              </p>
              {currentTraining.archived.map((version) => (
                <TrainingPlanView key={version.id} plan={version} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
