/**
 * Regole di accesso "riga per riga": ogni capo, outfit e post appartiene a un utente
 * e solo il proprietario può vederlo o modificarlo. La bacheca si vede solo se il post
 * è condiviso con gli amici o se sei il proprietario.
 *
 * Sono funzioni pure: si possono provare una per una.
 */
import type { Garment, Outfit, Post, User } from "./types";

/* ---------------- limiti di accesso ---------------- */

export const MAX_FAILED_LOGINS = 5;
export const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 30 * 60 * 1000;

/** Attesa crescente: 0 fino a 4 errori, poi 30s, 1m, 2m… fino a 30 minuti. */
export function lockDelayMs(failedLogins: number): number {
  if (!Number.isFinite(failedLogins) || failedLogins < MAX_FAILED_LOGINS) return 0;
  const steps = Math.min(10, Math.floor(failedLogins) - MAX_FAILED_LOGINS);
  return Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** steps);
}

export type Gate = { locked: boolean; waitMs: number };

export function loginGate(
  user: Pick<User, "failedLogins" | "lockedUntil"> | null | undefined,
  now: number
): Gate {
  if (!user?.lockedUntil) return { locked: false, waitMs: 0 };
  const waitMs = user.lockedUntil - now;
  return waitMs > 0 ? { locked: true, waitMs } : { locked: false, waitMs: 0 };
}

export function afterFailure(
  user: Pick<User, "failedLogins"> | null | undefined,
  now: number
): { failedLogins: number; lockedUntil: number | undefined } {
  const failedLogins = (user?.failedLogins ?? 0) + 1;
  const delay = lockDelayMs(failedLogins);
  return { failedLogins, lockedUntil: delay > 0 ? now + delay : undefined };
}

export function afterSuccess(): { failedLogins: number; lockedUntil: undefined } {
  return { failedLogins: 0, lockedUntil: undefined };
}

/* ---------------- permessi sui dati ---------------- */

export function canModify(ownerId: string | null | undefined, actorId: string | null | undefined): boolean {
  return !!actorId && !!ownerId && ownerId === actorId;
}

export function canViewPost(post: Post, viewerId: string | null | undefined): boolean {
  if (!viewerId) return false;
  if (post.userId === viewerId) return true;
  return post.visibility === "friends";
}

export function canInteractWithPost(post: Post, viewerId: string | null | undefined): boolean {
  // "Mi piace" e commenti solo se il post è visibile a chi chiede.
  return canViewPost(post, viewerId);
}

export function visibleGarments(list: Garment[], userId: string | null | undefined): Garment[] {
  if (!userId) return [];
  return list.filter((g) => g.userId === userId);
}

export function visibleOutfits(list: Outfit[], userId: string | null | undefined): Outfit[] {
  if (!userId) return [];
  return list.filter((o) => o.userId === userId);
}

export function visiblePosts(list: Post[], userId: string | null | undefined): Post[] {
  return list.filter((p) => canViewPost(p, userId));
}

/** Un capo può entrare in un outfit o in un post solo se è del proprietario. */
export function allOwned(ids: string[], ownerOf: (id: string) => string | undefined, actorId: string | null | undefined): boolean {
  if (!actorId || !ids.length) return false;
  return ids.every((id) => canModify(ownerOf(id), actorId));
}

/** Sessione valida: token presente e scadenza nel futuro. */
export function sessionValid(
  session: { token?: string; userId?: string; expiresAt?: number } | null | undefined,
  now: number
): boolean {
  return !!session?.token && !!session.userId && typeof session.expiresAt === "number" && session.expiresAt > now;
}
