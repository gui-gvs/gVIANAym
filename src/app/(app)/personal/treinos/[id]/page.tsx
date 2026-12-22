import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { WorkoutEditor } from "@/ui/patterns/workouts/workout-editor";

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell title="Editar treino" description="Altere o modelo e atribua a seus alunos." wide>
      <WorkoutEditor workoutId={id} />
    </PageShell>
  );
}
