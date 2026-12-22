import { Dumbbell } from "lucide-react";

/**
 * Marca provisória do gVIANAym: quadrado vermelho RED CORE com ícone e o nome
 * em duas cores. Será substituída pelo logotipo oficial quando ele for
 * fornecido (ver docs/referencias/base44/INVENTARIO.md, seção 6).
 */
export function Logo({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "size-7 rounded-md" : "size-10 rounded-lg";
  const icon = size === "sm" ? "size-4" : "size-5";
  const text = size === "sm" ? "text-base" : "text-xl";
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`${box} inline-flex items-center justify-center bg-primary text-primary-foreground`}
      >
        <Dumbbell className={icon} />
      </span>
      <span className={`${text} font-semibold tracking-tight`}>
        gVIANA<span className="text-primary">ym</span>
      </span>
    </span>
  );
}
