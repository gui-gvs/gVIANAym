import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { GroupDetail } from "@/ui/patterns/groups/group-detail";

export default async function TrainerGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell title="Grupo" description="Alunos, comunicados e treinos do grupo." wide>
      <GroupDetail groupId={id} />
    </PageShell>
  );
}
