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
import type { ReviewView, TrainerReviewsView } from "@/shared/contracts/reviews";

function messageOf(cause: unknown): string {
  return cause instanceof ApiError ? cause.message : "Não foi possível salvar. Tente novamente.";
}

function stars(rating: number): string {
  return `${"★".repeat(rating)}${"☆".repeat(5 - rating)}`;
}

/** Perfil público do personal: resumo, avaliações e respostas (REQUISITOS §16). */
export function TrainerReviews({ trainerId }: { trainerId: string }) {
  const queryClient = useQueryClient();
  const key = ["trainers", trainerId, "reviews"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => apiRequest<TrainerReviewsView>(`/trainers/${trainerId}/reviews`),
  });
  useSessionGuard(query.error);
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  if (query.isPending) return <LoadingState title="Carregando perfil…" />;
  if (query.isError)
    return (
      <ErrorState
        action={
          <Button variant="outline" onClick={() => query.refetch()}>
            Tentar novamente
          </Button>
        }
      />
    );

  const view = query.data;
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>{view.trainerName ?? "Personal"}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">
            {view.summary.average === null
              ? "Ainda sem avaliações."
              : `Nota média ${view.summary.average.toLocaleString("pt-BR")} de 5 (${view.summary.count} ${view.summary.count === 1 ? "avaliação" : "avaliações"})`}
          </p>
        </CardContent>
      </Card>

      {view.canReview ? <ReviewForm trainerId={trainerId} onSaved={refresh} /> : null}

      {view.reviews.length === 0 ? (
        <EmptyState
          title="Nenhuma avaliação"
          description="As avaliações dos alunos aparecem aqui."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {view.reviews.map((review) => (
            <ReviewItem
              key={review.id}
              review={review}
              isTrainer={view.isTrainer}
              onChanged={refresh}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewForm({ trainerId, onSaved }: { trainerId: string; onSaved: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () =>
      apiRequest(`/trainers/${trainerId}/reviews`, {
        method: "POST",
        body: { rating, comment: comment.trim() },
      }),
    onSuccess: () => {
      setComment("");
      setError(null);
      onSaved();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Avaliar este personal</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4">
          <FormField id="review-rating" label="Nota">
            <select
              className="h-9 rounded-md border bg-transparent px-3 text-sm"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} — {stars(value)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="review-comment" label="Comentário">
            <textarea
              className="bg-transparent w-full rounded-md border p-2 text-sm"
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              required
            />
          </FormField>
          <FormAlert message={error} />
          <Button type="submit" disabled={save.isPending || comment.trim() === ""}>
            Publicar avaliação
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ReviewItem({
  review,
  isTrainer,
  onChanged,
}: {
  review: ReviewView;
  isTrainer: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState(review.comment);
  const [rating, setRating] = useState(review.rating);
  const [reply, setReply] = useState(review.reply?.body ?? "");
  const [error, setError] = useState<string | null>(null);

  const update = useMutation({
    mutationFn: () =>
      apiRequest(`/reviews/${review.id}`, {
        method: "PATCH",
        body: { rating, comment: comment.trim() },
      }),
    onSuccess: () => {
      setEditing(false);
      setError(null);
      onChanged();
    },
    onError: (cause) => setError(messageOf(cause)),
  });
  const remove = useMutation({
    mutationFn: () => apiRequest(`/reviews/${review.id}`, { method: "DELETE", body: {} }),
    onSuccess: () => onChanged(),
    onError: (cause) => setError(messageOf(cause)),
  });
  const answer = useMutation({
    mutationFn: () =>
      apiRequest(`/reviews/${review.id}/reply`, { method: "PUT", body: { body: reply.trim() } }),
    onSuccess: () => {
      setError(null);
      onChanged();
    },
    onError: (cause) => setError(messageOf(cause)),
  });

  return (
    <li className="flex flex-col gap-3 rounded-md border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span aria-label={`Nota ${review.rating} de 5`}>{stars(review.rating)}</span>
          <span className="text-sm">{review.reviewerInitials}</span>
          {review.mine ? <Badge variant="outline">Sua avaliação</Badge> : null}
        </div>
        <span className="text-muted-foreground text-xs">
          {new Date(review.createdAt).toLocaleDateString("pt-BR", {
            timeZone: "America/Sao_Paulo",
          })}
        </span>
      </div>

      {editing ? (
        <div className="grid gap-3">
          <select
            className="h-9 w-32 rounded-md border bg-transparent px-3 text-sm"
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
            aria-label="Nota"
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <textarea
            className="bg-transparent w-full rounded-md border p-2 text-sm"
            rows={3}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            aria-label="Comentário"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => update.mutate()}
              disabled={update.isPending || comment.trim() === ""}
            >
              Salvar
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-wrap text-sm">{review.comment}</p>
      )}

      {review.mine && !editing ? (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Editar
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            Remover
          </Button>
        </div>
      ) : null}

      {review.reply ? (
        <div className="bg-muted rounded-md p-3 text-sm">
          <p className="text-xs font-medium">Resposta do personal</p>
          <p className="whitespace-pre-wrap">{review.reply.body}</p>
        </div>
      ) : null}

      {isTrainer ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={`reply-${review.id}`} className="text-sm font-medium">
            {review.reply ? "Editar resposta" : "Responder publicamente"}
          </label>
          <textarea
            id={`reply-${review.id}`}
            className="bg-transparent w-full rounded-md border p-2 text-sm"
            rows={2}
            maxLength={1000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
          <div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => answer.mutate()}
              disabled={answer.isPending || reply.trim() === ""}
            >
              Publicar resposta
            </Button>
          </div>
        </div>
      ) : null}

      <FormAlert message={error} />
    </li>
  );
}
