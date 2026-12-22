import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ExportLinks } from "@/ui/patterns/reports/export-links";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { GoalsSection } from "@/ui/patterns/goals/goals-section";
import { TrainerNotesSection } from "@/ui/patterns/messaging/notes-section";
import { StudentWorkoutsSection } from "@/ui/patterns/trainer/student-profile-sections";
import Link from "next/link";
import { Button } from "@/ui/components/button";
import { Eye } from "lucide-react";

export default async function TrainerStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell
      title="Perfil do aluno"
      description="Treinos, evolução, metas e observações visíveis com o vínculo ativo."
      wide
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ExportLinks scope={{ kind: "trainer", studentId: id }} />
          <Button asChild variant="outline">
            <Link href={`/personal/modo-aluno/${id}`}>
              <Eye aria-hidden /> Ver como aluno
            </Link>
          </Button>
        </div>
        <StudentWorkoutsSection studentId={id} />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="min-w-0">
            <EvolutionSection mode={{ kind: "trainer", studentId: id }} />
          </div>
          <aside className="flex flex-col gap-6">
            <GoalsSection mode={{ kind: "trainer", studentId: id }} />
            <TrainerNotesSection studentId={id} />
          </aside>
        </div>
      </div>
    </PageShell>
  );
}
