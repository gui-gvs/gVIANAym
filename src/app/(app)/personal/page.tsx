import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerDashboard } from "@/ui/patterns/dashboard/dashboards";

export default function TrainerHomePage() {
  return (
    <PageShell title="Início" description="Resumo real dos seus alunos, treinos e conversas." wide>
      <TrainerDashboard />
    </PageShell>
  );
}
