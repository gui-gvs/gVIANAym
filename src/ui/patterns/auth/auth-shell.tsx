import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Moldura das telas de autenticação. Mobile primeiro: coluna única, que
 * cresce em telas largas. `wide` é usado pela área da conta (desktop primeiro).
 */
export function PageShell({
  title,
  description,
  children,
  wide = false,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <div
          className={`mx-auto flex w-full items-center justify-between px-4 py-3 ${wide ? "max-w-6xl" : "max-w-md"}`}
        >
          <Link href="/" className="font-semibold tracking-tight">
            gVIANAym
          </Link>
          <nav aria-label="Principal" className="flex gap-4 text-sm text-muted-foreground">
            <Link href="/entrar" className="hover:text-foreground">
              Entrar
            </Link>
            <Link href="/cadastro" className="hover:text-foreground">
              Criar conta
            </Link>
          </nav>
        </div>
      </header>
      <main
        className={`mx-auto flex w-full flex-1 flex-col gap-6 px-4 py-8 md:py-12 ${wide ? "max-w-6xl" : "max-w-md"}`}
      >
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {description ? <p className="text-muted-foreground">{description}</p> : null}
        </div>
        {children}
      </main>
    </div>
  );
}
