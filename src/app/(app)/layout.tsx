import type { ReactNode } from "react";
import { AppShell } from "@/ui/patterns/shell/app-shell";

/** Área logada: personal e aluno compartilham a moldura, com navegação por papel. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
