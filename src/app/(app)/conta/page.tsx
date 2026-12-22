import { PageShell } from "@/ui/patterns/auth/auth-shell";
import { AccountDashboard } from "@/ui/patterns/account/account-dashboard";

export default function AccountPage() {
  return (
    <PageShell title="Minha conta" description="Perfil, segurança e sessões." wide>
      <AccountDashboard />
    </PageShell>
  );
}
