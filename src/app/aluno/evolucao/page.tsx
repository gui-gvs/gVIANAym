import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { GoalsSection } from "@/ui/patterns/goals/goals-section";

export default function StudentEvolutionPage() {
  return (
    <PageShell
      title="Evolução e metas"
      description="Registre suas medidas, acompanhe os gráficos e gerencie suas metas."
      wide
    >
      <div className="flex flex-col gap-8">
        <EvolutionSection mode={{ kind: "student" }} />
        <GoalsSection mode={{ kind: "student" }} />
      </div>
    </PageShell>
  );
}
