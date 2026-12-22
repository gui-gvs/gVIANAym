"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, ShieldCheck, UserRound, MonitorSmartphone, TriangleAlert } from "lucide-react";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent } from "@/ui/components/card";
import { ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ProfileForm } from "@/ui/patterns/account/profile-form";
import { PasswordForm } from "@/ui/patterns/account/password-form";
import { EmailChangeForm } from "@/ui/patterns/account/email-change-form";
import { SessionsPanel } from "@/ui/patterns/account/sessions-panel";
import { DeletionPanel } from "@/ui/patterns/account/deletion-panel";
import { accountKeys } from "@/ui/patterns/account/query-keys";
import { initialsOf } from "@/ui/patterns/shell/app-shell";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AccountView } from "@/shared/contracts/views";

interface SessionContext {
  isTrainer: boolean;
}

const sections = [
  { id: "dados", label: "Dados pessoais", icon: UserRound },
  { id: "seguranca", label: "Segurança", icon: ShieldCheck },
  { id: "sessoes", label: "Sessões ativas", icon: MonitorSmartphone },
  { id: "zona", label: "Exclusão da conta", icon: TriangleAlert },
] as const;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-4">
      <div>
        <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * Configurações e perfil. Desktop: menu de seções ao lado do conteúdo.
 * Celular: cartão de identidade e seções empilhadas, na ordem de uso.
 */
export function AccountDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: accountKeys.account,
    queryFn: () => apiRequest<AccountView>("/users/me"),
  });
  const context = useQuery({
    queryKey: ["me", "context"],
    queryFn: () => apiRequest<SessionContext>("/me/context"),
  });
  const unauthenticated = query.error instanceof ApiError && query.error.status === 401;

  useEffect(() => {
    if (unauthenticated) {
      router.replace("/entrar");
    }
  }, [unauthenticated, router]);

  async function logout() {
    try {
      await apiRequest("/auth/logout", { method: "POST", body: {} });
    } finally {
      router.replace("/entrar");
      router.refresh();
    }
  }

  if (query.isPending || unauthenticated) {
    return <LoadingState title="Carregando sua conta..." />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Não foi possível carregar sua conta."
        description={query.error?.message}
        action={
          <Button variant="outline" onClick={() => query.refetch()}>
            Tentar novamente
          </Button>
        }
      />
    );
  }

  const account = query.data;
  const refresh = () => queryClient.invalidateQueries({ queryKey: accountKeys.account });
  const role = context.data?.isTrainer ? "Personal" : "Aluno";

  return (
    <div className="flex flex-col gap-8">
      <Card className="overflow-hidden border-primary/30">
        <CardContent className="flex flex-col gap-5 bg-gradient-to-r from-primary/20 via-card to-card p-6 sm:flex-row sm:items-center">
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-semibold text-primary-foreground shadow-lg shadow-primary/30"
          >
            {initialsOf(account.fullName)}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs tracking-widest text-primary uppercase">{role}</p>
            <p className="truncate text-xl font-semibold">{account.fullName}</p>
            <p className="truncate text-sm text-muted-foreground">@{account.username}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {account.status === "pending_deletion" ? (
              <Badge variant="destructive">Exclusão pendente</Badge>
            ) : (
              <Badge variant="outline">Conta ativa</Badge>
            )}
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut aria-hidden /> Sair
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Seções da conta" className="lg:sticky lg:top-6">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {sections.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id} className="shrink-0">
                  <a
                    href={`#${item.id}`}
                    className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
                  >
                    <Icon aria-hidden className="size-4" />
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-12">
          <Section
            id="dados"
            title="Dados pessoais"
            description="Nome e usuário exibidos para o seu personal ou seus alunos."
          >
            <ProfileForm
              account={account}
              onSaved={(updated) => queryClient.setQueryData(accountKeys.account, updated)}
            />
          </Section>

          <Section
            id="seguranca"
            title="Segurança"
            description="E-mail de acesso e senha. Trocar a senha encerra as outras sessões."
          >
            <div className="grid gap-6 xl:grid-cols-2">
              <EmailChangeForm onChanged={refresh} />
              <PasswordForm />
            </div>
          </Section>

          <Section
            id="sessoes"
            title="Sessões ativas"
            description="Dispositivos conectados à sua conta. Encerre as que não reconhece."
          >
            <SessionsPanel />
          </Section>

          <Section
            id="zona"
            title="Exclusão da conta"
            description="Ação sensível, com prazo para cancelamento."
          >
            <DeletionPanel account={account} onChanged={refresh} />
          </Section>
        </div>
      </div>
    </div>
  );
}
