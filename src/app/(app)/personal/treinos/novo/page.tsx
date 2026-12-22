import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { WorkoutEditor } from "@/ui/patterns/workouts/workout-editor";

export default function NewWorkoutPage() {
  return (
    <PageShell
      title="Novo treino"
      description="Monte o treino com exercícios da sua biblioteca."
      wide
    >
      <WorkoutEditor />
    </PageShell>
  );
}
