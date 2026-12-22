import type { ReactNode } from "react";
import { AreaNav } from "@/ui/patterns/shell/area-nav";

const items = [
  { href: "/personal", label: "Início" },
  { href: "/personal/alunos", label: "Alunos" },
  { href: "/personal/treinos", label: "Treinos" },
  { href: "/personal/biblioteca", label: "Biblioteca" },
  { href: "/personal/grupos", label: "Grupos" },
  { href: "/personal/mensagens", label: "Mensagens" },
  { href: "/conta", label: "Conta" },
];

export default function PersonalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AreaNav title="gVIANAym · Personal" items={items} />
      {children}
    </>
  );
}
