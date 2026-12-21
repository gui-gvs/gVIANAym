import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { LoginForm } from "@/ui/patterns/auth/login-form";

export default function LoginPage() {
  return (
    <PageShell title="Entrar" description="Use seu e-mail ou usuário e a senha da conta.">
      <LoginForm />
    </PageShell>
  );
}
