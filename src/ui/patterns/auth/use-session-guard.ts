"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@/shared/http/api-client";

/**
 * Se a API responder que não há sessão, leva o usuário ao login. A proteção
 * real está no servidor; isto só evita deixar a tela em erro (AGENTS §7).
 */
export function useSessionGuard(error: unknown): void {
  const router = useRouter();
  useEffect(() => {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
      router.replace("/entrar");
    }
  }, [error, router]);
}
