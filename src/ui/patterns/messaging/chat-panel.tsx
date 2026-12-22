"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { ChatSummaryView, MessageView } from "@/shared/contracts/messaging";

const POLL_INTERVAL_MS = 10_000;

interface ThreadPayload {
  messages: MessageView[];
  canSend: boolean;
  active?: boolean;
  blocked?: boolean;
}

/**
 * Chat somente de texto (REQUISITOS §15.1). A entrega é por atualização
 * periódica (a cada 10 s) enquanto a tela está aberta; ver ADR-0021.
 */
export function ChatPanel({ mode }: { mode: "student" | "trainer" }) {
  const [selected, setSelected] = useState<string | null>(null);

  const chats = useQuery({
    queryKey: [mode, "chats"],
    queryFn: () =>
      apiRequest<{ chats: ChatSummaryView[] }>(mode === "student" ? "/me/chats" : "/trainer/chats"),
    refetchInterval: POLL_INTERVAL_MS,
  });
  useSessionGuard(chats.error);

  if (chats.isPending) return <LoadingState title="Carregando conversas…" />;
  if (chats.isError)
    return (
      <ErrorState
        action={
          <Button variant="outline" onClick={() => chats.refetch()}>
            Tentar novamente
          </Button>
        }
      />
    );

  const list = chats.data.chats;
  if (list.length === 0) {
    return (
      <EmptyState
        title="Nenhuma conversa ainda"
        description={
          mode === "student"
            ? "As conversas aparecem depois que você se conecta a um personal."
            : "As conversas aparecem para cada aluno com vínculo ativo."
        }
      />
    );
  }

  const current =
    list.find((c) => (mode === "student" ? c.trainerId : c.studentId) === selected) ?? list[0];
  const counterpartId = current
    ? mode === "student"
      ? current.trainerId
      : current.studentId
    : null;

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
      <ul className="flex flex-col gap-2" aria-label="Conversas">
        {list.map((chat) => {
          const id = mode === "student" ? chat.trainerId : chat.studentId;
          const name = mode === "student" ? chat.trainerName : chat.studentName;
          const isCurrent = id === counterpartId;
          return (
            <li key={`${chat.trainerId}:${chat.studentId}`}>
              <button
                type="button"
                onClick={() => setSelected(id)}
                aria-current={isCurrent ? "true" : undefined}
                className={`flex w-full flex-col gap-1 rounded-md border p-3 text-left ${isCurrent ? "border-primary" : ""}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{name ?? "Usuário"}</span>
                  {chat.blocked ? <Badge variant="outline">Bloqueado</Badge> : null}
                  {!chat.blocked && !chat.active ? (
                    <Badge variant="outline">Encerrado</Badge>
                  ) : null}
                </span>
                {chat.lastMessagePreview ? (
                  <span className="text-muted-foreground truncate text-sm">
                    {chat.lastMessagePreview}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-sm">Sem mensagens</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {counterpartId ? (
        <Thread key={counterpartId} mode={mode} counterpartId={counterpartId} />
      ) : null}
    </div>
  );
}

function Thread({ mode, counterpartId }: { mode: "student" | "trainer"; counterpartId: string }) {
  const queryClient = useQueryClient();
  const key = [mode, "thread", counterpartId];
  const path =
    mode === "student"
      ? `/me/chats/${counterpartId}/messages`
      : `/trainer/students/${counterpartId}/messages`;

  const thread = useQuery({
    queryKey: key,
    queryFn: () => apiRequest<ThreadPayload>(path),
    refetchInterval: POLL_INTERVAL_MS,
  });
  useSessionGuard(thread.error);

  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: (text: string) => apiRequest(path, { method: "POST", body: { body: text } }),
    onSuccess: () => {
      setBody("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: [mode, "chats"] });
    },
    onError: (cause) =>
      setError(
        cause instanceof ApiError ? cause.message : "Não foi possível enviar. Tente novamente.",
      ),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = body.trim();
    if (text) send.mutate(text);
  }

  if (thread.isPending) return <LoadingState title="Carregando mensagens…" />;
  if (thread.isError)
    return (
      <ErrorState
        action={
          <Button variant="outline" onClick={() => thread.refetch()}>
            Tentar novamente
          </Button>
        }
      />
    );

  const { messages, canSend } = thread.data;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4">
        <div
          className="flex max-h-[60vh] min-h-48 flex-col gap-2 overflow-y-auto"
          role="log"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <p className="text-muted-foreground text-sm">Nenhuma mensagem ainda.</p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[80%] rounded-md px-3 py-2 text-sm ${m.mine ? "bg-primary text-primary-foreground self-end" : "bg-muted self-start"}`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className="mt-1 text-xs opacity-70">
                  {new Date(m.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                </p>
              </div>
            ))
          )}
        </div>

        {canSend ? (
          <form onSubmit={submit} className="flex gap-2">
            <label htmlFor="chat-body" className="sr-only">
              Mensagem
            </label>
            <textarea
              id="chat-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={2000}
              rows={2}
              className="bg-transparent flex-1 rounded-md border p-2 text-sm"
              placeholder="Escreva uma mensagem"
            />
            <Button type="submit" disabled={send.isPending || body.trim() === ""}>
              Enviar
            </Button>
          </form>
        ) : (
          <p className="text-muted-foreground text-sm">
            Esta conversa está somente para leitura. Novas mensagens não podem ser enviadas, porque
            o vínculo foi encerrado ou o aluno está bloqueado.
          </p>
        )}
        <FormAlert message={error} />
      </CardContent>
    </Card>
  );
}
