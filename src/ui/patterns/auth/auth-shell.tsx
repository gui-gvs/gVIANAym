"use client";

import Link from "next/link";
import { useInAppFrame } from "@/ui/patterns/shell/app-frame";
import type { ReactNode } from "react";
import { Logo } from "@/ui/patterns/brand/logo";

/**
 * Moldura das telas de autenticação. Mobile primeiro: coluna única, que
 * cresce em telas largas. `wide` é usado pela área da conta (desktop primeiro).
 * As telas estreitas ficam centralizadas, com a marca acima do título, como no
 * protótipo (docs/referencias/base44/INVENTARIO.md).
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
  if (useInAppFrame()) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {description ? <p className="text-muted-foreground">{description}</p> : null}
        </div>
        {children}
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <div
          className={`mx-auto flex w-full items-center justify-between px-4 py-3 ${wide ? "max-w-6xl" : "max-w-md"}`}
        >
          <Link href="/" aria-label="gVIANAym, página inicial">
            <Logo size="sm" />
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
        <div className={`flex flex-col gap-2 ${wide ? "" : "items-center text-center"}`}>
          {wide ? null : <Logo />}
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
          {description ? <p className="text-muted-foreground">{description}</p> : null}
        </div>
        {children}
      </main>
    </div>
  );
}
