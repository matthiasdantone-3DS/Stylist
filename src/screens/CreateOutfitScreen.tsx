import { useMemo, useState } from "react";
import { VotoOutfit } from "../components/Voto";
import { Banner, Collage, Dots, Spinner, useToast } from "../components/ui";
import type { View } from "../App";
import { useStore } from "../lib/store";
import { buildOutfits, type Proposal } from "../lib/outfit";
import { renderShareImage, shareImage } from "../lib/share";
import { typeLabel, type Garment } from "../lib/types";

export default function CreateOutfitScreen({ navigate }: { navigate: (v: View) => void }) {
  const { state, saveOutfit } = useStore();
  const toast = useToast();
  const [started, setStarted] = useState(false);
  const [seed, setSeed] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);

  const result = useMemo(() => buildOutfits(state.garments, state.outfits, seed), [state.garments, state.outfits, seed]);
  const byId = useMemo(() => new Map(state.garments.map((g) => [g.id, g])), [state.garments]);
  const laundryCount = state.garments.filter((g) => g.status === "laundry").length;

  const choose = (p: Proposal) => {
    const saved = saveOutfit(p.garmentIds, p.explanation, p.colors);
    setChosen((c) => [...c, p.key]);
    toast(saved ? "Outfit salvato in “Outfit salvati”" : "Outfit già salvato");
  };

  const shareProposal = async (p: Proposal) => {
    setBusy(true);
    try {
      const garments = p.garmentIds.map((id) => byId.get(id)).filter(Boolean) as NonNullable<ReturnType<typeof byId.get>>[];
      const dataUrl = await renderShareImage({
        title: "Outfit di oggi",
        description: p.explanation,
        colors: p.colors,
        garments,
      });
      const res = await shareImage(dataUrl, "stilista-outfit.png", "Outfit di oggi");
      toast(res === "shared" ? "Immagine pronta" : "Immagine salvata");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>Crea un outfit</h1>
      <p className="muted small">
        L'app usa solo i capi disponibili.{" "}
        {laundryCount === 1 ? "1 capo è in lavaggio e resta fuori." : laundryCount > 1 ? `${laundryCount} capi sono in lavaggio e restano fuori.` : ""}
      </p>

      {!started && (
        <div className="card empty">
          <span className="big">✨</span>
          <p>Vuoi dei nuovi abbinamenti?</p>
          <p className="small">Preparo almeno 3 proposte con una spiegazione per ognuna.</p>
          <button className="btn" style={{ marginTop: 12 }} onClick={() => setStarted(true)}>
            Crea outfit
          </button>
        </div>
      )}

      {started && (
        <div>
          {result.kind === "missing" && (
            <div className="card">
              <Banner tone="warn">{result.message}</Banner>
              <ul className="small" style={{ margin: "0 0 12px 18px", padding: 0 }}>
                {result.hints.map((h) => (
                  <li key={h} style={{ marginBottom: 6 }}>
                    {h}
                  </li>
                ))}
              </ul>
              <div className="stack">
                <button className="btn" onClick={() => navigate({ name: "add" })}>
                  Aggiungi un capo
                </button>
                <button className="btn ghost" onClick={() => setSeed(Date.now())}>
                  Riprova
                </button>
              </div>
            </div>
          )}

          {result.kind === "ok" && result.note && <Banner tone="warn">{result.note}</Banner>}

          {result.kind === "ok" &&
            result.proposals.map((p) => {
              const garments = p.garmentIds.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
              const images = garments.map((g) => (g ? g.image : ""));
              return (
                <div className="card" key={p.key}>
                  <Collage images={images} />
                  <div className="row between" style={{ margin: "12px 0 6px" }}>
                    <strong>{garments.map((g) => (g ? typeLabel(g.type) : "")).join(" + ")}</strong>
                    <Dots colors={p.colors} />
                  </div>
                  <p className="muted small" style={{ margin: "0 0 12px" }}>
                    {garments.map((g) => g?.name).filter(Boolean).join(", ")}
                  </p>
                  <VotoOutfit garments={garments} />
                  <p style={{ margin: "0 0 12px" }}>{p.explanation}</p>
                  {p.outfit && <div className="tag" style={{ marginBottom: 10 }}>☆ Già salvato</div>}
                  <div className="row">
                    <button
                      className="btn"
                      style={{ flex: 1 }}
                      disabled={chosen.includes(p.key) || !!p.outfit}
                      onClick={() => choose(p)}
                    >
                      {chosen.includes(p.key) || p.outfit ? "Salvato ✓" : "Scegli questo outfit"}
                    </button>
                    <button className="btn ghost sm" disabled={busy} onClick={() => void shareProposal(p)}>
                      Condividi
                    </button>
                  </div>
                </div>
              );
            })}

          {result.kind === "ok" && (
            <div className="stack">
              <button className="btn ghost" onClick={() => setSeed(Date.now() + Math.random() * 100000)}>
                Mostra altri
              </button>
              <button className="btn subtle" onClick={() => navigate({ name: "saved" })}>
                Vai agli outfit salvati
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
