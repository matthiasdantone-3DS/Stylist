import { useRef, useState } from "react";
import { Banner, ColorInput, Field, Spinner, SwatchChips, useToast } from "../components/ui";
import {
  analyzeBox,
  checkQuality,
  compressDataUrl,
  cropToDataUrl,
  detectGarments,
  fileToDataUrl,
  loadImage,
  loadRemoteImage,
  type Box,
} from "../lib/analyze";
import { cleanGarment } from "../lib/cleanup";
import { removeBackground, type AiProgress } from "../lib/bgRemove";
import { colorName } from "../lib/color";
import { useStore } from "../lib/store";
import { GARMENT_TYPES, typeLabel, type GarmentType, type Swatch } from "../lib/types";
import { checkImageFile, isImageDataUrl, isSafeUrl, MAX_IMAGE_BYTES } from "../lib/validate";

type Draft = {
  key: string;
  box: Box;
  image: string; // foto mostrata e salvata
  original: string; // ritaglio rettangolare
  cleaned: string | null; // sfondo tolto, se si può
  clean: boolean; // true = si usa "Sfondo tolto"
  ai: string | null; // sfondo tolto con la AI, se l'utente lo chiede
  aiOn: boolean; // true = si usa la versione con la AI
  type: GarmentType;
  typeConfident: boolean;
  main: Swatch[];
  accent: Swatch[];
  include: boolean;
  name: string;
  note: string;
};

export default function AddGarmentScreen({
  onDone,
}: {
  onDone: (id: string) => void;
  onOpenGarment: (id: string) => void;
}) {
  const { addGarments } = useStore();
  const toast = useToast();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<"choose" | "analyzing" | "confirm">("choose");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [link, setLink] = useState("");
  const [busyLabel, setBusyLabel] = useState("Analisi in corso…");
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiProgress, setAiProgress] = useState<AiProgress | null>(null);

  const reset = () => {
    setPhase("choose");
    setPreview(null);
    setDrafts([]);
    setError("");
    setSourceImg(null);
    setAiBusy(null);
    setAiProgress(null);
  };

  const manualDraft = (dataUrl: string): Draft => ({
    key: "manual",
    box: { x: 0, y: 0, w: 1, h: 1 },
    image: dataUrl,
    original: dataUrl,
    cleaned: null,
    clean: false,
    ai: null,
    aiOn: false,
    type: "maglietta",
    typeConfident: false,
    main: [],
    accent: [],
    include: true,
    name: "Nuovo capo",
    note: "",
  });

  const analyze = async (img: HTMLImageElement, quality: ReturnType<typeof checkQuality>) => {
    if (!quality.ok) {
      setError("La foto non è chiara. Prova di nuovo.");
      setPhase("choose");
      return;
    }
    const boxes = detectGarments(img);
    const next: Draft[] = boxes.map((box, i) => {
      const res = analyzeBox(img, box);
      const type = res.type;
      const original = cropToDataUrl(img, box);
      // Se lo sfondo non è uniforme, cleaned resta null e si usa il ritaglio normale.
      const cleaned = cleanGarment(img, box)?.image ?? null;
      return {
        key: `d${i}`,
        box,
        image: cleaned ?? original,
        original,
        cleaned,
        clean: Boolean(cleaned),
        ai: null,
        aiOn: false,
        type,
        typeConfident: res.typeConfident,
        main: res.mainColors,
        accent: res.accentColors,
        include: true,
        name: `${typeLabel(type)}${boxes.length > 1 ? ` ${i + 1}` : ""}`,
        note: "",
      };
    });
    setDrafts(next);
    setSourceImg(img);
    setPreview(await compressDataUrl(img.src, 1000));
    setPhase("confirm");
  };

  const resetInputs = () => {
    if (cameraRef.current) cameraRef.current.value = "";
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFile = async (file: File | undefined, fromCamera: boolean) => {
    if (!file) return;
    setError("");
    // Solo immagini, con un limite di dimensione.
    const check = checkImageFile(file);
    if (!check.ok) {
      setError(
        check.reason === "size"
          ? `Questa foto è troppo grande. Il limite è ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))} MB.`
          : "Va bene solo un'immagine (JPG, PNG, WebP)."
      );
      setPhase("choose");
      resetInputs();
      return;
    }
    setBusyLabel(fromCamera ? "Analisi della foto…" : "Analisi dell'immagine…");
    setPhase("analyzing");
    try {
      const raw = await fileToDataUrl(file);
      const img = await loadImage(raw);
      const quality = checkQuality(img);
      if (!quality.ok) {
        const small = await compressDataUrl(raw, 900);
        setPreview(small);
        setSourceImg(await loadImage(small));
        setDrafts([manualDraft(small)]);
      }
      await analyze(img, quality);
      if (fromCamera) resetInputs();
    } catch {
      setError("Non riesco a leggere questa immagine. Prova con un'altra foto.");
      setPhase("choose");
    } finally {
      resetInputs();
    }
  };

  const analyzeLink = async () => {
    setError("");
    // Solo link http/https pubblici: niente javascript:, niente file:.
    if (!isSafeUrl(link)) {
      setError("Il link non va bene. Incolla un indirizzo che inizia con https://");
      return;
    }
    setBusyLabel("Scarico l'immagine dal link…");
    setPhase("analyzing");
    try {
      const img = await loadRemoteImage(link);
      const quality = checkQuality(img);
      if (!quality.ok) throw new Error("chiara");
      await analyze(img, quality);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg === "chiara"
          ? "La foto non è chiara. Prova con un altro link o correggi i dati a mano."
          : "Link non valido o immagine non trovata. Incolla un altro link."
      );
      setPhase("choose");
    }
  };

  const useManual = () => {
    const dataUrl = preview;
    if (!dataUrl) return;
    setDrafts([manualDraft(dataUrl)]);
    setError("");
    setPhase("confirm");
  };

  const update = (key: string, patch: Partial<Draft>) =>
    setDrafts((list) =>
      list.map((d) => {
        if (d.key !== key) return d;
        const next = { ...d, ...patch };
        // Keep the automatic name in step with the chosen type.
        if (patch.type && d.name.startsWith(typeLabel(d.type))) {
          const suffix = d.name.slice(typeLabel(d.type).length);
          next.name = `${typeLabel(patch.type)}${suffix}`;
        }
        return next;
      })
    );

  const runAi = async (key: string) => {
    const d = drafts.find((x) => x.key === key);
    if (!d || aiBusy || !sourceImg) return;
    setError("");
    setAiBusy(key);
    setAiProgress({ phase: "download", ratio: 0 });
    try {
      const image = await removeBackground(sourceImg, d.box, (p) => setAiProgress(p));
      update(key, { ai: image, clean: false, aiOn: true, image });
    } catch {
      setError("La AI non è riuscita a togliere lo sfondo. Il ritaglio normale e \"Sfondo tolto\" restano disponibili.");
    } finally {
      setAiBusy(null);
      setAiProgress(null);
    }
  };

  const save = () => {
    const chosen = drafts.filter((d) => d.include);
    if (!chosen.length) {
      setError("Scegli almeno un capo da salvare.");
      return;
    }
    const badImage = chosen.find((d) => !isImageDataUrl(d.image));
    if (badImage) {
      setError("La foto di un capo non è valida. Rifai la foto.");
      return;
    }
    const ids = addGarments(
      chosen.map((d) => ({
        name: d.name.trim() || typeLabel(d.type),
        type: d.type,
        image: d.image,
        mainColors: d.main.length ? d.main : [{ hex: "#c9c4bd", name: colorName("#c9c4bd") }],
        accentColors: d.accent,
        note: d.note.trim(),
        status: "available" as const,
        typeChecked: d.typeConfident,
      }))
    );
    toast(chosen.length === 1 ? "Capo aggiunto al guardaroba" : `${chosen.length} capi aggiunti al guardaroba`);
    onDone(ids[0]);
  };

  const overlapping =
    drafts.length > 1 &&
    drafts.some((a, i) =>
      drafts.some(
        (b, j) =>
          j > i &&
          Math.min(a.box.x + a.box.w, b.box.x + b.box.w) - Math.max(a.box.x, b.box.x) > 0 &&
          Math.min(a.box.y + a.box.h, b.box.y + b.box.h) - Math.max(a.box.y, b.box.y) > 0
      )
    );

  return (
    <div>
      <h1>Aggiungi un capo</h1>
      <p className="muted small">Da una foto, dalla galleria o da un link. L'app trova tipo e colori da sola.</p>

      {error && <Banner tone="error">{error}</Banner>}

      {phase === "choose" && (
        <div className="stack">
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0], true)}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0], false)}
          />
          <button className="btn" onClick={() => cameraRef.current?.click()}>
            📷 Scatta una foto
          </button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>
            🖼 Scegli dalla galleria
          </button>

          <div className="card" style={{ marginTop: 6 }}>
            <h2>Da un link internet</h2>
            <Field label="Indirizzo della pagina o della foto">
              <input
                type="url"
                inputMode="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://…"
              />
            </Field>
            <button className="btn ghost" onClick={() => void analyzeLink()} disabled={!link.trim()}>
              Analizza il link
            </button>
          </div>

          {preview && (
            <div className="card">
              <p className="small">Se la foto non si può analizzare, puoi compilare i dati a mano.</p>
              <button className="btn subtle" onClick={useManual}>
                Compila i dati a mano
              </button>
            </div>
          )}
        </div>
      )}

      {phase === "analyzing" && <Spinner label={busyLabel} />}

      {phase === "confirm" && (
        <div>
          {preview && drafts.length > 0 && (
            <div className="preview-box">
              <img src={preview} alt="Foto analizzata" />
              {drafts.map((d) => (
                <div
                  key={d.key}
                  className={`bbox ${d.include ? "" : "off"}`}
                  style={{
                    left: `${d.box.x * 100}%`,
                    top: `${d.box.y * 100}%`,
                    width: `${d.box.w * 100}%`,
                    height: `${d.box.h * 100}%`,
                  }}
                >
                  <span className="bbox-label">{d.include ? "Sì" : "No"}</span>
                </div>
              ))}
            </div>
          )}

          {drafts.length > 1 && (
            <Banner tone="info">
              Ho trovato {drafts.length} capi. Togli la spunta a quelli che non vuoi salvare.
            </Banner>
          )}
          {overlapping && (
            <Banner tone="warn">
              Due capi sembrano sovrapposti. Controlla ogni scheda: puoi cambiare il tipo, i colori o escluderla.
            </Banner>
          )}

          {drafts.map((d) => (
            <div className="card" key={d.key}>
              <div className="draft" style={{ marginBottom: 12 }}>
                <img className="draft-img" src={d.image} alt="" />
                <div style={{ flex: 1 }}>
                  <label className="checkbox-line" style={{ marginBottom: 8 }}>
                    <input
                      type="checkbox"
                      checked={d.include}
                      onChange={(e) => update(d.key, { include: e.target.checked })}
                    />
                    Salva questo capo
                  </label>
                  {(d.cleaned || d.ai) && (
                    <div className="row" style={{ marginBottom: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className={`btn sm ${d.clean || d.aiOn ? "ghost" : ""}`}
                        aria-pressed={!d.clean && !d.aiOn}
                        onClick={() => update(d.key, { clean: false, aiOn: false, image: d.original })}
                      >
                        Originale
                      </button>
                      {d.cleaned && (
                        <button
                          type="button"
                          className={`btn sm ${d.clean ? "" : "ghost"}`}
                          aria-pressed={d.clean}
                          onClick={() => update(d.key, { clean: true, aiOn: false, image: d.cleaned! })}
                        >
                          Sfondo tolto
                        </button>
                      )}
                      {d.ai && (
                        <button
                          type="button"
                          className={`btn sm ${d.aiOn ? "" : "ghost"}`}
                          aria-pressed={d.aiOn}
                          onClick={() => update(d.key, { aiOn: true, clean: false, image: d.ai! })}
                        >
                          Sfondo tolto con AI
                        </button>
                      )}
                    </div>
                  )}
                  {!d.ai && (
                    <div style={{ marginBottom: 8 }}>
                      <button
                        type="button"
                        className="btn sm subtle"
                        disabled={Boolean(aiBusy)}
                        onClick={() => void runAi(d.key)}
                      >
                        Togli lo sfondo con AI
                      </button>
                      {aiBusy === d.key ? (
                        <>
                          <div
                            style={{
                              height: 8,
                              borderRadius: 999,
                              background: "var(--line)",
                              overflow: "hidden",
                              margin: "8px 0 4px",
                            }}
                          >
                            <i
                              style={{
                                display: "block",
                                height: "100%",
                                background: "var(--accent)",
                                transition: "width 0.2s ease",
                                width: `${
                                  aiProgress?.phase === "compute"
                                    ? 100
                                    : Math.round((aiProgress?.ratio ?? 0) * 100)
                                }%`,
                              }}
                            />
                          </div>
                          <p className="muted small" style={{ margin: "4px 0 0" }}>
                            {aiProgress?.phase === "compute"
                              ? "Elaboro l'immagine nel telefono…"
                              : `Scarico il modello… ${Math.round((aiProgress?.ratio ?? 0) * 100)}%`}
                          </p>
                        </>
                      ) : (
                        <p className="muted small" style={{ margin: "4px 0 0" }}>
                          La prima volta scarica il modello (4,6 MB) e lo salva nel telefono.
                        </p>
                      )}
                    </div>
                  )}
                  <Field label="Nome">
                    <input type="text" value={d.name} onChange={(e) => update(d.key, { name: e.target.value })} />
                  </Field>
                  <Field
                    label="Tipo di capo"
                    hint={d.typeConfident ? undefined : "Controlla il tipo: l'analisi non ne è sicura."}
                  >
                    <select
                      value={d.type}
                      onChange={(e) => update(d.key, { type: e.target.value as GarmentType })}
                    >
                      {GARMENT_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </div>

              <Field label="Colori principali">
                <SwatchChips
                  colors={d.main}
                  onRemove={(hex) => update(d.key, { main: d.main.filter((c) => c.hex !== hex) })}
                  emptyLabel="Nessun colore trovato: aggiungine uno."
                />
                <ColorInput onPick={(hex) => update(d.key, { main: [...d.main, { hex, name: colorName(hex) }] })} />
              </Field>

              <Field label="Colori di accento">
                <SwatchChips
                  colors={d.accent}
                  onRemove={(hex) => update(d.key, { accent: d.accent.filter((c) => c.hex !== hex) })}
                  emptyLabel="Nessun colore di accento"
                />
                <ColorInput
                  onPick={(hex) => update(d.key, { accent: [...d.accent, { hex, name: colorName(hex) }] })}
                />
              </Field>

              <Field label="Nota">
                <textarea
                  value={d.note}
                  maxLength={280}
                  onChange={(e) => update(d.key, { note: e.target.value })}
                  placeholder="Per esempio: regalo di mia sorella"
                />
              </Field>
            </div>
          ))}

          <div className="stack">
            <button className="btn" onClick={save}>
              Salva nel guardaroba
            </button>
            <button className="btn ghost" onClick={reset}>
              Rifai la foto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
