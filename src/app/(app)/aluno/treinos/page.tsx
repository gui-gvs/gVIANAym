import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { StudentWorkoutsPanel } from "@/ui/patterns/workouts/student-workouts-panel";

export default function StudentWorkoutsPage() {
  return (
    <PageShell title="Meus treinos" description="Treinos programados pelos seus personais." wide>
      <StudentWorkoutsPanel />
    </PageShell>
  );
}
