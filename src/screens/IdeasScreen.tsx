import { useState } from "react";
import { Spinner, useToast } from "../components/ui";
import { useStore } from "../lib/store";
import type { OccasionId } from "../lib/perfume";
import { OCCASIONS, suggestPerfume } from "../lib/perfume";
import { analyzeScreenshot, buildSuggestions, type ScreenshotAnalysis } from "../lib/similar";
import { checkImageFile, MAX_IMAGE_BYTES } from "../lib/validate";

export default function IdeasScreen() {
  const { state } = useStore();
  const toast = useToast();

  /* ---------- profumo per occasione ---------- */
  const [occasion, setOccasion] = useState<OccasionId>("scuola");
  const colors = state.garments.flatMap((g) => g.mainColors).slice(0, 12);
  const perfume = suggestPerfume(occasion, colors);

  /* ---------- outfit da screenshot ---------- */
  const [analysis, setAnalysis] = useState<ScreenshotAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onFile = async (file: File | undefined) => {
    setError("");
    if (!file) return;
    const check = checkImageFile(file);
    if (!check.ok) {
      setError(
        check.reason === "size"
          ? `Questa immagine è troppo grande. Il limite è ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))} MB.`
          : "Va bene solo un'immagine (JPG, PNG, WebP)."
      );
      return;
    }
    setBusy(true);
    try {
      const res = await analyzeScreenshot(file);
      setAnalysis(res);
      toast("Screenshot analizzato");
    } catch {
      setError("Non riesco a leggere questa immagine. Prova con un altro screenshot.");
    } finally {
      setBusy(false);
    }
  };

  const suggestions = analysis ? buildSuggestions(analysis, state.garments) : [];

  return (
    <div>
      <h1>Idee</h1>
      <p className="muted small">Due aiuti in più: il profumo giusto per l'occasione e i capi simili a un outfit visto sui social.</p>

      {/* ---------- profumo ---------- */}
      <div className="card">
        <h2>Profumo per occasione</h2>
        <div className="chips">
          {OCCASIONS.map((o) => (
            <button
              key={o.id}
              className={`chip ${occasion === o.id ? "active" : ""}`}
              onClick={() => setOccasion(o.id)}
            >
              {o.emoji} {o.label}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          <strong>{perfume.headline}</strong>
          <p className="muted small" style={{ margin: "4px 0 10px" }}>
            {perfume.occasion.label} · {perfume.family} · intensità {perfume.intensity}
          </p>
          <p style={{ margin: "0 0 10px" }}>{perfume.reason}</p>
          <p className="small" style={{ margin: "0 0 6px" }}>
            Note da cercare: {perfume.notes.join(", ")}.
          </p>
          {perfume.colorLink && (
            <p className="small muted" style={{ margin: "0 0 6px" }}>
              {perfume.colorLink}
            </p>
          )}
          <p className="small muted" style={{ margin: 0 }}>
            {perfume.tip}
          </p>
        </div>
      </div>

      {/* ---------- outfit da screenshot ---------- */}
      <div className="card">
        <h2>Outfit da screenshot</h2>
        <p className="muted small" style={{ marginTop: -6 }}>
          Carica lo screenshot di un outfit visto sui social: trovo tipo e colori e ti propongo capi simili.
        </p>

        {error && <div className="banner error">{error}</div>}

        <label className="btn ghost" style={{ textAlign: "center", cursor: "pointer" }}>
          🖼 Scegli lo screenshot
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
        </label>

        {busy && <Spinner label="Guardo lo screenshot…" />}

        {analysis && !busy && (
          <div style={{ marginTop: 14 }}>
            <img className="hero-img" src={analysis.preview} alt="Screenshot analizzato" />
            <p className="small" style={{ margin: "10px 0 4px" }}>
              <b>Cosa ho trovato:</b> {analysis.typeConfident ? "" : "circa "}
              {analysis.mainColors.map((c) => c.name).join(", ") || "colori non chiari"}.
            </p>

            {suggestions.map((s) => (
              <div key={s.color.hex} className="card" style={{ marginTop: 12 }}>
                <div className="row between" style={{ marginBottom: 6 }}>
                  <strong>{s.label}</strong>
                  <i
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      background: s.color.hex,
                      border: "1px solid rgba(0,0,0,0.12)",
                      display: "inline-block",
                    }}
                  />
                </div>

                {s.wardrobeMatches.length > 0 ? (
                  <p className="small" style={{ margin: "0 0 8px" }}>
                    Ce l'hai già: {s.wardrobeMatches.map((g) => g.name).join(", ")}.
                  </p>
                ) : (
                  <p className="small muted" style={{ margin: "0 0 8px" }}>
                    Nel tuo guardaroba non c'è niente di così simile.
                  </p>
                )}

                <p className="small" style={{ margin: "0 0 8px" }}>
                  Cerca nei negozi:
                </p>
                <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                  {s.shopLinks.map((link) => (
                    <a
                      key={link.name}
                      className="btn ghost sm"
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.name}
                    </a>
                  ))}
                </div>
              </div>
            ))}

            <p className="muted small" style={{ marginTop: 10 }}>
              I negozi si aprono in una scheda nuova. Stilista non vende capi e non riceve soldi dai negozi.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
