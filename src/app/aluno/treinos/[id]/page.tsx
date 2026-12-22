import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { WorkoutExecution } from "@/ui/patterns/workouts/workout-execution";

export default async function StudentWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell title="Treino" description="Execute o treino e registre cargas e tempo." wide>
      <WorkoutExecution assignmentId={id} />
    </PageShell>
  );
}
