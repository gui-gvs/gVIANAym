import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { StudentGroupsPanel } from "@/ui/patterns/groups/student-groups-panel";

export default function StudentGroupsPage() {
  return (
    <PageShell
      title="Meus grupos"
      description="Comunicados e participação nos grupos do seu personal."
      wide
    >
      <StudentGroupsPanel />
    </PageShell>
  );
}
