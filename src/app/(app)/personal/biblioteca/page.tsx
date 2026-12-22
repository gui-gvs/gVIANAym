import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ExercisesPanel } from "@/ui/patterns/exercises/exercises-panel";

export default function ExerciseLibraryPage() {
  return (
    <PageShell
      title="Biblioteca de exercícios"
      description="Exercícios centrais e particulares, com filtros por grupo muscular."
      wide
    >
      <ExercisesPanel />
    </PageShell>
  );
}
