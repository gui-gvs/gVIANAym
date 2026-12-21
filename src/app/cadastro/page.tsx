import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { SignupForm } from "@/ui/patterns/auth/signup-form";

export default function SignupPage() {
  return (
    <PageShell
      title="Criar conta"
      description="Depois do cadastro, enviaremos um código de 6 dígitos para confirmar seu e-mail."
    >
      <SignupForm />
    </PageShell>
  );
}
