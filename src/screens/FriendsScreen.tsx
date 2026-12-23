import { useState } from "react";
import { Collage, Dots, Sheet, formatDate, useToast } from "../components/ui";
import { useStore } from "../lib/store";
import type { Post } from "../lib/types";
import { typeLabel } from "../lib/types";

export default function FriendsScreen() {
  const { state, user, likePost, deletePost, commentPost, setPostVisibility, sharePost } = useStore();
  const toast = useToast();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<Post | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const byId = new Map(state.garments.map((g) => [g.id, g]));
  const posts = state.posts
    .filter((p) => p.visibility === "friends" || p.userId === user?.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  const invite = async () => {
    const text = "Ti invito su Stilista: guarda i miei outfit e dimmi cosa ne pensi.";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Stilista", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast("Invito copiato negli appunti");
    } catch {
      setInviteOpen(true);
    }
  };

  const sendComment = (post: Post) => {
    const text = (comments[post.id] ?? "").trim();
    if (!text) return;
    commentPost(post.id, text);
    setComments((c) => ({ ...c, [post.id]: "" }));
  };

  return (
    <div>
      <h1>Amici</h1>
      <p className="muted small">Gli outfit e le idee che hai condiviso, con le risposte degli amici.</p>

      <div className="row" style={{ margin: "10px 0 16px" }}>
        <button className="btn ghost sm" onClick={() => void invite()}>
          Invita un amico
        </button>
        <button
          className="btn ghost sm"
          onClick={() => {
            const randomPost = posts.find((p) => p.userId === user?.id);
            if (!randomPost) {
              toast("Prima condividi un outfit o un'idea.");
              return;
            }
            setPostVisibility(randomPost.id, "friends");
            toast("Condivisione attiva");
          }}
        >
          Ripubblica l'ultima
        </button>
      </div>

      {!posts.length && (
        <div className="card empty">
          <span className="big">👥</span>
          <p>La bacheca è vuota.</p>
          <p className="small">Condividi un outfit dalla schermata “Crea” o un capo dalla sua scheda.</p>
        </div>
      )}

      {posts.map((p) => {
        const own = p.userId === user?.id;
        const garments = p.garmentIds.map((id) => byId.get(id)).filter(Boolean);
        return (
          <div className="card" key={p.id}>
            <div className="row between" style={{ marginBottom: 10 }}>
              <div>
                <strong>{p.author}</strong>
                <div className="muted small">{formatDate(p.createdAt)}</div>
              </div>
              {own && (
                <select
                  value={p.visibility}
                  onChange={(e) => setPostVisibility(p.id, e.target.value as Post["visibility"])}
                  style={{ width: "auto", padding: "8px 10px", fontSize: "0.8rem" }}
                  aria-label="Chi può vedere"
                >
                  <option value="friends">Amici</option>
                  <option value="onlyme">Solo io</option>
                </select>
              )}
            </div>

            {garments.length > 0 && <Collage images={garments.map((g) => g!.image)} />}
            <p style={{ margin: "10px 0 6px" }}>{p.text}</p>
            <div className="row between">
              <span className="muted small">
                {garments.map((g) => `${typeLabel(g!.type)}`).join(" · ")}
              </span>
              <Dots colors={p.colors} />
            </div>

            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn ghost sm" onClick={() => likePost(p.id)}>
                ♥ Mi piace {p.likes.length > 0 ? `(${p.likes.length})` : ""}
              </button>
              {own && (
                <button className="btn danger sm" onClick={() => setToDelete(p)}>
                  Togli condivisione
                </button>
              )}
            </div>

            {p.comments.map((c) => (
              <p className="comment" key={c.id}>
                <b>{c.author}</b> {c.text}
              </p>
            ))}

            <div className="row" style={{ marginTop: 10 }}>
              <input
                type="text"
                placeholder="Scrivi un commento…"
                value={comments[p.id] ?? ""}
                onChange={(e) => setComments((c) => ({ ...c, [p.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendComment(p);
                }}
              />
              <button className="btn sm" onClick={() => sendComment(p)}>
                Invia
              </button>
            </div>
          </div>
        );
      })}

      <p className="muted small" style={{ marginTop: 8 }}>
        In questa versione la bacheca è salvata su questo telefono. Per vederla da un altro telefono serve un
        collegamento online.
      </p>

      <Sheet open={!!toDelete} title="Togliere la condivisione?" onClose={() => setToDelete(null)}>
        <p>L'elemento sparirà dalla bacheca. I capi e gli outfit restano tuoi.</p>
        <div className="stack">
          <button
            className="btn danger"
            onClick={() => {
              if (toDelete) deletePost(toDelete.id);
              setToDelete(null);
              toast("Condivisione tolta");
            }}
          >
            Togli
          </button>
          <button className="btn ghost" onClick={() => setToDelete(null)}>
            Annulla
          </button>
        </div>
      </Sheet>

      <Sheet open={inviteOpen} title="Invita un amico" onClose={() => setInviteOpen(false)}>
        <p>Copia questo messaggio e invialo a un amico.</p>
        <p className="small muted">Ti invito su Stilista: guarda i miei outfit e dimmi cosa ne pensi.</p>
      </Sheet>
    </div>
  );
}
