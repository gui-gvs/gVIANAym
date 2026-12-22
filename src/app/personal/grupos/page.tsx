import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { GroupsPanel } from "@/ui/patterns/groups/groups-panel";

export default function TrainerGroupsPage() {
  return (
    <PageShell
      title="Grupos"
      description="Reúna alunos, envie comunicados e atribua treinos ao grupo."
      wide
    >
      <GroupsPanel />
    </PageShell>
  );
}
