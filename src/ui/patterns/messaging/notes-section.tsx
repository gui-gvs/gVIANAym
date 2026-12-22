"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { useState, type FormEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { FormField } from "@/ui/patterns/form-field";
import { FormAlert } from "@/ui/patterns/form-feedback";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { NoteView } from "@/shared/contracts/messaging";

const kindLabel: Record<NoteView["kind"], string> = {
  observation: "Observação",
  notice: "Aviso",
};

const visibilityLabel: Record<NoteView["visibility"], string> = {
  private: "Somente eu",
  student: "Visível para o aluno",
};

function messageOf(cause: unknown): string {
  return cause instanceof ApiError ? cause.message : "Não foi possível salvar. Tente novamente.";
}

/** Observações do personal sobre o aluno, com visibilidade por anotação (REQUISITOS §15.2). */
export function TrainerNotesSection({ studentId }: { studentId: string }) {
  const queryClient = useQueryClient();
  const key = ["trainer", "students", studentId, "notes"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => apiRequest<{ notes: NoteView[] }>(`/trainer/students/${studentId}/notes`),
  });
  useSessionGuard(query.error);
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Observações e avisos</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <NoteForm studentId={studentId} onCreated={refresh} />
        {query.isPending ? (
          <LoadingState title="Carregando anotações…" />
        ) : query.isError ? (
          <ErrorState
            action={
              <Button variant="outline" onClick={() => query.refetch()}>
                Tentar novamente
              </Button>
            }
          />
        ) : query.data.notes.length === 0 ? (
          <EmptyState title="Nenhuma anotação" description="Registre observações e avisos acima." />
        ) : (
          <ul className="flex flex-col gap-3">
            {query.data.notes.map((note) => (
              <NoteRow key={note.id} note={note} onChanged={refresh} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function NoteForm({ studentId, onCreated }: { studentId: string; onCreated: () => void }) {
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<NoteView["kind"]>("observation");
  const [visibility, setVisibility] = useState<NoteView["visibility"]>("private");
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      apiRequest(`/trainer/students/${studentId}/notes`, {
        method: "POST",
        body: { kind, visibility, body: body.trim() },
      }),
    onSuccess: () => {
      setBody("");
      setError(null);
      onCreated();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <FormField id="note-body" label="Texto">
          <textarea
            className="bg-transparent w-full rounded-md border p-2 text-sm"
            rows={3}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </FormField>
      </div>
      <FormField id="note-kind" label="Tipo">
        <select
          className="h-9 rounded-md border bg-transparent px-3 text-sm"
          value={kind}
          onChange={(e) => setKind(e.target.value as NoteView["kind"])}
        >
          <option value="observation">Observação</option>
          <option value="notice">Aviso (alteração de treino ou recomendação)</option>
        </select>
      </FormField>
      <FormField id="note-visibility" label="Visibilidade">
        <select
          className="h-9 rounded-md border bg-transparent px-3 text-sm"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as NoteView["visibility"])}
        >
          <option value="private">Somente eu</option>
          <option value="student">Visível para o aluno</option>
        </select>
      </FormField>
      <div className="md:col-span-2">
        <FormAlert message={error} />
        <Button type="submit" disabled={create.isPending || body.trim() === ""}>
          Salvar anotação
        </Button>
      </div>
    </form>
  );
}

function NoteRow({ note, onChanged }: { note: NoteView; onChanged: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const archive = useMutation({
    mutationFn: () => apiRequest(`/notes/${note.id}`, { method: "DELETE", body: {} }),
    onSuccess: () => onChanged(),
    onError: (cause) => setError(messageOf(cause)),
  });

  return (
    <li className="flex flex-col gap-2 rounded-md border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{kindLabel[note.kind]}</Badge>
        <Badge variant="outline">{visibilityLabel[note.visibility]}</Badge>
        <span className="text-muted-foreground text-xs">
          {new Date(note.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
        </span>
      </div>
      <p className="whitespace-pre-wrap text-sm">{note.body}</p>
      {note.canEdit ? (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => archive.mutate()}
            disabled={archive.isPending}
          >
            Arquivar
          </Button>
        </div>
      ) : null}
      <FormAlert message={error} />
    </li>
  );
}

/** Avisos e observações que o personal destinou ao aluno (REQUISITOS §15.2). */
export function StudentNotesSection() {
  const query = useQuery({
    queryKey: ["me", "notes"],
    queryFn: () => apiRequest<{ notes: NoteView[] }>("/me/notes"),
  });
  useSessionGuard(query.error);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Avisos do seu personal</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending ? (
          <LoadingState title="Carregando avisos…" />
        ) : query.isError ? (
          <ErrorState />
        ) : query.data.notes.length === 0 ? (
          <EmptyState title="Nenhum aviso" description="Avisos sobre seus treinos aparecem aqui." />
        ) : (
          <ul className="flex flex-col gap-3">
            {query.data.notes.map((note) => (
              <li key={note.id} className="flex flex-col gap-1 rounded-md border p-4">
                <Badge>{kindLabel[note.kind]}</Badge>
                <p className="whitespace-pre-wrap text-sm">{note.body}</p>
                <span className="text-muted-foreground text-xs">
                  {new Date(note.createdAt).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
