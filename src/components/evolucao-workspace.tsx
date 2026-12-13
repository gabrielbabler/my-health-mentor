"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Download,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type {
  WeeklyCheckinDTO,
  WeightTrendsSummary,
} from "@/lib/services/checkins";
import { cn } from "@/lib/utils";

function formatKg(val: number | null, withSign = false): string {
  if (val === null) return "—";
  const sign = withSign && val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1).replace(".", ",")} kg`;
}

function WeightChart({ checkins }: { checkins: WeeklyCheckinDTO[] }) {
  const ordered = useMemo(
    () => [...checkins].reverse().slice(-12),
    [checkins]
  );

  if (ordered.length < 2) {
    return (
      <div className="h-36 rounded-lg bg-surface-container-lowest flex items-center justify-center text-xs text-on-surface-variant px-4 text-center">
        Registre pelo menos 2 check-ins para visualizar a curva de peso.
      </div>
    );
  }

  const weights = ordered.map((c) => c.fastingWeightKg);
  const minW = Math.min(...weights) - 0.5;
  const maxW = Math.max(...weights) + 0.5;
  const range = Math.max(maxW - minW, 1);

  const width = 320;
  const height = 120;
  const padX = 16;
  const padY = 16;

  const points = ordered.map((item, idx) => {
    const x =
      padX + (idx / (ordered.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((item.fastingWeightKg - minW) / range) * (height - padY * 2);
    return { x, y, item };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="rounded-lg bg-surface-container-lowest p-3 space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-32 overflow-visible"
        role="img"
        aria-label="Gráfico de evolução do peso em jejum"
      >
        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {points.map((p) => (
          <circle
            key={p.item.id}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill="var(--surface-container-lowest)"
            stroke="var(--primary)"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="flex justify-between text-[10px] text-on-surface-variant px-1">
        <span>{ordered[0].checkinDate}</span>
        <span>{ordered[ordered.length - 1].checkinDate}</span>
      </div>
    </div>
  );
}

export function EvolucaoWorkspace({
  initialCheckins,
  initialTrends,
  todayDate,
}: {
  initialCheckins: WeeklyCheckinDTO[];
  initialTrends: WeightTrendsSummary;
  todayDate: string;
}) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [weightInput, setWeightInput] = useState("");
  const [waistInput, setWaistInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [dateInput, setDateInput] = useState(todayDate);
  const [files, setFiles] = useState<File[]>([]);

  const checkinsWithPhotos = useMemo(
    () => initialCheckins.filter((c) => c.photos.length > 0),
    [initialCheckins]
  );

  const [leftCheckinId, setLeftCheckinId] = useState<string>(
    checkinsWithPhotos[checkinsWithPhotos.length - 1]?.id ?? ""
  );
  const [rightCheckinId, setRightCheckinId] = useState<string>(
    checkinsWithPhotos[0]?.id ?? ""
  );

  const leftCheckin =
    checkinsWithPhotos.find((c) => c.id === leftCheckinId) ??
    checkinsWithPhotos[checkinsWithPhotos.length - 1] ??
    null;
  const rightCheckin =
    checkinsWithPhotos.find((c) => c.id === rightCheckinId) ??
    checkinsWithPhotos[0] ??
    null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("fastingWeightKg", weightInput);
      formData.append("waistCm", waistInput);
      formData.append("notes", notesInput);
      formData.append("checkinDate", dateInput);

      const angleLabels = ["Frente", "Lado", "Costas"];
      files.slice(0, 3).forEach((file, idx) => {
        formData.append("photos", file);
        formData.append("angles", angleLabels[idx] ?? `Foto ${idx + 1}`);
      });

      const res = await fetch("/api/checkins", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao registrar check-in.");
        return;
      }

      setShowModal(false);
      setWeightInput("");
      setWaistInput("");
      setNotesInput("");
      setFiles([]);
      setFeedback(
        data.proposalCreated
          ? "Check-in salvo! O Mentor analisou seus dados e criou uma Proposta de Ajuste em Planos."
          : "Check-in semanal salvo com sucesso!"
      );
      router.refresh();
    } catch {
      setError("Falha de comunicação ao enviar check-in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 py-2">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Check-ins & Fotos Locais
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Evolução</h1>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4" />
          <span>Novo Check-in</span>
        </Button>
      </div>

      {feedback && (
        <div className="rounded-lg bg-primary/10 border border-primary/30 px-3 py-2.5 text-xs text-primary">
          {feedback}
        </div>
      )}

      {/* Weight Trends Summary + Chart */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold">Peso em Jejum</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg bg-surface-container-lowest p-2.5">
              <p className="text-[10px] uppercase font-semibold text-on-surface-variant">
                Atual
              </p>
              <p className="text-base font-bold text-primary">
                {formatKg(initialTrends.latestWeightKg)}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest p-2.5">
              <p className="text-[10px] uppercase font-semibold text-on-surface-variant">
                Delta Semanal
              </p>
              <p className="text-base font-bold">
                {formatKg(initialTrends.previousDeltaKg, true)}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest p-2.5">
              <p className="text-[10px] uppercase font-semibold text-on-surface-variant">
                Média 4 sem
              </p>
              <p className="text-base font-bold text-secondary">
                {formatKg(initialTrends.fourWeekAvgKg)}
              </p>
            </div>
            <div className="rounded-lg bg-surface-container-lowest p-2.5">
              <p className="text-[10px] uppercase font-semibold text-on-surface-variant">
                Desde o início
              </p>
              <p className="text-base font-bold text-tertiary">
                {formatKg(initialTrends.baselineDeltaKg, true)}
              </p>
            </div>
          </div>

          <WeightChart checkins={initialCheckins} />
        </CardContent>
      </Card>

      {/* Side-by-Side Photo Comparator */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-secondary" />
              <h2 className="text-sm font-semibold">Comparador de Fotos</h2>
            </div>
            <span className="text-[10px] font-semibold uppercase text-primary px-2 py-0.5 rounded bg-primary/10">
              100% Local
            </span>
          </div>

          {checkinsWithPhotos.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              Envie fotos em um check-in semanal para comparar sua evolução lado
              a lado (suas fotos ficam salvas apenas no seu servidor).
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <select
                    value={leftCheckin?.id ?? ""}
                    onChange={(e) => setLeftCheckinId(e.target.value)}
                    className="w-full h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-xs"
                  >
                    {checkinsWithPhotos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.checkinDate} ({formatKg(c.fastingWeightKg)})
                      </option>
                    ))}
                  </select>
                  {leftCheckin?.photos[0] && (
                    <div className="relative rounded-lg overflow-hidden bg-surface-container-lowest border border-outline-variant/40 aspect-[3/4]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={leftCheckin.photos[0].url}
                        alt={`Check-in ${leftCheckin.checkinDate}`}
                        className="w-full h-full object-cover"
                      />
                      <a
                        href={`${leftCheckin.photos[0].url}?download=1`}
                        className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80"
                        title="Baixar foto"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <select
                    value={rightCheckin?.id ?? ""}
                    onChange={(e) => setRightCheckinId(e.target.value)}
                    className="w-full h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-xs"
                  >
                    {checkinsWithPhotos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.checkinDate} ({formatKg(c.fastingWeightKg)})
                      </option>
                    ))}
                  </select>
                  {rightCheckin?.photos[0] && (
                    <div className="relative rounded-lg overflow-hidden bg-surface-container-lowest border border-outline-variant/40 aspect-[3/4]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rightCheckin.photos[0].url}
                        alt={`Check-in ${rightCheckin.checkinDate}`}
                        className="w-full h-full object-cover"
                      />
                      <a
                        href={`${rightCheckin.photos[0].url}?download=1`}
                        className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80"
                        title="Baixar foto"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Check-in History */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Histórico ({initialCheckins.length})
        </p>

        {initialCheckins.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-xs text-on-surface-variant">
              Nenhum check-in registrado ainda.
            </CardContent>
          </Card>
        ) : (
          initialCheckins.map((c) => (
            <Card key={c.id}>
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    {c.checkinDate}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-primary">
                      {formatKg(c.fastingWeightKg)}
                    </span>
                    {c.waistCm !== null && (
                      <span className="text-on-surface-variant">
                        • Cintura: {c.waistCm} cm
                      </span>
                    )}
                  </div>
                </div>

                {c.notes && (
                  <p className="text-xs text-on-surface-variant">{c.notes}</p>
                )}

                {c.aiReviewPtBr && (
                  <div className="rounded-lg bg-surface-container-low p-3 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-primary flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Análise do Mentor</span>
                    </p>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {c.aiReviewPtBr}
                    </p>
                  </div>
                )}

                {c.photos.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pt-1">
                    {c.photos.map((photo) => (
                      <a
                        key={photo.id}
                        href={`${photo.url}?download=1`}
                        className={cn(
                          "w-16 h-20 rounded-lg overflow-hidden border border-outline-variant/40 flex-shrink-0"
                        )}
                        title="Baixar foto"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={photo.angleLabel ?? "Foto"}
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* New Check-in Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <Card className="w-full sm:max-w-md rounded-b-none sm:rounded-xl">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Novo Check-in Semanal</h2>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Data
                    </span>
                    <input
                      type="date"
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-2.5 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Peso em jejum (kg) *
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      required
                      placeholder="Ex: 80,5"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-full h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-3 text-sm"
                    />
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Cintura (cm, opcional)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Ex: 86,0"
                    value={waistInput}
                    onChange={(e) => setWaistInput(e.target.value)}
                    className="w-full h-10 rounded-lg bg-surface-container-lowest border border-outline-variant/60 px-3 text-sm"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Fotos de evolução (até 3, 100% locais)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) =>
                      setFiles(Array.from(e.target.files ?? []).slice(0, 3))
                    }
                    className="w-full text-xs text-on-surface-variant file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-surface-container-high file:text-on-surface file:text-xs file:font-semibold"
                  />
                  {files.length > 0 && (
                    <p className="text-[11px] text-primary">
                      {files.length} foto(s) selecionada(s) — serão convertidas
                      para WebP sem metadados EXIF/GPS.
                    </p>
                  )}
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Notas da semana (energia, sono, fome)
                  </span>
                  <textarea
                    rows={3}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="Como se sentiu esta semana?"
                    className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/60 p-3 text-sm resize-none"
                  />
                </label>

                {error && <p className="text-xs text-error">{error}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setShowModal(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting && (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    )}
                    <span>{submitting ? "Salvando..." : "Salvar Check-in"}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
