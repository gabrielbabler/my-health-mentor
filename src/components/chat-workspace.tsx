"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { MentorMessageDTO } from "@/lib/services/mentor";
import { cn } from "@/lib/utils";

const QUICK_PROMPTS = [
  "Vou ter uma refeição livre hoje à noite, como adapto o dia?",
  "Sugerir substituição para o almoço",
  "Preciso adaptar o treino de hoje",
];

export function ChatWorkspace({
  initialMessages,
  telegramConnected,
}: {
  initialMessages: MentorMessageDTO[];
  telegramConnected: boolean;
}) {
  const [messages, setMessages] = useState<MentorMessageDTO[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProposalId, setCreatedProposalId] = useState<string | null>(
    null
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    setCreatedProposalId(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao enviar mensagem.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);
      setInput("");
      if (data.proposal?.id) {
        setCreatedProposalId(data.proposal.id);
      }
    } catch {
      setError("Falha de comunicação com o servidor.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-10.5rem)] md:h-[calc(100dvh-4rem)] py-2">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-outline-variant/40">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            {telegramConnected
              ? "Sincronizado com Telegram"
              : "Conversa Contínua"}
          </p>
          <h1 className="text-xl font-bold tracking-tight">Chat com Mentor</h1>
        </div>
        <span
          className={cn(
            "text-[11px] font-semibold px-2.5 py-1 rounded-full",
            telegramConnected
              ? "bg-primary/15 text-primary"
              : "bg-surface-container-high text-on-surface-variant"
          )}
        >
          {telegramConnected ? "Telegram ativo" : "Somente Web"}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-4 space-y-3">
        {messages.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-primary mx-auto" />
              <p className="text-sm font-semibold">
                Seu Mentor lembra do seu objetivo e plano
              </p>
              <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
                Pergunte sobre substituições de alimentos, adaptações para
                refeição livre ou ajustes de treino. Tudo fica sincronizado com o
                Telegram.
              </p>
            </CardContent>
          </Card>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={cn(
                  "flex flex-col max-w-[85%]",
                  isUser ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <div
                  className={cn(
                    "rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed",
                    isUser
                      ? "bg-primary-container text-on-primary-container rounded-br-sm"
                      : "bg-surface-container text-on-surface border border-outline-variant/40 rounded-bl-sm"
                  )}
                >
                  {msg.content}
                </div>
                <span className="text-[10px] text-on-surface-variant mt-1 px-1">
                  via {msg.channel === "telegram" ? "Telegram" : "Web"}
                </span>
              </div>
            );
          })
        )}

        {createdProposalId && (
          <div className="rounded-lg bg-tertiary/15 border border-tertiary/40 p-3 text-xs flex items-center justify-between gap-2">
            <span className="text-tertiary font-semibold">
              O Mentor criou uma Proposta de Ajuste no seu plano.
            </span>
            <Link
              href="/planos"
              className="px-2.5 py-1 rounded bg-tertiary text-on-tertiary font-bold flex-shrink-0"
            >
              Revisar
            </Link>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-error/10 border border-error/30 p-3 text-xs text-error">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 pt-1">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={sending}
            onClick={() => sendText(chip)}
            className="px-3 py-1.5 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-[11px] font-medium text-on-surface-variant hover:text-on-surface whitespace-nowrap transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
        className="flex gap-2 pt-1"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pergunte ao Mentor..."
          disabled={sending}
          className="flex-1 h-11 rounded-xl bg-surface-container-lowest border border-outline-variant/60 px-3.5 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <Button type="submit" size="icon" className="h-11 w-11" disabled={sending}>
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </Button>
      </form>
    </div>
  );
}
