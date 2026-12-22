import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { GoalsSection } from "@/ui/patterns/goals/goals-section";

export default async function TrainerStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell
      title="Perfil do aluno"
      description="Evolução e metas visíveis com o vínculo ativo."
      wide
    >
      <div className="flex flex-col gap-8">
        <EvolutionSection mode={{ kind: "trainer", studentId: id }} />
        <GoalsSection mode={{ kind: "trainer", studentId: id }} />
      </div>
    </PageShell>
  );
}
