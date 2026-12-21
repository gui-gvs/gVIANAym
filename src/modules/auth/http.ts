import type { Actor } from "@/authorization/actor";
import { getAppDeps } from "@/shared/deps";
import { readSessionToken } from "@/modules/auth/cookies";
import { resolveActor } from "@/modules/auth/session";

/** Identifica quem fez a requisição a partir do cookie de sessão. */
export async function currentActor(request: Request): Promise<Actor> {
  return resolveActor(getAppDeps(), readSessionToken(request));
}
