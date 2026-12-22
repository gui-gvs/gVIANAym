import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { ExportLinks } from "@/ui/patterns/reports/export-links";
import { EvolutionSection } from "@/ui/patterns/evolution/evolution-section";
import { GoalsSection } from "@/ui/patterns/goals/goals-section";

export default function StudentEvolutionPage() {
  return (
    <PageShell
      title="Evolução e metas"
      description="Registre suas medidas, acompanhe os gráficos e gerencie suas metas."
      wide
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0">
          <EvolutionSection mode={{ kind: "student" }} />
        </div>
        <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
          <GoalsSection mode={{ kind: "student" }} />
          <div className="rounded-xl border p-4">
            <p className="mb-3 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
              Exportar
            </p>
            <ExportLinks scope={{ kind: "student" }} />
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
