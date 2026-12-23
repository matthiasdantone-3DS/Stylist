import { useMemo, useState } from "react";
import { Dots, daysLeft } from "../components/ui";
import type { View } from "../App";
import { useStore } from "../lib/store";
import { typeLabel } from "../lib/types";

export default function WardrobeScreen({ navigate }: { navigate: (v: View) => void }) {
  const { state } = useStore();
  const [filter, setFilter] = useState<"available" | "laundry">("available");
  const garments = state.garments;

  const counts = useMemo(
    () => ({
      available: garments.filter((g) => g.status === "available").length,
      laundry: garments.filter((g) => g.status === "laundry").length,
    }),
    [garments]
  );

  const shown = garments
    .filter((g) => g.status === filter)
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div>
      <h1>Il tuo guardaroba</h1>
      <p className="muted small">{garments.length} capi in tutto</p>

      <div className="chips">
        <button className={`chip ${filter === "available" ? "active" : ""}`} onClick={() => setFilter("available")}>
          Disponibili ({counts.available})
        </button>
        <button className={`chip ${filter === "laundry" ? "active" : ""}`} onClick={() => setFilter("laundry")}>
          In lavaggio ({counts.laundry})
        </button>
      </div>

      {!garments.length && (
        <div className="card empty">
          <span className="big">👗</span>
          <p>Il guardaroba è vuoto.</p>
          <p className="small">Aggiungi il primo capo da una foto, dalla galleria o da un link.</p>
          <button className="btn" style={{ marginTop: 10 }} onClick={() => navigate({ name: "add" })}>
            Aggiungi un capo
          </button>
        </div>
      )}

      {!!garments.length && !shown.length && (
        <div className="card empty">
          <span className="big">{filter === "laundry" ? "🧺" : "👕"}</span>
          <p>{filter === "laundry" ? "Nessun capo in lavaggio." : "Nessun capo disponibile."}</p>
          {filter === "available" && (
            <p className="small">Tutti i capi sono in lavaggio. Torna quando sono pronti, oppure aggiungi un capo.</p>
          )}
        </div>
      )}

      <div className="grid">
        {shown.map((g) => (
          <button key={g.id} className="garment-card" onClick={() => navigate({ name: "garment", id: g.id })}>
            <img className="thumb" src={g.image} alt={g.name} />
            <div className="meta">
              <span className="name">{g.name}</span>
              <span className="muted small">{typeLabel(g.type)}</span>
              <div className="row between">
                <Dots colors={g.mainColors} />
                {g.status === "laundry" ? (
                  <span className="tag laundry">🧺 {daysLeft(g.laundryUntil)} g</span>
                ) : (
                  <span className="tag">Disponibile</span>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
