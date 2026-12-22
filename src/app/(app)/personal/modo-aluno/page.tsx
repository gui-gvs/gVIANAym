import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { StudentPreviewPicker } from "@/ui/patterns/trainer/student-preview";

export default function StudentModePickerPage() {
  return (
    <PageShell
      title="Modo aluno"
      description="Veja a experiência do aluno sem executar ações em nome dele."
      wide
    >
      <StudentPreviewPicker />
    </PageShell>
  );
}
