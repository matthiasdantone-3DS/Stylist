import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { clearState, loadState, saveState } from "./db";
import {
  DUMMY_HASH,
  hashPassword,
  randomToken,
  verifyPassword,
} from "./crypto";
import {
  afterFailure,
  afterSuccess,
  canInteractWithPost,
  canModify,
  canViewPost,
  loginGate,
  sessionValid,
  visibleGarments,
  visibleOutfits,
  visiblePosts,
} from "./access";
import { cleanText, isEmail, isHexColor, LIMITS, normalizeEmail, passwordProblem } from "./validate";
import { PATTERNS, STYLES } from "./voto";
import type { AppState, Comment, Garment, Outfit, Post, Session, User } from "./types";
import { emptyState } from "./types";

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Durata sessione: 12 ore. Dopo questo tempo bisogna rientrare. */
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function issueSession(userId: string): Session {
  const now = Date.now();
  return { userId, token: randomToken(), createdAt: now, expiresAt: now + SESSION_TTL_MS };
}

function waitLabel(ms: number): string {
  const sec = Math.ceil(ms / 1000);
  if (sec < 60) return `${sec} secondi`;
  const min = Math.ceil(sec / 60);
  return min === 1 ? "1 minuto" : `${min} minuti`;
}

function permissionError(): Error {
  return new Error("Non hai il permesso per questa operazione.");
}

type Ctx = {
  state: AppState;
  user: User | null;
  session: Session | null;
  ready: boolean;
  register: (email: string, password: string, name: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  addGarments: (list: Omit<Garment, "id" | "userId" | "createdAt">[]) => string[];
  updateGarment: (id: string, patch: Partial<Garment>) => void;
  deleteGarment: (id: string) => void;
  setLaundry: (id: string, weeks: number) => void;
  setWashed: (id: string) => void;
  saveOutfit: (garmentIds: string[], explanation: string, colors: Outfit["colors"]) => Outfit | null;
  deleteOutfit: (id: string) => void;
  sharePost: (input: Omit<Post, "id" | "userId" | "author" | "createdAt" | "likes" | "comments">) => Post | null;
  deletePost: (id: string) => void;
  likePost: (id: string) => void;
  commentPost: (id: string, text: string) => void;
  setPostVisibility: (id: string, visibility: Post["visibility"]) => void;
  deleteAccount: () => Promise<void>;
  exportData: () => string;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [ready, setReady] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    loadState().then((loaded) => {
      if (!alive) return;
      // La sessione scaduta non vale: si torna alla schermata di accesso.
      const session = sessionValid(loaded.session, Date.now()) ? loaded.session : null;
      setState({ ...emptyState, ...loaded, session });
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void saveState(state);
    }, 250);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [state, ready]);

  // Fine sessione automatica alla scadenza.
  useEffect(() => {
    if (!state.session) return;
    const ms = state.session.expiresAt - Date.now();
    if (ms <= 0) {
      setState((s) => ({ ...s, session: null }));
      return;
    }
    const id = window.setTimeout(() => setState((s) => ({ ...s, session: null })), Math.min(ms, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
  }, [state.session]);

  // Laundry returns by itself when the period is over.
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setState((s) => {
        if (!s.garments.some((g) => g.status === "laundry" && g.laundryUntil && g.laundryUntil <= now)) return s;
        return {
          ...s,
          garments: s.garments.map((g) =>
            g.status === "laundry" && g.laundryUntil && g.laundryUntil <= now
              ? { ...g, status: "available", laundryUntil: undefined, laundryWeeks: undefined }
              : g
          ),
        };
      });
    };
    check();
    const iv = window.setInterval(check, 60_000);
    return () => window.clearInterval(iv);
  }, []);

  const user = useMemo(
    () => state.users.find((u) => u.id === state.session?.userId) ?? null,
    [state.users, state.session]
  );

  /** Vista filtrata: ogni schermata vede solo i dati del proprietario. */
  const safeState = useMemo<AppState>(
    () => ({
      users: user ? [user] : [],
      session: state.session,
      garments: visibleGarments(state.garments, user?.id),
      outfits: visibleOutfits(state.outfits, user?.id),
      posts: visiblePosts(state.posts, user?.id),
    }),
    [state.garments, state.outfits, state.posts, state.session, user]
  );

  const register = useCallback(async (email: string, password: string, name: string) => {
    if (!isEmail(email)) throw new Error("Scrivi un indirizzo email valido.");
    const pwProblem = passwordProblem(password);
    if (pwProblem) throw new Error(pwProblem);
    const cleanEmail = normalizeEmail(email);
    const passwordHash = await hashPassword(password);
    const now = Date.now();
    const created: User = {
      id: uid("user"),
      email: cleanEmail,
      name: cleanText(name, LIMITS.name) || cleanEmail.split("@")[0],
      passwordHash,
      createdAt: now,
      lastLoginAt: now,
      failedLogins: 0,
    };
    const session = issueSession(created.id);
    let duplicate = false;
    setState((s) => {
      if (s.users.some((u) => u.email === cleanEmail)) {
        duplicate = true;
        return s;
      }
      return { ...s, users: [...s.users, created], session };
    });
    if (duplicate) throw new Error("Questa email è già registrata. Prova ad accedere.");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = normalizeEmail(email);
      const now = Date.now();
      const found = state.users.find((u) => u.email === cleanEmail) ?? null;

      const gate = loginGate(found, now);
      if (gate.locked) throw new Error(`Troppi tentativi. Aspetta ${waitLabel(gate.waitMs)} e riprova.`);

      // Controllo dell'hash, non del testo. Hash finto se l'email non esiste,
      // così i tempi di risposta non rivelano nulla.
      const result = await verifyPassword(password, found?.passwordHash ?? DUMMY_HASH);

      if (!found || !result.ok) {
        if (found) {
          const failure = afterFailure(found, Date.now());
          setState((s) => ({
            ...s,
            users: s.users.map((u) => (u.id === found.id ? { ...u, ...failure } : u)),
          }));
        }
        throw new Error("Email o password non giusti.");
      }

      // Account vecchio: aggiorna l'hash al formato lento e salato.
      const newHash = result.needsUpgrade ? await hashPassword(password) : found.passwordHash;
      const session = issueSession(found.id);
      setState((s) => ({
        ...s,
        session,
        users: s.users.map((u) =>
          u.id === found.id ? { ...u, passwordHash: newHash, ...afterSuccess(), lastLoginAt: Date.now() } : u
        ),
      }));
    },
    [state.users]
  );

  const logout = useCallback(() => setState((s) => ({ ...s, session: null })), []);

  const requireUserId = useCallback((): string => {
    const id = state.session?.userId;
    if (!id) throw permissionError();
    return id;
  }, [state.session]);

  const ownsGarment = useCallback(
    (id: string): boolean => {
      const g = state.garments.find((x) => x.id === id);
      return canModify(g?.userId, state.session?.userId);
    },
    [state.garments, state.session]
  );

  const addGarments = useCallback<Ctx["addGarments"]>(
    (list) => {
      const actorId = requireUserId();
      const ids: string[] = [];
      const now = Date.now();
      const made: Garment[] = list.map((g, i) => {
        const id = uid("gar");
        ids.push(id);
        return {
          ...g,
          id,
          userId: actorId,
          createdAt: now + i,
          name: cleanText(g.name, LIMITS.name) || "Capo",
          note: cleanText(g.note, LIMITS.note),
          mainColors: g.mainColors.filter((c) => isHexColor(c.hex)).slice(0, 4),
          accentColors: g.accentColors.filter((c) => isHexColor(c.hex)).slice(0, 3),
          styles: STYLES.filter((s) => g.styles?.includes(s)),
          pattern: PATTERNS.find((p) => p === g.pattern),
        };
      });
      setState((s) => ({ ...s, garments: [...made, ...s.garments] }));
      return ids;
    },
    [requireUserId]
  );

  const updateGarment = useCallback<Ctx["updateGarment"]>(
    (id, patch) => {
      if (!ownsGarment(id)) throw permissionError();
      const safePatch: Partial<Garment> = { ...patch };
      if (patch.name !== undefined) safePatch.name = cleanText(patch.name, LIMITS.name) || "Capo";
      if (patch.note !== undefined) safePatch.note = cleanText(patch.note, LIMITS.note);
      if (patch.mainColors) safePatch.mainColors = patch.mainColors.filter((c) => isHexColor(c.hex)).slice(0, 4);
      if (patch.accentColors) safePatch.accentColors = patch.accentColors.filter((c) => isHexColor(c.hex)).slice(0, 3);
      if (patch.styles) safePatch.styles = STYLES.filter((s) => patch.styles?.includes(s));
      if (patch.pattern) safePatch.pattern = PATTERNS.find((p) => p === patch.pattern);
      setState((s) => ({
        ...s,
        garments: s.garments.map((g) => (g.id === id ? { ...g, ...safePatch } : g)),
      }));
    },
    [ownsGarment]
  );

  const deleteGarment = useCallback(
    (id: string) => {
      if (!ownsGarment(id)) throw permissionError();
      setState((s) => ({
        ...s,
        garments: s.garments.filter((g) => g.id !== id),
        outfits: s.outfits
          .map((o) => ({ ...o, garmentIds: o.garmentIds.filter((gid) => gid !== id) }))
          .filter((o) => o.garmentIds.length > 0),
        posts: s.posts.map((p) => ({ ...p, garmentIds: p.garmentIds.filter((gid) => gid !== id) })),
      }));
    },
    [ownsGarment]
  );

  const setLaundry = useCallback(
    (id: string, weeks: number) => {
      if (!ownsGarment(id)) throw permissionError();
      const safeWeeks = weeks === 2 ? 2 : 1;
      const until = Date.now() + safeWeeks * 7 * 24 * 60 * 60 * 1000;
      setState((s) => ({
        ...s,
        garments: s.garments.map((g) =>
          g.id === id ? { ...g, status: "laundry", laundryUntil: until, laundryWeeks: safeWeeks } : g
        ),
      }));
    },
    [ownsGarment]
  );

  const setWashed = useCallback(
    (id: string) => {
      if (!ownsGarment(id)) throw permissionError();
      setState((s) => ({
        ...s,
        garments: s.garments.map((g) =>
          g.id === id ? { ...g, status: "available", laundryUntil: undefined, laundryWeeks: undefined } : g
        ),
      }));
    },
    [ownsGarment]
  );

  const saveOutfit = useCallback<Ctx["saveOutfit"]>((garmentIds, explanation, colors) => {
    let result: Outfit | null = null;
    setState((s) => {
      const actorId = s.session?.userId;
      if (!actorId) return s;
      if (!garmentIds.length) return s;
      const allMine = garmentIds.every((id) => canModify(s.garments.find((g) => g.id === id)?.userId, actorId));
      if (!allMine) return s;
      const key = garmentIds.slice().sort().join("|");
      const existing = s.outfits.find(
        (o) => o.userId === actorId && o.garmentIds.slice().sort().join("|") === key
      );
      if (existing) {
        result = existing;
        return s;
      }
      result = {
        id: uid("out"),
        userId: actorId,
        garmentIds,
        explanation: cleanText(explanation, LIMITS.idea),
        colors: colors.filter((c) => isHexColor(c.hex)),
        savedAt: Date.now(),
      };
      return { ...s, outfits: [result, ...s.outfits] };
    });
    return result;
  }, []);

  const deleteOutfit = useCallback(
    (id: string) => {
      setState((s) => {
        const outfit = s.outfits.find((o) => o.id === id);
        if (!canModify(outfit?.userId, s.session?.userId)) return s;
        return { ...s, outfits: s.outfits.filter((o) => o.id !== id) };
      });
    },
    []
  );

  const sharePost = useCallback<Ctx["sharePost"]>((input) => {
    let created: Post | null = null;
    setState((s) => {
      const actorId = s.session?.userId;
      if (!actorId) return s;
      const allMine = input.garmentIds.every((id) => canModify(s.garments.find((g) => g.id === id)?.userId, actorId));
      if (!allMine) return s;
      const author = s.users.find((u) => u.id === actorId)?.name ?? "Io";
      created = {
        ...input,
        text: cleanText(input.text, LIMITS.idea),
        colors: input.colors.filter((c) => isHexColor(c.hex)).slice(0, 4),
        garmentIds: input.garmentIds.slice(0, 4),
        visibility: input.visibility === "onlyme" ? "onlyme" : "friends",
        id: uid("post"),
        userId: actorId,
        author,
        createdAt: Date.now(),
        likes: [],
        comments: [],
      };
      return { ...s, posts: [created, ...s.posts] };
    });
    return created;
  }, []);

  const deletePost = useCallback((id: string) => {
    setState((s) => {
      const post = s.posts.find((p) => p.id === id);
      if (!canModify(post?.userId, s.session?.userId)) return s;
      return { ...s, posts: s.posts.filter((p) => p.id !== id) };
    });
  }, []);

  const likePost = useCallback((id: string) => {
    setState((s) => {
      const actorId = s.session?.userId;
      const post = s.posts.find((p) => p.id === id);
      // Solo chi può vedere il post può mettere "mi piace".
      if (!post || !canInteractWithPost(post, actorId)) return s;
      return {
        ...s,
        posts: s.posts.map((p) =>
          p.id === id
            ? {
                ...p,
                likes: p.likes.includes(actorId!)
                  ? p.likes.filter((l) => l !== actorId)
                  : [...p.likes, actorId!],
              }
            : p
        ),
      };
    });
  }, []);

  const commentPost = useCallback((id: string, text: string) => {
    setState((s) => {
      const actorId = s.session?.userId;
      const post = s.posts.find((p) => p.id === id);
      const clean = cleanText(text, LIMITS.comment);
      if (!post || !clean || !canInteractWithPost(post, actorId)) return s;
      const author = s.users.find((u) => u.id === actorId)?.name ?? "Io";
      const comment: Comment = { id: uid("c"), author, text: clean, createdAt: Date.now() };
      return { ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, comments: [...p.comments, comment] } : p)) };
    });
  }, []);

  const setPostVisibility = useCallback((id: string, visibility: Post["visibility"]) => {
    setState((s) => {
      const post = s.posts.find((p) => p.id === id);
      if (!post || !canModify(post.userId, s.session?.userId)) return s;
      if (!canViewPost({ ...post, visibility }, s.session?.userId)) return s;
      return {
        ...s,
        posts: s.posts.map((p) =>
          p.id === id ? { ...p, visibility: visibility === "onlyme" ? "onlyme" : "friends" } : p
        ),
      };
    });
  }, []);

  /** Scarica i miei dati in un file JSON, senza l'hash della password. */
  const exportData = useCallback((): string => {
    const me = state.users.find((u) => u.id === state.session?.userId) ?? null;
    if (!me) throw permissionError();
    const { passwordHash: _hash, ...publicUser } = me;
    return JSON.stringify(
      {
        esportatoIl: new Date().toISOString(),
        account: publicUser,
        capi: state.garments.filter((g) => g.userId === me.id),
        outfit: state.outfits.filter((o) => o.userId === me.id),
        condivisioni: state.posts.filter((p) => p.userId === me.id),
      },
      null,
      2
    );
  }, [state]);

  const deleteAccount = useCallback(async () => {
    const actorId = state.session?.userId;
    if (!actorId) throw permissionError();
    setState((s) => ({
      ...s,
      users: s.users.filter((u) => u.id !== actorId),
      session: null,
      garments: s.garments.filter((g) => g.userId !== actorId),
      outfits: s.outfits.filter((o) => o.userId !== actorId),
      posts: s.posts
        .filter((p) => p.userId !== actorId)
        .map((p) => ({
          ...p,
          likes: p.likes.filter((l) => l !== actorId),
          comments: p.comments.filter((c) => c.author !== actorId),
        })),
    }));
    // Se non resta nessun account, svuota anche l'archivio locale.
    const remaining = await loadState();
    if (!remaining.users.length) await clearState();
  }, [state.session]);

  const value: Ctx = {
    state: safeState,
    user,
    session: state.session,
    ready,
    register,
    login,
    logout,
    addGarments,
    updateGarment,
    deleteGarment,
    setLaundry,
    setWashed,
    saveOutfit,
    deleteOutfit,
    sharePost,
    deletePost,
    likePost,
    commentPost,
    setPostVisibility,
    deleteAccount,
    exportData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside provider");
  return ctx;
}
