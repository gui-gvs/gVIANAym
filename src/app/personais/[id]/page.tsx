import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerReviews } from "@/ui/patterns/reviews/trainer-reviews";

export default async function TrainerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell
      title="Perfil do personal"
      description="Avaliações públicas e respostas do personal."
      wide
    >
      <TrainerReviews trainerId={id} />
    </PageShell>
  );
}
