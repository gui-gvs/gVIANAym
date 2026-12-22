import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerStudentsPanel } from "@/ui/patterns/relationships/trainer-students-panel";

const linkClass =
  "inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted";

export default function TrainerStudentsPage() {
  return (
    <PageShell
      title="Alunos"
      description="Alunos com vínculo ativo, código de conexão e bloqueios."
      wide
    >
      <div className="flex flex-col gap-6">
        <nav aria-label="Exportações gerais" className="flex flex-wrap gap-2">
          <a href="/api/v1/trainer/export/students" className={linkClass} download>
            Lista de alunos (CSV)
          </a>
          <a href="/api/v1/trainer/export/reviews" className={linkClass} download>
            Avaliações recebidas (CSV)
          </a>
        </nav>
        <TrainerStudentsPanel />
      </div>
    </PageShell>
  );
}
