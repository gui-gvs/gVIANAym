import { cn } from "@/shared/lib/utils";

const linkClass =
  "inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2";

interface ExportLinksProps {
  /** Aluno com vínculo ativo (personal) ou o próprio aluno. */
  scope: { kind: "trainer"; studentId: string } | { kind: "student" };
  className?: string;
}

/**
 * Links de exportação (REQUISITOS §17). Os arquivos são gerados no servidor e
 * respeitam as mesmas permissões de leitura; o link apenas dispara o download.
 */
export function ExportLinks({ scope, className }: ExportLinksProps) {
  const base =
    scope.kind === "trainer" ? `/api/v1/trainer/students/${scope.studentId}` : "/api/v1/me";
  const items: Array<{ label: string; href: string }> = [
    { label: "Relatório PDF", href: `${base}/report` },
    { label: "Treinos (CSV)", href: `${base}/export/workouts` },
    { label: "Medidas (CSV)", href: `${base}/export/measurements` },
    { label: "Metas (CSV)", href: `${base}/export/goals` },
    { label: "Frequência (CSV)", href: `${base}/export/frequency` },
  ];
  return (
    <nav aria-label="Exportações" className={cn("flex flex-wrap gap-2", className)}>
      {items.map((item) => (
        <a key={item.href} href={item.href} className={linkClass} download>
          {item.label}
        </a>
      ))}
    </nav>
  );
}
