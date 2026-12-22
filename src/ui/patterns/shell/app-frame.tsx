"use client";

import { createContext, useContext } from "react";

/**
 * Indica que a página está dentro da área logada (shell com navegação).
 * Nesse caso, o cabeçalho público de entrada/cadastro não aparece.
 */
const AppFrameContext = createContext(false);

export const AppFrameProvider = AppFrameContext.Provider;

export function useInAppFrame(): boolean {
  return useContext(AppFrameContext);
}
