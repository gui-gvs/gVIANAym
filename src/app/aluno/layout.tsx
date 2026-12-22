import type { ReactNode } from "react";
import { AreaNav } from "@/ui/patterns/shell/area-nav";

const items = [
  { href: "/aluno", label: "Início" },
  { href: "/aluno/treinos", label: "Treinos" },
  { href: "/aluno/evolucao", label: "Evolução" },
  { href: "/aluno/grupos", label: "Grupos" },
  { href: "/aluno/mensagens", label: "Mensagens" },
  { href: "/aluno/personais", label: "Personais" },
  { href: "/conta", label: "Conta" },
];

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AreaNav title="gVIANAym · Aluno" items={items} />
      {children}
    </>
  );
}
