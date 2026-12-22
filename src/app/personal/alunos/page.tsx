import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerStudentsPanel } from "@/ui/patterns/relationships/trainer-students-panel";

export default function TrainerStudentsPage() {
  return (
    <PageShell
      title="Alunos"
      description="Alunos com vínculo ativo, código de conexão e bloqueios."
      wide
    >
      <TrainerStudentsPanel />
    </PageShell>
  );
}
