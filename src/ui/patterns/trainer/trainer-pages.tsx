"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { EmptyState, ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { ExportLinks } from "@/ui/patterns/reports/export-links";
import { TrainerReviews } from "@/ui/patterns/reviews/trainer-reviews";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { apiRequest } from "@/shared/http/api-client";
import type { TrainerStudentView } from "@/shared/contracts/relationships";

interface SessionContext {
  userId: string;
  fullName: string;
  username: string;
  isTrainer: boolean;
}

const linkClass =
  "inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2";

function useTrainerStudents() {
  const query = useQuery({
    queryKey: ["trainer", "students"],
    queryFn: () => apiRequest<{ students: TrainerStudentView[] }>("/trainer/students"),
  });
  useSessionGuard(query.error);
  return query;
}

function useTrainerContext() {
  const query = useQuery({
    queryKey: ["me", "context"],
    queryFn: () => apiRequest<SessionContext>("/me/context"),
  });
  useSessionGuard(query.error);
  return query;
}

function StudentPicker({
  students,
  value,
  onChange,
}: {
  students: TrainerStudentView[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="flex max-w-sm flex-col gap-1 text-sm font-medium">
      Aluno
      <select
        className="h-10 rounded-md border bg-background px-3 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {students.map((s) => (
          <option key={s.studentId} value={s.studentId}>
            {s.studentName}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Evolução do personal: escolhe um aluno e mostra medidas e metas (mesmos dados da ficha). */
export function TrainerEvolutionPage() {
  const students = useTrainerStudents();
  const [picked, setPicked] = useState<string | null>(null);

  if (students.isPending) return <LoadingState />;
  if (students.isError) return <ErrorState description="Tente atualizar a página." />;
  const active = students.data.students.filter((s) => !s.blocked);
  if (active.length === 0) {
    return (
      <EmptyState
        title="Nenhum aluno ativo"
        description="Quando um aluno vincular com você, a evolução dele aparece aqui."
      />
    );
  }
  const selected = active.find((s) => s.studentId === picked) ?? active[0]!;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <StudentPicker students={active} value={selected.studentId} onChange={setPicked} />
        <Link href={`/personal/alunos/${selected.studentId}`} className={linkClass}>
          Abrir ficha do aluno
        </Link>
      </div>
      <EvolutionSection mode={{ kind: "trainer", studentId: selected.studentId }} />
    </div>
  );
}

/** Avaliações recebidas pelo personal, com a área de resposta. */
export function TrainerReviewsPage() {
  const context = useTrainerContext();
  if (context.isPending) return <LoadingState />;
  if (context.isError) return <ErrorState description="Tente atualizar a página." />;
  return <TrainerReviews trainerId={context.data.userId} />;
}

/** Relatórios: exportações gerais e por aluno (PDF e CSV, gerados no servidor). */
export function TrainerReportsPage() {
  const students = useTrainerStudents();
  const [picked, setPicked] = useState<string | null>(null);

  const generalLinks = [
    { label: "Alunos (CSV)", href: "/api/v1/trainer/export/students" },
    { label: "Avaliações (CSV)", href: "/api/v1/trainer/export/reviews" },
  ];

  if (students.isPending) return <LoadingState />;
  if (students.isError) return <ErrorState description="Tente atualizar a página." />;
  const active = students.data.students.filter((s) => !s.blocked);
  const selected = active.find((s) => s.studentId === picked) ?? active[0];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Exportações gerais</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {generalLinks.map((item) => (
            <a key={item.href} href={item.href} className={linkClass} download>
              {item.label}
            </a>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Relatórios por aluno</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {selected ? (
            <>
              <StudentPicker students={active} value={selected.studentId} onChange={setPicked} />
              <ExportLinks scope={{ kind: "trainer", studentId: selected.studentId }} />
            </>
          ) : (
            <EmptyState
              title="Nenhum aluno ativo"
              description="Os relatórios por aluno ficam disponíveis após o primeiro vínculo."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
