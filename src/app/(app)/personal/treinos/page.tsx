import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { WorkoutsPanel } from "@/ui/patterns/workouts/workouts-panel";

export default function TrainerWorkoutsPage() {
  return (
    <PageShell
      title="Treinos"
      description="Crie, edite, duplique e atribua treinos aos seus alunos."
      wide
    >
      <WorkoutsPanel />
    </PageShell>
  );
}
