import type * as React from "react";
import { Inbox, LoaderCircle, TriangleAlert } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/**
 * Estados de carregamento, vazio e erro (AGENTS §8). Toda tela deve
 * usar estes componentes para os três casos, em vez de textos soltos.
 */

interface StateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

function StateLayout({
  icon,
  title,
  description,
  action,
  className,
  role,
  testId,
}: StateProps & {
  icon: React.ReactNode;
  role: "status" | "alert";
  testId: string;
}) {
  return (
    <div
      role={role}
      data-testid={testId}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-border px-6 py-10 text-center",
        className,
      )}
    >
      <div className="text-muted-foreground">{icon}</div>
      <p className="font-medium text-foreground">{title}</p>
      {description ? <p className="max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ title = "Carregando…", ...rest }: Partial<StateProps>) {
  return (
    <StateLayout
      {...rest}
      title={title}
      role="status"
      testId="state-loading"
      icon={<LoaderCircle className="size-6 animate-spin" aria-hidden="true" />}
    />
  );
}

export function EmptyState({ title, ...rest }: StateProps) {
  return (
    <StateLayout
      {...rest}
      title={title}
      role="status"
      testId="state-empty"
      icon={<Inbox className="size-6" aria-hidden="true" />}
    />
  );
}

export function ErrorState({ title = "Não foi possível carregar.", ...rest }: Partial<StateProps>) {
  return (
    <StateLayout
      {...rest}
      title={title}
      role="alert"
      testId="state-error"
      icon={<TriangleAlert className="size-6 text-primary" aria-hidden="true" />}
    />
  );
}
