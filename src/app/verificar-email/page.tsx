import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { VerifyEmailForm } from "@/ui/patterns/auth/verify-email-form";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;

  return (
    <PageShell
      title="Confirme seu e-mail"
      description="Digite o código enviado para o seu e-mail. Ao confirmar, você entra na sua conta."
    >
      <VerifyEmailForm initialEmail={typeof email === "string" ? email : ""} />
    </PageShell>
  );
}
