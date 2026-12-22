"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";

export interface AreaNavItem {
  href: string;
  label: string;
}

/**
 * Navegação entre as áreas do personal e do aluno. Em telas pequenas aparece
 * em barra horizontal rolável; em telas largas, na mesma linha do cabeçalho.
 * O item ativo é indicado também com `aria-current`, não só por cor.
 */
export function AreaNav({ title, items }: { title: string; items: AreaNavItem[] }) {
  const pathname = usePathname();
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
        <p className="font-semibold text-primary">{title}</p>
        <nav aria-label="Principal" className="flex gap-2 overflow-x-auto">
          {items.map((item) => {
            const active =
              pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium hover:bg-muted",
                  active && "bg-muted underline underline-offset-4",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
