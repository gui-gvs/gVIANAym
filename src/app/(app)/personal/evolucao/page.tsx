import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerEvolutionPage } from "@/ui/patterns/trainer/trainer-pages";

export default function TrainerEvolutionRoute() {
  return (
    <PageShell title="Evolução" description="Medidas e metas dos seus alunos ativos." wide>
      <TrainerEvolutionPage />
    </PageShell>
  );
}
