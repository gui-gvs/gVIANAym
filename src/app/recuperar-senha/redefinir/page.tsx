import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { PasswordResetConfirmForm } from "@/ui/patterns/auth/password-reset-forms";

export default async function PasswordResetConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <PageShell
      title="Nova senha"
      description="Digite o código recebido e escolha uma nova senha. Todas as sessões abertas serão encerradas."
    >
      <PasswordResetConfirmForm initialEmail={typeof email === "string" ? email : ""} />
    </PageShell>
  );
}
