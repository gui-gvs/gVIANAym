"use client";

import { useSyncExternalStore } from "react";

/**
 * Verdadeiro só depois que o React hidratou a página. Antes disso, o formulário
 * é HTML puro: um envio nessa janela cairia no envio nativo. Os botões de envio
 * ficam desabilitados até a hidratação, e os formulários declaram `method="post"`,
 * para que senhas nunca apareçam na URL.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
