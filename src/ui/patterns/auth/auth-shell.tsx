"use client";

import Link from "next/link";
import { useInAppFrame } from "@/ui/patterns/shell/app-frame";
import type { ReactNode } from "react";
import { Logo } from "@/ui/patterns/brand/logo";

/**
 * Moldura das telas de autenticação. Telas estreitas (entrar, cadastro,
 * recuperação) ficam num cartão centralizado sobre fundo escuro, com a marca
 * acima do título, como nas referências do protótipo (docs/referencias/base44).
 * Dentro do aplicativo a moldura é apenas título e descrição.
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

  if (wide) {
    return (
      <div className="flex flex-1 flex-col">
        <header className="border-b border-border">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" aria-label="gVIANAym, página inicial">
              <Logo size="sm" />
            </Link>
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 md:py-12">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
            {description ? <p className="text-muted-foreground">{description}</p> : null}
          </div>
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-40 h-[28rem] bg-[radial-gradient(ellipse_at_top,rgba(215,25,32,0.22),transparent_65%)]"
      />
      <header className="relative">
        <div className="mx-auto flex w-full max-w-md items-center justify-end px-4 py-4">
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
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pt-4 pb-10 md:pt-8">
        <div className="rounded-2xl border border-white/10 bg-[#1a1a1a]/95 p-6 shadow-2xl shadow-black/50 md:p-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <Logo />
            <h1 className="pt-2 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </div>
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
