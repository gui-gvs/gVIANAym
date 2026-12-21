"use client";

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";
import { Badge } from "@/ui/components/badge";
import { apiRequest } from "@/shared/http/api-client";
import type { DemoMailboxView } from "@/shared/contracts/views";

/**
 * Caixa de entrada simulada (ADR-0014). Mostra os e-mails que a aplicação
 * "enviou" para o endereço, lidos do banco. Nenhum e-mail real sai do sistema.
 * Some quando o servidor não está em modo demo (404) ou o e-mail é inválido.
 */
export function DemoInbox({ email }: { email: string }) {
  const address = email.trim().toLowerCase();
  const query = useQuery({
    queryKey: ["demo-mailbox", address],
    queryFn: () =>
      apiRequest<DemoMailboxView>(`/demo/mailbox?email=${encodeURIComponent(address)}`),
    enabled: address.length > 0,
    retry: false,
    refetchInterval: 5000,
  });

  if (!address || !query.data) {
    return null;
  }

  const messages = query.data.messages;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          Caixa de entrada simulada
          <Badge variant="outline">Demonstração</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <p className="text-muted-foreground">
          Nenhum e-mail real foi enviado. Esta caixa mostra o que seria enviado para {address}.
        </p>

        {messages.length === 0 ? (
          <p>Nenhuma mensagem para este endereço ainda.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {messages.map((message) => {
              const code = message.body.match(/\n\n(\d{6})\n/)?.[1];
              return (
                <li
                  key={message.id}
                  className="flex flex-col gap-2 rounded-md border border-border p-3"
                >
                  <p className="font-medium">{message.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "medium",
                    }).format(new Date(message.createdAt))}
                  </p>
                  {code ? (
                    <p className="text-muted-foreground">
                      Código de confirmação:{" "}
                      <span
                        data-testid="demo-code"
                        className="font-mono text-2xl font-semibold tracking-widest text-foreground"
                      >
                        {code}
                      </span>
                    </p>
                  ) : null}
                  <p className="whitespace-pre-line text-muted-foreground">{message.body}</p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
