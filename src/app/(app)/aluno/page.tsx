import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { StudentDashboard } from "@/ui/patterns/dashboard/dashboards";

export default function StudentHomePage() {
  return (
    <PageShell title="Início" description="Seus treinos em aberto, avisos e metas." wide>
      <StudentDashboard />
    </PageShell>
  );
}
