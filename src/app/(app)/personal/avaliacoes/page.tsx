import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerReviewsPage } from "@/ui/patterns/trainer/trainer-pages";

export default function TrainerReviewsRoute() {
  return (
    <PageShell
      title="Avaliações"
      description="Avaliações recebidas dos alunos e suas respostas."
      wide
    >
      <TrainerReviewsPage />
    </PageShell>
  );
}
