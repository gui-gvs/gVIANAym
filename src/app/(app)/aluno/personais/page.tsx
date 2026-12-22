import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { StudentTrainersPanel } from "@/ui/patterns/relationships/student-trainers-panel";

export default function StudentTrainersPage() {
  return (
    <PageShell
      title="Meus personais"
      description="Conecte-se a um personal com o código que ele gerou."
      wide
    >
      <StudentTrainersPanel />
    </PageShell>
  );
}
