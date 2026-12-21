import Link from "next/link";
import { Badge } from "@/ui/components/badge";
import { Button } from "@/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/components/card";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">gVIANAym</h1>
        <p className="text-muted-foreground">Plataforma para personal trainers e alunos.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            Conta e acesso
            <Badge variant="outline">Etapa 1</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-muted-foreground">
          <p>
            Cadastro com confirmação de e-mail, entrada, recuperação de senha e área da conta.
            Perfil, vínculos e demais módulos entram nas próximas etapas.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <Link href="/cadastro">Criar conta</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/entrar">Entrar</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
