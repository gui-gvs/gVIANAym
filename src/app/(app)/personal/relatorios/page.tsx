import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { TrainerReportsPage } from "@/ui/patterns/trainer/trainer-pages";

export default function TrainerReportsRoute() {
  return (
    <PageShell title="Relatórios" description="Exportações em PDF e CSV, geradas no servidor." wide>
      <TrainerReportsPage />
    </PageShell>
  );
}
