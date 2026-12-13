"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HeartPulse,
  Save,
  ShieldAlert,
  Target,
  User,
  Utensils,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ACTIVITY_LEVEL_LABELS,
  BIOLOGICAL_SEX_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  PRIMARY_GOAL_LABELS,
  TRAINING_LOCATION_LABELS,
  activityLevelValues,
  biologicalSexValues,
  experienceLevelValues,
  primaryGoalValues,
  trainingLocationValues,
  type HealthProfileDTO,
} from "@/lib/domain/health-profile";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 0, label: "Corpo", icon: User },
  { id: 1, label: "Objetivo", icon: Target },
  { id: 2, label: "Rotina", icon: Clock },
  { id: 3, label: "Dieta", icon: Utensils },
  { id: 4, label: "Saúde", icon: HeartPulse },
] as const;

const INPUT_CLS =
  "w-full h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary";

const TEXTAREA_CLS =
  "w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 p-3 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary resize-y";

function emptyForm(initial: HealthProfileDTO | null) {
  return {
    age: initial?.age?.toString() ?? "",
    biologicalSex: initial?.biologicalSex ?? "",
    heightCm: initial?.heightCm?.toString() ?? "",
    currentWeightKg: initial?.currentWeightKg?.toString() ?? "",
    bodyFatPercent: initial?.bodyFatPercent?.toString() ?? "",
    waistCm: initial?.waistCm?.toString() ?? "",
    primaryGoal: initial?.primaryGoal ?? "",
    targetWeightKg: initial?.targetWeightKg?.toString() ?? "",
    desiredPace: initial?.desiredPace ?? "",
    motivation: initial?.motivation ?? "",
    wakeTime: initial?.wakeTime ?? "",
    sleepTime: initial?.sleepTime ?? "",
    workActivityLevel: initial?.workActivityLevel ?? "",
    trainingDaysPerWeek: initial?.trainingDaysPerWeek?.toString() ?? "",
    preferredTrainingTime: initial?.preferredTrainingTime ?? "",
    trainingDurationMinutes: initial?.trainingDurationMinutes?.toString() ?? "",
    trainingLocation: initial?.trainingLocation ?? "",
    equipmentNotes: initial?.equipmentNotes ?? "",
    mealsPerDay: initial?.mealsPerDay?.toString() ?? "",
    mealTimesNote: initial?.mealTimesNote ?? "",
    allergies: initial?.allergies ?? "",
    dislikedFoods: initial?.dislikedFoods ?? "",
    favoriteFoods: initial?.favoriteFoods ?? "",
    cookingStyle: initial?.cookingStyle ?? "",
    budgetTier: initial?.budgetTier ?? "",
    eatingOutFrequency: initial?.eatingOutFrequency ?? "",
    supplements: initial?.supplements ?? "",
    experienceLevel: initial?.experienceLevel ?? "",
    injuriesLimitations: initial?.injuriesLimitations ?? "",
    cardioPreference: initial?.cardioPreference ?? "",
    communicationToneNote: initial?.communicationToneNote ?? "",
    acceptDisclaimer: Boolean(initial?.disclaimerAcceptedAt),
  };
}

function toNullableNumber(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function HealthProfileWizard({
  initialProfile,
}: {
  initialProfile: HealthProfileDTO | null;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => emptyForm(initialProfile));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const alreadyAccepted = Boolean(initialProfile?.disclaimerAcceptedAt);

  function updateField<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(redirectAfter = false) {
    setSaving(true);
    setMessage(null);

    try {
      const payload = {
        age: toNullableNumber(form.age),
        biologicalSex: form.biologicalSex || null,
        heightCm: toNullableNumber(form.heightCm),
        currentWeightKg: toNullableNumber(form.currentWeightKg),
        bodyFatPercent: toNullableNumber(form.bodyFatPercent),
        waistCm: toNullableNumber(form.waistCm),
        primaryGoal: form.primaryGoal || null,
        targetWeightKg: toNullableNumber(form.targetWeightKg),
        desiredPace: form.desiredPace,
        motivation: form.motivation,
        wakeTime: form.wakeTime,
        sleepTime: form.sleepTime,
        workActivityLevel: form.workActivityLevel || null,
        trainingDaysPerWeek: toNullableNumber(form.trainingDaysPerWeek),
        preferredTrainingTime: form.preferredTrainingTime,
        trainingDurationMinutes: toNullableNumber(form.trainingDurationMinutes),
        trainingLocation: form.trainingLocation || null,
        equipmentNotes: form.equipmentNotes,
        mealsPerDay: toNullableNumber(form.mealsPerDay),
        mealTimesNote: form.mealTimesNote,
        allergies: form.allergies,
        dislikedFoods: form.dislikedFoods,
        favoriteFoods: form.favoriteFoods,
        cookingStyle: form.cookingStyle,
        budgetTier: form.budgetTier,
        eatingOutFrequency: form.eatingOutFrequency,
        supplements: form.supplements,
        experienceLevel: form.experienceLevel || null,
        injuriesLimitations: form.injuriesLimitations,
        cardioPreference: form.cardioPreference,
        communicationToneNote: form.communicationToneNote,
        acceptDisclaimer: form.acceptDisclaimer || alreadyAccepted,
      };

      const res = await fetch("/api/health-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Erro ao salvar Perfil de Saúde.",
        });
        return;
      }

      setMessage({
        type: "ok",
        text: "Perfil de Saúde salvo com sucesso! O Mentor já usará esses dados.",
      });
      router.refresh();
      if (redirectAfter) {
        router.push("/planos");
      }
    } catch {
      setMessage({
        type: "error",
        text: "Falha de comunicação com o servidor.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Stepper Bar */}
      <div className="grid grid-cols-5 gap-1.5 p-1 bg-surface-container-lowest rounded-xl border border-outline-variant/40">
        {STEPS.map((item) => {
          const Icon = item.icon;
          const active = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[10px] font-semibold transition-all",
                active
                  ? "bg-surface-container-high text-primary shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {message && (
        <div
          className={cn(
            "rounded-lg px-3 py-2.5 text-xs border flex items-center gap-2",
            message.type === "ok"
              ? "bg-primary/10 border-primary/30 text-primary"
              : "bg-error/10 border-error/30 text-error"
          )}
        >
          {message.type === "ok" && <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      <Card>
        <CardContent className="p-4 md:p-5 space-y-4">
          {step === 0 && (
            <>
              <div>
                <h2 className="text-base font-semibold">Corpo e Dados Básicos</h2>
                <p className="text-xs text-on-surface-variant">
                  Usados pelo Mentor para estimar gasto energético e metas.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Idade (anos)
                  </span>
                  <input
                    type="number"
                    className={INPUT_CLS}
                    placeholder="Ex: 30"
                    value={form.age}
                    onChange={(e) => updateField("age", e.target.value)}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Sexo biológico
                  </span>
                  <select
                    className={INPUT_CLS}
                    value={form.biologicalSex}
                    onChange={(e) => updateField("biologicalSex", e.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {biologicalSexValues.map((v) => (
                      <option key={v} value={v}>
                        {BIOLOGICAL_SEX_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Altura (cm)
                  </span>
                  <input
                    type="number"
                    className={INPUT_CLS}
                    placeholder="Ex: 178"
                    value={form.heightCm}
                    onChange={(e) => updateField("heightCm", e.target.value)}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Peso atual (kg)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={INPUT_CLS}
                    placeholder="Ex: 82,5"
                    value={form.currentWeightKg}
                    onChange={(e) =>
                      updateField("currentWeightKg", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    % Gordura (opcional)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={INPUT_CLS}
                    placeholder="Ex: 18"
                    value={form.bodyFatPercent}
                    onChange={(e) =>
                      updateField("bodyFatPercent", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Cintura (cm, opcional)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={INPUT_CLS}
                    placeholder="Ex: 88"
                    value={form.waistCm}
                    onChange={(e) => updateField("waistCm", e.target.value)}
                  />
                </label>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h2 className="text-base font-semibold">Objetivo e Prazo</h2>
                <p className="text-xs text-on-surface-variant">
                  Seu norte principal — sempre presente no contexto do Mentor.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Objetivo principal
                  </span>
                  <select
                    className={INPUT_CLS}
                    value={form.primaryGoal}
                    onChange={(e) => updateField("primaryGoal", e.target.value)}
                  >
                    <option value="">Selecionar</option>
                    {primaryGoalValues.map((v) => (
                      <option key={v} value={v}>
                        {PRIMARY_GOAL_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Peso alvo (kg, opcional)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={INPUT_CLS}
                    placeholder="Ex: 76,0"
                    value={form.targetWeightKg}
                    onChange={(e) =>
                      updateField("targetWeightKg", e.target.value)
                    }
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Ritmo ou prazo desejado (opcional)
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: 0,5 kg/semana ou estar bem em 4 meses"
                  value={form.desiredPace}
                  onChange={(e) => updateField("desiredPace", e.target.value)}
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Motivação pessoal (opcional)
                </span>
                <textarea
                  rows={3}
                  className={TEXTAREA_CLS}
                  placeholder="Ex: Mais energia no dia a dia, estética e saúde a longo prazo."
                  value={form.motivation}
                  onChange={(e) => updateField("motivation", e.target.value)}
                />
              </label>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h2 className="text-base font-semibold">Rotina</h2>
                <p className="text-xs text-on-surface-variant">
                  Para o plano encaixar na sua vida real de trabalho e treino.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Acorda às
                  </span>
                  <input
                    type="text"
                    className={INPUT_CLS}
                    placeholder="06:30"
                    value={form.wakeTime}
                    onChange={(e) => updateField("wakeTime", e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Dorme às
                  </span>
                  <input
                    type="text"
                    className={INPUT_CLS}
                    placeholder="23:00"
                    value={form.sleepTime}
                    onChange={(e) => updateField("sleepTime", e.target.value)}
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Atividade no trabalho
                  </span>
                  <select
                    className={INPUT_CLS}
                    value={form.workActivityLevel}
                    onChange={(e) =>
                      updateField("workActivityLevel", e.target.value)
                    }
                  >
                    <option value="">Selecionar</option>
                    {activityLevelValues.map((v) => (
                      <option key={v} value={v}>
                        {ACTIVITY_LEVEL_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Local de treino
                  </span>
                  <select
                    className={INPUT_CLS}
                    value={form.trainingLocation}
                    onChange={(e) =>
                      updateField("trainingLocation", e.target.value)
                    }
                  >
                    <option value="">Selecionar</option>
                    {trainingLocationValues.map((v) => (
                      <option key={v} value={v}>
                        {TRAINING_LOCATION_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Dias de treino / semana
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    className={INPUT_CLS}
                    placeholder="Ex: 5"
                    value={form.trainingDaysPerWeek}
                    onChange={(e) =>
                      updateField("trainingDaysPerWeek", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Duração (min/treino)
                  </span>
                  <input
                    type="number"
                    className={INPUT_CLS}
                    placeholder="Ex: 60"
                    value={form.trainingDurationMinutes}
                    onChange={(e) =>
                      updateField("trainingDurationMinutes", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Horário de treino
                  </span>
                  <input
                    type="text"
                    className={INPUT_CLS}
                    placeholder="Ex: 18:30"
                    value={form.preferredTrainingTime}
                    onChange={(e) =>
                      updateField("preferredTrainingTime", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Refeições por dia
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    className={INPUT_CLS}
                    placeholder="Ex: 4"
                    value={form.mealsPerDay}
                    onChange={(e) => updateField("mealsPerDay", e.target.value)}
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Equipamentos (se treinar em casa ou limitado)
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: Academia completa ou halteres até 20kg"
                  value={form.equipmentNotes}
                  onChange={(e) =>
                    updateField("equipmentNotes", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Horários das refeições (opcional)
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: Café 07:30, Almoço 12:30, Lanche 16:30, Jantar 20:30"
                  value={form.mealTimesNote}
                  onChange={(e) => updateField("mealTimesNote", e.target.value)}
                />
              </label>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h2 className="text-base font-semibold">
                  Preferências Alimentares
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Alimentos do seu dia a dia brasileiro e restrições.
                </p>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Alergias ou intolerâncias
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: Intolerância à lactose, alergia a amendoim"
                  value={form.allergies}
                  onChange={(e) => updateField("allergies", e.target.value)}
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Alimentos que NÃO gosta
                </span>
                <textarea
                  rows={2}
                  className={TEXTAREA_CLS}
                  placeholder="Ex: Fígado, abobrinha, beterraba..."
                  value={form.dislikedFoods}
                  onChange={(e) => updateField("dislikedFoods", e.target.value)}
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Alimentos favoritos / base da dieta
                </span>
                <textarea
                  rows={2}
                  className={TEXTAREA_CLS}
                  placeholder="Ex: Arroz, feijão, frango, ovo, tapioca, banana, aveia, patinho..."
                  value={form.favoriteFoods}
                  onChange={(e) => updateField("favoriteFoods", e.target.value)}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Estilo de preparo
                  </span>
                  <input
                    type="text"
                    className={INPUT_CLS}
                    placeholder="Ex: Marmitas para a semana"
                    value={form.cookingStyle}
                    onChange={(e) =>
                      updateField("cookingStyle", e.target.value)
                    }
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Orçamento (opcional)
                  </span>
                  <input
                    type="text"
                    className={INPUT_CLS}
                    placeholder="Ex: Moderado / econômico"
                    value={form.budgetTier}
                    onChange={(e) => updateField("budgetTier", e.target.value)}
                  />
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Frequência de refeições fora de casa / livre
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: 1 a 2 refeições livres no fim de semana"
                  value={form.eatingOutFrequency}
                  onChange={(e) =>
                    updateField("eatingOutFrequency", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Suplementos atuais (opcional)
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: Whey protein, creatina 5g"
                  value={form.supplements}
                  onChange={(e) => updateField("supplements", e.target.value)}
                />
              </label>
            </>
          )}

          {step === 4 && (
            <>
              <div>
                <h2 className="text-base font-semibold">Histórico e Saúde</h2>
                <p className="text-xs text-on-surface-variant">
                  Experiência, limitações físicas e como prefere ser cobrado.
                </p>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Experiência em musculação / treino
                </span>
                <select
                  className={INPUT_CLS}
                  value={form.experienceLevel}
                  onChange={(e) =>
                    updateField("experienceLevel", e.target.value)
                  }
                >
                  <option value="">Selecionar</option>
                  {experienceLevelValues.map((v) => (
                    <option key={v} value={v}>
                      {EXPERIENCE_LEVEL_LABELS[v]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Lesões, dores ou limitações
                </span>
                <textarea
                  rows={2}
                  className={TEXTAREA_CLS}
                  placeholder="Ex: Desconforto no joelho direito ao agachar fundo."
                  value={form.injuriesLimitations}
                  onChange={(e) =>
                    updateField("injuriesLimitations", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Preferência de cardio
                </span>
                <input
                  type="text"
                  className={INPUT_CLS}
                  placeholder="Ex: Esteira inclinada 20 min pós-treino ou bicicleta"
                  value={form.cardioPreference}
                  onChange={(e) =>
                    updateField("cardioPreference", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-on-surface-variant">
                  Preferências de comunicação com o Mentor (opcional)
                </span>
                <textarea
                  rows={2}
                  className={TEXTAREA_CLS}
                  placeholder="Ex: Direto, prático e sincero quando eu fugir da dieta."
                  value={form.communicationToneNote}
                  onChange={(e) =>
                    updateField("communicationToneNote", e.target.value)
                  }
                />
              </label>

              <div className="rounded-lg bg-tertiary/10 border border-tertiary/30 p-3 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-tertiary mt-0.5 flex-shrink-0" />
                <div className="space-y-2 text-xs text-on-surface-variant">
                  <p>
                    <strong className="text-on-surface">Aviso importante:</strong>{" "}
                    o My Healthy Mentor é uma ferramenta de apoio com IA e não
                    substitui orientação médica, nutricional (CRN) ou de educação
                    física (CREF).
                  </p>
                  <label className="flex items-center gap-2 text-on-surface font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.acceptDisclaimer || alreadyAccepted}
                      onChange={(e) =>
                        updateField("acceptDisclaimer", e.target.checked)
                      }
                      className="rounded border-outline-variant accent-primary"
                    />
                    <span>Li e compreendi este aviso</span>
                  </label>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigation & Save Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Anterior</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => handleSave(false)}
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Salvando..." : "Salvar"}</span>
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              <span>Próximo</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? "Salvando..." : "Concluir e Ir para Planos"}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
