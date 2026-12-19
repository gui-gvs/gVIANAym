import { Badge } from "@/ui/components/badge";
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
            Fundação técnica
            <Badge variant="outline">Etapa 0</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">
          A base do projeto está configurada. Nenhuma funcionalidade de negócio foi implementada
          ainda: autenticação, perfis, vínculos e demais módulos entram nas próximas etapas.
        </CardContent>
      </Card>
    </main>
  );
}
