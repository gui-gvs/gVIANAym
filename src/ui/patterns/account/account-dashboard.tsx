"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { ErrorState, LoadingState } from "@/ui/patterns/state-message";
import { ProfileForm } from "@/ui/patterns/account/profile-form";
import { PasswordForm } from "@/ui/patterns/account/password-form";
import { EmailChangeForm } from "@/ui/patterns/account/email-change-form";
import { SessionsPanel } from "@/ui/patterns/account/sessions-panel";
import { DeletionPanel } from "@/ui/patterns/account/deletion-panel";
import { accountKeys } from "@/ui/patterns/account/query-keys";
import { ApiError, apiRequest } from "@/shared/http/api-client";
import type { AccountView } from "@/shared/contracts/views";

/**
 * Área da conta. Desktop: duas colunas, com perfil e segurança lado a lado.
 * Mobile: uma coluna, na ordem de uso mais frequente.
 */
export function AccountDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: accountKeys.account,
    queryFn: () => apiRequest<AccountView>("/users/me"),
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="font-medium">{account.fullName}</p>
          <p className="text-sm text-muted-foreground">@{account.username}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {account.status === "pending_deletion" ? (
            <Badge variant="destructive">Exclusão pendente</Badge>
          ) : (
            <Badge variant="outline">Conta ativa</Badge>
          )}
          <Button variant="secondary" size="sm" onClick={logout}>
            Sair
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm
          account={account}
          onSaved={(updated) => queryClient.setQueryData(accountKeys.account, updated)}
        />
        <div className="flex flex-col gap-6">
          <EmailChangeForm onChanged={refresh} />
          <PasswordForm />
        </div>
        <SessionsPanel />
        <DeletionPanel account={account} onChanged={refresh} />
      </div>
    </div>
  );
}
