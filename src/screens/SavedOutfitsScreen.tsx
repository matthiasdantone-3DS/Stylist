import { useState } from "react";
import { VotoOutfit } from "../components/Voto";
import { Banner, Collage, Dots, Sheet, useToast } from "../components/ui";
import type { View } from "../App";
import { availableGarments } from "../lib/outfit";
import { renderShareImage, shareImage } from "../lib/share";
import { useStore } from "../lib/store";
import { slotOf, typeLabel, type Garment, type Outfit } from "../lib/types";

export default function SavedOutfitsScreen({ navigate }: { navigate: (v: View) => void }) {
  const { state, deleteOutfit, saveOutfit } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Outfit | null>(null);

  const byId = new Map(state.garments.map((g) => [g.id, g]));
  const outfits = [...state.outfits].sort((a, b) => b.savedAt - a.savedAt);

  const share = async (o: Outfit) => {
    setBusy(true);
    try {
      const garments = o.garmentIds.map((id) => byId.get(id)).filter(Boolean) as NonNullable<ReturnType<typeof byId.get>>[];
      const dataUrl = await renderShareImage({
        title: "Il mio outfit",
        description: o.explanation,
        colors: o.colors,
        garments,
      });
      const res = await shareImage(dataUrl, `stilista-outfit-${o.id}.png`, "Il mio outfit");
      toast(res === "shared" ? "Immagine pronta" : "Immagine salvata");
    } finally {
      setBusy(false);
    }
  };

  const substitute = (o: Outfit, missingId: string) => {
    const missing = byId.get(missingId);
    if (!missing) return;
    const replacement = availableGarments(state.garments).find(
      (g) => g.id !== missing.id && slotOf(g.type) === slotOf(missing.type)
    );
    if (!replacement) {
      toast("Non ci sono capi simili disponibili.");
      return;
    }
    const garmentIds = o.garmentIds.map((id) => (id === missingId ? replacement.id : id));
    saveOutfit(garmentIds, `${o.explanation} Al posto di ${missing.name} uso ${replacement.name}.`, o.colors);
    toast("Nuovo outfit salvato con il capo alternativo");
  };

  if (!outfits.length) {
    return (
      <div>
        <h1>Outfit salvati</h1>
        <div className="card empty">
          <span className="big">💾</span>
          <p>Non hai ancora salvato outfit.</p>
          <p className="small">Quando scegli una proposta, l'outfit si salva da solo qui.</p>
          <button className="btn" style={{ marginTop: 12 }} onClick={() => navigate({ name: "create" })}>
            Crea outfit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1>Outfit salvati</h1>
      <p className="muted small">{outfits.length} outfit</p>

      {outfits.map((o) => {
        const garments = o.garmentIds.map((id) => byId.get(id));
        const missing = garments.filter((g) => !g || g.status === "laundry");
        const images = garments.map((g) => (g ? g.image : ""));
        return (
          <div className="card" key={o.id}>
            <Collage images={images} gray={missing.length > 0} />
            <div className="row between" style={{ margin: "12px 0 4px" }}>
              <strong>{garments.filter(Boolean).map((g) => typeLabel(g!.type)).join(" + ")}</strong>
              <Dots colors={o.colors} />
            </div>
            <p className="muted small" style={{ margin: "0 0 10px" }}>
              {garments.filter(Boolean).map((g) => g!.name).join(", ")}
            </p>
            <VotoOutfit garments={garments.filter((g): g is Garment => !!g)} />
            <p style={{ margin: "0 0 12px" }}>{o.explanation}</p>

            {missing.length > 0 && (
              <Banner tone="warn">
                Manca questo capo: {missing.map((g) => (g ? g.name : "capo eliminato")).join(", ")}. L'outfit non si
                può usare adesso.
              </Banner>
            )}

            <div className="row">
              <button className="btn ghost sm" disabled={busy} onClick={() => void share(o)}>
                Condividi
              </button>
              {missing.length > 0 && missing[0] && (
                <button className="btn subtle sm" onClick={() => substitute(o, missing[0]!.id)}>
                  Usa un capo alternativo
                </button>
              )}
              <button className="btn danger sm" onClick={() => setToDelete(o)}>
                Elimina
              </button>
            </div>
          </div>
        );
      })}

      <Sheet open={!!toDelete} title="Eliminare l'outfit?" onClose={() => setToDelete(null)}>
        <p>L'outfit sarà tolto dall'elenco. I capi restano nel guardaroba.</p>
        <div className="stack">
          <button
            className="btn danger"
            onClick={() => {
              if (toDelete) deleteOutfit(toDelete.id);
              setToDelete(null);
              toast("Outfit eliminato");
            }}
          >
            Elimina
          </button>
          <button className="btn ghost" onClick={() => setToDelete(null)}>
            Annulla
          </button>
        </div>
      </Sheet>
    </div>
  );
}
