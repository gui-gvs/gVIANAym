import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { PasswordResetRequestForm } from "@/ui/patterns/auth/password-reset-forms";

export default function PasswordResetPage() {
  return (
    <PageShell
      title="Recuperar senha"
      description="Enviaremos um código para o e-mail de uma conta confirmada."
    >
      <PasswordResetRequestForm />
    </PageShell>
  );
}
