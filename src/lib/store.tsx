import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { clearState, loadState, saveState } from "./db";
import type { AppState, Comment, Garment, Outfit, Post, User } from "./types";
import { emptyState } from "./types";

export function uid(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function hashPassword(password: string): Promise<string> {
  try {
    const data = new TextEncoder().encode(`stilista::${password}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return `plain::${password}`;
  }
}

type Ctx = {
  state: AppState;
  user: User | null;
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
      setState(loaded);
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
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const register = useCallback(async (email: string, password: string, name: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const passwordHash = await hashPassword(password);
    let created: User | null = null;
    setState((s) => {
      if (s.users.some((u) => u.email === cleanEmail)) {
        throw new Error("Questo indirizzo email è già registrato.");
      }
      created = { id: uid("user"), email: cleanEmail, name: name.trim() || cleanEmail.split("@")[0], passwordHash, createdAt: Date.now() };
      return { ...s, users: [...s.users, created], currentUserId: created.id };
    });
    if (!created) throw new Error("Registrazione non riuscita.");
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const passwordHash = await hashPassword(password);
      const found = state.users.find((u) => u.email === cleanEmail);
      if (!found) throw new Error("Nessun account con questa email.");
      if (found.passwordHash !== passwordHash) throw new Error("Password non corretta.");
      setState((s) => ({ ...s, currentUserId: found.id }));
    },
    [state.users]
  );

  const logout = useCallback(() => setState((s) => ({ ...s, currentUserId: null })), []);

  const addGarments = useCallback<Ctx["addGarments"]>((list) => {
    const ids: string[] = [];
    setState((s) => {
      const now = Date.now();
      const made: Garment[] = list.map((g, i) => {
        const id = uid("gar");
        ids.push(id);
        return { ...g, id, userId: s.currentUserId ?? "", createdAt: now + i };
      });
      return { ...s, garments: [...made, ...s.garments] };
    });
    return ids;
  }, []);

  const updateGarment = useCallback<Ctx["updateGarment"]>((id, patch) => {
    setState((s) => ({ ...s, garments: s.garments.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));
  }, []);

  const deleteGarment = useCallback<Ctx["deleteGarment"]>((id) => {
    setState((s) => ({
      ...s,
      garments: s.garments.filter((g) => g.id !== id),
      outfits: s.outfits
        .map((o) => ({ ...o, garmentIds: o.garmentIds.filter((gid) => gid !== id) }))
        .filter((o) => o.garmentIds.length > 0),
      posts: s.posts.map((p) => ({ ...p, garmentIds: p.garmentIds.filter((gid) => gid !== id) })),
    }));
  }, []);

  const setLaundry = useCallback<Ctx["setLaundry"]>((id, weeks) => {
    const until = Date.now() + weeks * 7 * 24 * 60 * 60 * 1000;
    setState((s) => ({
      ...s,
      garments: s.garments.map((g) => (g.id === id ? { ...g, status: "laundry", laundryUntil: until, laundryWeeks: weeks } : g)),
    }));
  }, []);

  const setWashed = useCallback<Ctx["setWashed"]>((id) => {
    setState((s) => ({
      ...s,
      garments: s.garments.map((g) =>
        g.id === id ? { ...g, status: "available", laundryUntil: undefined, laundryWeeks: undefined } : g
      ),
    }));
  }, []);

  const saveOutfit = useCallback<Ctx["saveOutfit"]>(
    (garmentIds, explanation, colors) => {
      const key = garmentIds.slice().sort().join("|");
      let result: Outfit | null = null;
      setState((s) => {
        const existing = s.outfits.find((o) => o.garmentIds.slice().sort().join("|") === key);
        if (existing) {
          result = existing;
          return s;
        }
        result = { id: uid("out"), userId: s.currentUserId ?? "", garmentIds, explanation, colors, savedAt: Date.now() };
        return { ...s, outfits: [result, ...s.outfits] };
      });
      return result;
    },
    []
  );

  const deleteOutfit = useCallback((id: string) => {
    setState((s) => ({ ...s, outfits: s.outfits.filter((o) => o.id !== id) }));
  }, []);

  const sharePost = useCallback<Ctx["sharePost"]>((input) => {
    let created: Post | null = null;
    setState((s) => {
      const author = s.users.find((u) => u.id === s.currentUserId)?.name ?? "Io";
      created = {
        ...input,
        id: uid("post"),
        userId: s.currentUserId ?? "",
        author,
        createdAt: Date.now(),
        likes: [],
        comments: [],
      };
      const others = s.posts.filter((p) => p.userId !== s.currentUserId);
      return { ...s, posts: [created, ...s.posts.filter((p) => p.userId === s.currentUserId), ...others] };
    });
    return created;
  }, []);

  const deletePost = useCallback((id: string) => {
    setState((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== id) }));
  }, []);

  const likePost = useCallback((id: string) => {
    setState((s) => {
      const me = s.currentUserId ?? "me";
      return {
        ...s,
        posts: s.posts.map((p) =>
          p.id === id
            ? { ...p, likes: p.likes.includes(me) ? p.likes.filter((l) => l !== me) : [...p.likes, me] }
            : p
        ),
      };
    });
  }, []);

  const commentPost = useCallback((id: string, text: string) => {
    setState((s) => {
      const author = s.users.find((u) => u.id === s.currentUserId)?.name ?? "Io";
      const comment: Comment = { id: uid("c"), author, text, createdAt: Date.now() };
      return { ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, comments: [...p.comments, comment] } : p)) };
    });
  }, []);

  const setPostVisibility = useCallback((id: string, visibility: Post["visibility"]) => {
    setState((s) => ({ ...s, posts: s.posts.map((p) => (p.id === id ? { ...p, visibility } : p)) }));
  }, []);

  const deleteAccount = useCallback(async () => {
    await clearState();
    setState((s) => ({ ...s, users: [], currentUserId: null, garments: [], outfits: [], posts: [] }));
  }, []);

  const value: Ctx = {
    state,
    user,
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
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Ctx {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside provider");
  return ctx;
}
