"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GlobalSearch } from "@/ui/patterns/shell/global-search";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dumbbell,
  Eye,
  FileText,
  House,
  Library,
  LineChart,
  LogOut,
  MessageSquare,
  Settings,
  Star,
  User,
  Users,
  UsersRound,
  Activity,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { AppFrameProvider } from "@/ui/patterns/shell/app-frame";
import { Logo } from "@/ui/patterns/brand/logo";
import { useSessionGuard } from "@/ui/patterns/auth/use-session-guard";
import { EmptyState, LoadingState } from "@/ui/patterns/state-message";
import { apiRequest } from "@/shared/http/api-client";
import { cn } from "@/shared/lib/utils";

interface SessionContext {
  userId: string;
  fullName: string;
  username: string;
  isTrainer: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Navegação do personal (REQUISITOS §19, Base44 "Layout desktop"). */
const trainerNav: NavItem[] = [
  { href: "/personal", label: "Início", icon: House },
  { href: "/personal/alunos", label: "Alunos", icon: Users },
  { href: "/personal/treinos", label: "Treinos", icon: Dumbbell },
  { href: "/personal/biblioteca", label: "Exercícios", icon: Library },
  { href: "/personal/grupos", label: "Aulas e grupos", icon: UsersRound },
  { href: "/personal/evolucao", label: "Evolução", icon: LineChart },
  { href: "/personal/mensagens", label: "Mensagens", icon: MessageSquare },
  { href: "/personal/avaliacoes", label: "Avaliações", icon: Star },
  { href: "/personal/relatorios", label: "Relatórios", icon: FileText },
  { href: "/personal/modo-aluno", label: "Modo aluno", icon: Eye },
  { href: "/conta", label: "Configurações", icon: Settings },
];

/** Navegação do aluno: barra inferior no celular (Base44 "Layout mobile"). */
const studentNav: NavItem[] = [
  { href: "/aluno", label: "Início", icon: House },
  { href: "/aluno/treinos", label: "Treino", icon: Dumbbell },
  { href: "/aluno/evolucao", label: "Evolução", icon: Activity },
  { href: "/aluno/mensagens", label: "Mensagens", icon: MessageSquare },
  { href: "/conta", label: "Perfil", icon: User },
];

/** Itens extras do aluno, listados no menu do topo em telas largas. */
const studentExtra: NavItem[] = [
  { href: "/aluno/grupos", label: "Grupos", icon: UsersRound },
  { href: "/aluno/personais", label: "Personais", icon: Star },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/personal" || href === "/aluno") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .filter((letter): letter is string => Boolean(letter));
  return (
    (letters[0] ?? "?").toUpperCase() +
    (letters.length > 1 ? (letters.at(-1) ?? "").toUpperCase() : "")
  );
}

function NavLink({
  item,
  pathname,
  compact,
}: {
  item: NavItem;
  pathname: string;
  compact?: boolean;
}) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-white/10",
        compact ? "h-10 flex-col justify-center gap-1 px-1 text-[11px]" : "h-10",
        active ? "bg-white/10 text-white" : "text-white/70",
      )}
    >
      {active && !compact ? (
        <span className="-ml-3 h-6 w-1 rounded-full bg-primary" aria-hidden="true" />
      ) : null}
      <Icon
        className={cn("shrink-0", compact ? "size-5" : "size-4", active ? "text-primary" : "")}
        aria-hidden="true"
      />
      <span className={compact ? "truncate" : ""}>{item.label}</span>
    </Link>
  );
}

function Brand() {
  return (
    <Link href="/" aria-label="gVIANAym, início" className="flex items-center gap-2">
      <Logo size="sm" />
    </Link>
  );
}

/**
 * Moldura da área logada. Personal: barra lateral fixa no desktop e menu
 * horizontal no celular. Aluno: coluna central com barra inferior no celular.
 * A navegação é só visual; cada página continua protegida pelo servidor.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const inWorkoutSession = /^\/aluno\/treinos\/[^/]+$/.test(pathname);
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ["me", "context"],
    queryFn: () => apiRequest<SessionContext>("/me/context"),
    staleTime: 60_000,
  });
  useSessionGuard(session.error);

  const logout = useMutation({
    mutationFn: () => apiRequest("/auth/logout", { method: "POST", body: {} }),
    onSettled: () => {
      queryClient.clear();
      router.replace("/entrar");
    },
  });

  if (session.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState title="Carregando sua área…" />
      </div>
    );
  }
  if (session.isError) {
    return (
      <div className="p-6">
        <EmptyState
          title="Não foi possível carregar sua sessão."
          description="Tente atualizar a página."
        />
      </div>
    );
  }

  const me = session.data;

  if (me.isTrainer) {
    return (
      <AppFrameProvider value>
        <div className="flex min-h-screen">
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-white/10 bg-[#101010] p-4 md:flex">
            <Brand />
            <nav aria-label="Principal" className="flex flex-col gap-1">
              {trainerNav.map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </nav>
            <div className="mt-auto flex items-center gap-3 border-t border-white/10 pt-4">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold">
                {initialsOf(me.fullName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{me.fullName}</p>
                <p className="truncate text-xs text-white/60">Personal</p>
              </div>
              <button
                type="button"
                onClick={() => logout.mutate()}
                aria-label="Sair"
                className="rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 md:hidden">
              <Brand />
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold">
                {initialsOf(me.fullName)}
              </span>
            </header>
            <nav
              aria-label="Principal"
              className="flex gap-1 overflow-x-auto border-b border-white/10 px-3 py-2 md:hidden"
            >
              {trainerNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-md px-3 py-1.5 text-sm",
                    isActive(pathname, item.href) ? "bg-white/10 text-white" : "text-white/70",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 md:px-8">
              <GlobalSearch />
              <Link
                href="/personal/modo-aluno"
                className="hidden shrink-0 items-center gap-2 rounded-md border border-white/15 px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10 sm:inline-flex"
              >
                <Eye aria-hidden className="size-4" /> Modo aluno
              </Link>
            </div>
            <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
          </div>
        </div>
      </AppFrameProvider>
    );
  }

  return (
    <AppFrameProvider value>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-10 border-b border-white/10 bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <Brand />
            <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
              {[...studentNav.slice(0, 4), ...studentExtra].map((item) => (
                <NavLink key={item.href} item={item} pathname={pathname} />
              ))}
            </nav>
            <span
              className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold"
              aria-label={me.fullName}
            >
              {initialsOf(me.fullName)}
            </span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-md flex-1 px-4 pb-28 pt-6 md:max-w-5xl md:pb-12">
          {children}
        </main>
        {/* Na execução do treino a barra de navegação própria ocupa o rodapé. */}
        {inWorkoutSession ? null : (
          <nav
            aria-label="Principal"
            className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 gap-1 border-t border-white/10 bg-[#101010] px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 md:hidden"
          >
            {studentNav.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} compact />
            ))}
          </nav>
        )}
      </div>
    </AppFrameProvider>
  );
}
