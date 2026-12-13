"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Link2Off,
  Loader2,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const WEEKDAY_OPTIONS = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Segunda-feira" },
  { value: 2, label: "Terça-feira" },
  { value: 3, label: "Quarta-feira" },
  { value: 4, label: "Quinta-feira" },
  { value: 5, label: "Sexta-feira" },
  { value: 6, label: "Sábado" },
];

export function TelegramSettingsCard({
  telegramConnected,
  initialSettings,
}: {
  telegramConnected: boolean;
  initialSettings: {
    timezone: string;
    digestEnabled: boolean;
    digestTime: string;
    eveningCheckinEnabled: boolean;
    eveningCheckinTime: string;
    weeklyCheckinEnabled: boolean;
    weeklyCheckinWeekday: number;
    weeklyCheckinTime: string;
  };
}) {
  const router = useRouter();
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState(initialSettings);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateLink() {
    setLinking(true);
    setError(null);
    try {
      const res = await fetch("/api/telegram/link", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao gerar link do Telegram.");
        return;
      }
      setDeepLink(data.deepLink);
    } catch {
      setError("Falha de comunicação.");
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink() {
    setLinking(true);
    setError(null);
    try {
      await fetch("/api/telegram/link", { method: "DELETE" });
      setDeepLink(null);
      router.refresh();
    } finally {
      setLinking(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao salvar horários.");
        return;
      }
      setFeedback("Horários e fuso horário atualizados!");
      router.refresh();
    } catch {
      setError("Falha ao salvar configurações.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Telegram Connection */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Send className="w-4 h-4 text-primary" />
              Bot do Telegram
            </span>
            <span
              className={
                telegramConnected
                  ? "text-xs font-semibold text-primary"
                  : "text-xs font-semibold text-tertiary"
              }
            >
              {telegramConnected ? "Conectado" : "Não conectado"}
            </span>
          </div>

          {telegramConnected ? (
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">
                Você receberá resumos diários e poderá conversar pelo Telegram.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUnlink}
                disabled={linking}
              >
                <Link2Off className="w-3.5 h-3.5" />
                <span>Desvincular</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-on-surface-variant">
                Gere um link único e toque em <strong>Começar / Start</strong>{" "}
                no bot do Telegram para vincular sua conta.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleGenerateLink}
                  disabled={linking}
                >
                  {linking ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>Conectar Telegram</span>
                </Button>

                {deepLink && (
                  <a
                    href={deepLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-primary/15 text-primary text-xs font-semibold hover:bg-primary/20"
                  >
                    <span>Abrir no Telegram</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notification Schedules */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-secondary" />
            <h2 className="text-sm font-semibold">
              Agenda de Notificações (Telegram)
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.digestEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      digestEnabled: e.target.checked,
                    }))
                  }
                  className="accent-primary"
                />
                <span>Resumo Diário (Dieta + Treino)</span>
              </label>
              <input
                type="time"
                value={settings.digestTime}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, digestTime: e.target.value }))
                }
                className="h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-on-surface"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.eveningCheckinEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      eveningCheckinEnabled: e.target.checked,
                    }))
                  }
                  className="accent-primary"
                />
                <span>Check-in Noturno (2 toques)</span>
              </label>
              <input
                type="time"
                value={settings.eveningCheckinTime}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    eveningCheckinTime: e.target.value,
                  }))
                }
                className="h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-on-surface"
              />
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.weeklyCheckinEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      weeklyCheckinEnabled: e.target.checked,
                    }))
                  }
                  className="accent-primary"
                />
                <span>Lembrete Semanal</span>
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={settings.weeklyCheckinWeekday}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      weeklyCheckinWeekday: Number(e.target.value),
                    }))
                  }
                  className="h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-on-surface"
                >
                  {WEEKDAY_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={settings.weeklyCheckinTime}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      weeklyCheckinTime: e.target.value,
                    }))
                  }
                  className="h-8 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-on-surface"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-on-surface-variant">Fuso horário</span>
              <input
                type="text"
                value={settings.timezone}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, timezone: e.target.value }))
                }
                className="h-8 w-44 rounded bg-surface-container-lowest border border-outline-variant/60 px-2 text-on-surface"
              />
            </div>

            {feedback && (
              <p className="text-primary flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{feedback}</span>
              </p>
            )}
            {error && <p className="text-error">{error}</p>}

            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Salvando..." : "Salvar Agenda"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
