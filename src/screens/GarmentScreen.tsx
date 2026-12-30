import { useMemo, useState } from "react";
import { StileFantasia } from "../components/Voto";
import { Banner, ColorInput, Field, Sheet, SwatchChips, daysLeft, formatDate, useToast } from "../components/ui";
import { useStore } from "../lib/store";
import { colorName } from "../lib/color";
import { renderShareImage, shareImage } from "../lib/share";
import { GARMENT_TYPES, typeLabel, type GarmentType, type Pattern, type Style, type Swatch } from "../lib/types";

export default function GarmentScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const { state, updateGarment, deleteGarment, setLaundry, setWashed, sharePost } = useStore();
  const toast = useToast();
  const garment = state.garments.find((g) => g.id === id);

  const [editOpen, setEditOpen] = useState(false);
  const [laundryOpen, setLaundryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState(garment?.name ?? "");
  const [note, setNote] = useState(garment?.note ?? "");
  const [type, setType] = useState<GarmentType>(garment?.type ?? "maglietta");
  const [main, setMain] = useState<Swatch[]>(garment?.mainColors ?? []);
  const [accent, setAccent] = useState<Swatch[]>(garment?.accentColors ?? []);

  const [styles, setStyles] = useState<Style[]>(garment?.styles ?? []);
  const [pattern, setPattern] = useState<Pattern | undefined>(garment?.pattern);

  const [ideaText, setIdeaText] = useState("");
  const [visibility, setVisibility] = useState<"friends" | "onlyme">("friends");

  const openEdit = () => {
    if (!garment) return;
    setName(garment.name);
    setNote(garment.note);
    setType(garment.type);
    setMain(garment.mainColors);
    setAccent(garment.accentColors);
    setStyles(garment.styles ?? []);
    setPattern(garment.pattern);
    setEditOpen(true);
  };

  const save = () => {
    updateGarment(id, { name: name.trim() || typeLabel(type), note: note.trim(), type, mainColors: main, accentColors: accent, typeChecked: true, styles, pattern });
    setEditOpen(false);
    toast("Capo aggiornato");
  };

  const shareIdea = async (mode: "image" | "friends") => {
    if (!garment) return;
    setBusy(true);
    try {
      if (mode === "friends") {
        sharePost({
          kind: "idea",
          garmentIds: [garment.id],
          text: ideaText.trim() || `Idee per ${garment.name}`,
          colors: garment.mainColors,
          visibility,
          sourceKey: garment.id,
        });
        toast("Idea condivisa con gli amici");
        setShareOpen(false);
        return;
      }
      const dataUrl = await renderShareImage({
        title: garment.name,
        description: ideaText.trim() || `${typeLabel(garment.type)} — ${garment.mainColors.map((c) => c.name).join(", ")}`,
        colors: garment.mainColors,
        garments: [garment],
      });
      const result = await shareImage(dataUrl, `stilista-${garment.id}.png`, garment.name);
      toast(result === "shared" ? "Immagine pronta" : "Immagine salvata");
      setShareOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const days = useMemo(() => (garment ? daysLeft(garment.laundryUntil) : 0), [garment]);

  if (!garment) {
    return (
      <div className="card empty">
        <p>Questo capo non è più nel guardaroba.</p>
        <button className="btn ghost" onClick={onBack} style={{ marginTop: 10 }}>
          Torna al guardaroba
        </button>
      </div>
    );
  }

  return (
    <div>
      <img className="hero-img" src={garment.image} alt={garment.name} />
      <h1>{garment.name}</h1>
      <p className="muted small" style={{ marginTop: -4 }}>
        {typeLabel(garment.type)} · aggiunto il {formatDate(garment.createdAt)}
      </p>

      {garment.status === "laundry" ? (
        <div className="banner warn">
          🧺 In lavaggio — torna disponibile tra {days} {days === 1 ? "giorno" : "giorni"}.
        </div>
      ) : (
        <div className="banner info">✓ Disponibile. Può comparire nelle proposte di outfit.</div>
      )}

      <div className="card">
        <h2>Colori principali</h2>
        <SwatchChips colors={garment.mainColors} emptyLabel="Nessun colore" />
        <h2 style={{ marginTop: 16 }}>Colori di accento</h2>
        <SwatchChips colors={garment.accentColors} emptyLabel="Nessun colore di accento" />
      </div>

      <div className="card">
        <h2>Stile e fantasia</h2>
        <p style={{ margin: 0 }}>
          {garment.styles?.length ? garment.styles.join(", ") : "Stile da scegliere"} ·{" "}
          {garment.pattern ?? "fantasia da scegliere"}
        </p>
      </div>

      {garment.note && (
        <div className="card">
          <h2>Nota</h2>
          <p style={{ margin: 0 }}>{garment.note}</p>
        </div>
      )}

      <div className="stack">
        {garment.status === "laundry" ? (
          <button className="btn" onClick={() => { setWashed(garment.id); toast("Capo di nuovo disponibile"); }}>
            Lavato — rendi disponibile
          </button>
        ) : (
          <button className="btn" onClick={() => setLaundryOpen(true)}>
            🧺 Segna in lavaggio
          </button>
        )}
        <button className="btn ghost" onClick={openEdit}>
          Modifica capo
        </button>
        <button className="btn ghost" onClick={() => setShareOpen(true)}>
          Condividi
        </button>
        <button className="btn danger" onClick={() => setDeleteOpen(true)}>
          Elimina capo
        </button>
      </div>

      {/* edit sheet */}
      <Sheet open={editOpen} title="Modifica capo" onClose={() => setEditOpen(false)}>
        <Field label="Nome">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Tipo di capo">
          <select value={type} onChange={(e) => setType(e.target.value as GarmentType)}>
            {GARMENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Colori principali">
          <SwatchChips colors={main} onRemove={(hex) => setMain(main.filter((c) => c.hex !== hex))} />
          <ColorInput onPick={(hex) => setMain([...main, { hex, name: colorName(hex) }])} />
        </Field>
        <Field label="Colori di accento">
          <SwatchChips colors={accent} onRemove={(hex) => setAccent(accent.filter((c) => c.hex !== hex))} />
          <ColorInput onPick={(hex) => setAccent([...accent, { hex, name: colorName(hex) }])} />
        </Field>
        <StileFantasia styles={styles} pattern={pattern} onStyles={setStyles} onPattern={setPattern} />
        <Field label="Nota">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Per esempio: regalo di mia sorella" />
        </Field>
        <button className="btn" onClick={save}>
          Salva
        </button>
      </Sheet>

      {/* laundry sheet */}
      <Sheet open={laundryOpen} title="Per quanto tempo?" onClose={() => setLaundryOpen(false)}>
        <p className="muted small">
          Il capo non sarà usato nelle proposte. Torna disponibile da solo alla fine del periodo.
        </p>
        <div className="laundry-choice">
          <button className="btn" onClick={() => { setLaundry(garment.id, 1); setLaundryOpen(false); toast("In lavaggio per 1 settimana"); }}>
            1 settimana
          </button>
          <button className="btn ghost" onClick={() => { setLaundry(garment.id, 2); setLaundryOpen(false); toast("In lavaggio per 2 settimane"); }}>
            2 settimane
          </button>
        </div>
      </Sheet>

      {/* share sheet */}
      <Sheet open={shareOpen} title="Condividi" onClose={() => setShareOpen(false)}>
        <Field label="Il tuo commento" hint="Per esempio: questo verde starebbe bene con il beige.">
          <textarea value={ideaText} onChange={(e) => setIdeaText(e.target.value)} placeholder="Scrivi un'idea…" />
        </Field>
        <Field label="Chi può vederla">
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as "friends" | "onlyme")}>
            <option value="friends">Amici nell'app</option>
            <option value="onlyme">Solo io</option>
          </select>
        </Field>
        <div className="stack">
          <button className="btn" disabled={busy} onClick={() => void shareIdea("image")}>
            Invia come immagine
          </button>
          <button className="btn ghost" disabled={busy} onClick={() => void shareIdea("friends")}>
            Pubblica nella bacheca
          </button>
        </div>
        <Banner tone="info">
          Puoi togliere la condivisione quando vuoi dalla bacheca. Nella versione attuale la bacheca è salvata su
          questo telefono.
        </Banner>
      </Sheet>

      {/* delete sheet */}
      <Sheet open={deleteOpen} title="Eliminare il capo?" onClose={() => setDeleteOpen(false)}>
        <p>Il capo, la foto e le note saranno cancellati. Gli outfit che lo usano verranno aggiornati.</p>
        <div className="stack">
          <button className="btn danger" onClick={() => { deleteGarment(garment.id); toast("Capo eliminato"); onBack(); }}>
            Elimina
          </button>
          <button className="btn ghost" onClick={() => setDeleteOpen(false)}>
            Annulla
          </button>
        </div>
      </Sheet>
    </div>
  );
}
