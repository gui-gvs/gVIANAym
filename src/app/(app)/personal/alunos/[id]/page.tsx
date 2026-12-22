import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ExportLinks } from "@/ui/patterns/reports/export-links";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { GoalsSection } from "@/ui/patterns/goals/goals-section";
import { TrainerNotesSection } from "@/ui/patterns/messaging/notes-section";

export default async function TrainerStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell
      title="Perfil do aluno"
      description="Evolução, metas e observações visíveis com o vínculo ativo."
      wide
    >
      <div className="flex flex-col gap-8">
        <ExportLinks scope={{ kind: "trainer", studentId: id }} />
        <EvolutionSection mode={{ kind: "trainer", studentId: id }} />
        <GoalsSection mode={{ kind: "trainer", studentId: id }} />
        <TrainerNotesSection studentId={id} />
      </div>
    </PageShell>
  );
}
